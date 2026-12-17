#!/usr/bin/env bash
# Smoke-test the Terraform stack deployed on the local AWS Emulator.
#   pnpm emulator:verify
# Checks every layer through the AWS APIs, then pulls the images back out of the
# emulated ECR and boots them locally to prove the registry round-trip.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../emulator/env.sh
source "${ROOT}/infra/emulator/env.sh" || exit 1
tf() { bash "${ROOT}/infra/scripts/tf-emulator.sh" "$@"; }
out() { tf output -raw "$1"; }

PASS=0 FAIL=0
check() { # check "<description>" "<actual>" "<expected regex>"
  if [[ "$2" =~ $3 ]]; then printf '  \033[32m✓\033[0m %-48s %s\n' "$1" "$2"; PASS=$((PASS + 1))
  else printf '  \033[31m✗\033[0m %-48s got: %s (want /%s/)\n' "$1" "$2" "$3"; FAIL=$((FAIL + 1)); fi
}

NAME="$(out ecs_cluster_name)"
VPC="$(out vpc_id)"
ALB_URL="$(out app_url)"
TAG="${IMAGE_TAG:-1.0.0}"

echo "Identity & state"
check "Caller is the emulator account" "$(aws sts get-caller-identity --query Account --output text)" '^000000000000$'
check "Terraform state resources" "$(tf state list | wc -l | tr -d ' ')" '^[3-9][0-9]$'

echo "Network"
check "VPC available" "$(aws ec2 describe-vpcs --vpc-ids "$VPC" --query 'Vpcs[0].State' --output text)" '^available$'
check "Subnets (public + private)" "$(aws ec2 describe-subnets --filters Name=vpc-id,Values="$VPC" --query 'length(Subnets)' --output text)" '^4$'
check "NAT gateway" "$(aws ec2 describe-nat-gateways --filter Name=vpc-id,Values="$VPC" --query 'NatGateways[0].State' --output text)" '^available$'
check "Security groups (alb, tasks, default)" "$(aws ec2 describe-security-groups --filters Name=vpc-id,Values="$VPC" --query 'length(SecurityGroups)' --output text)" '^3$'

echo "Load balancer"
ALB_ARN="$(aws elbv2 describe-load-balancers --names "$NAME" --query 'LoadBalancers[0].LoadBalancerArn' --output text)"
check "ALB state" "$(aws elbv2 describe-load-balancers --names "$NAME" --query 'LoadBalancers[0].State.Code' --output text)" '^active$'
check "ALB idle timeout (WebSockets)" "$(aws elbv2 describe-load-balancer-attributes --load-balancer-arn "$ALB_ARN" --query "Attributes[?Key=='idle_timeout.timeout_seconds'].Value" --output text)" '^3600$'
check "HTTP listener → forward" "$(aws elbv2 describe-listeners --load-balancer-arn "$ALB_ARN" --query 'Listeners[0].[Port,DefaultActions[0].Type]' --output text | tr '\t' ' ')" '^80 forward$'
TG_ARN="$(aws elbv2 describe-target-groups --names "${NAME}-web" --query 'TargetGroups[0].TargetGroupArn' --output text)"
check "Target group health check" "$(aws elbv2 describe-target-groups --target-group-arns "$TG_ARN" --query 'TargetGroups[0].[TargetType,Port,HealthCheckPath]' --output text | tr '\t' ' ')" '^ip 8080 /healthz$'
check "Listener answers on ${ALB_URL}" "$(curl -s -m 5 -o /dev/null -w '%{http_code} %header{server}' "$ALB_URL/")" '^503 awselb/2.0$'

echo "Container registry"
for app in api web; do
  check "ECR meetly/${app}:${TAG}" "$(aws ecr describe-images --repository-name "meetly/${app}" --image-ids imageTag="$TAG" --query 'imageDetails[0].imageTags[0]' --output text 2>/dev/null)" "^${TAG}$"
done

echo "ECS"
check "Cluster" "$(aws ecs describe-clusters --clusters "$NAME" --query 'clusters[0].status' --output text)" '^ACTIVE$'
check "Service status / desired" "$(aws ecs describe-services --cluster "$NAME" --services "$NAME" --query 'services[0].[status,desiredCount]' --output text | tr '\t' ' ')" '^ACTIVE 1$'
TD="$(out task_definition_arn)"
check "Task definition containers" "$(aws ecs describe-task-definition --task-definition "$TD" --query 'taskDefinition.containerDefinitions[].name' --output text | tr '\t' ' ')" '^api web$'
check "Task definition platform" "$(aws ecs describe-task-definition --task-definition "$TD" --query 'taskDefinition.[requiresCompatibilities[0],runtimePlatform.cpuArchitecture,cpu,memory]' --output text | tr '\t' ' ')" '^FARGATE (ARM64|X86_64) 512 1024$'
check "Web container API_UPSTREAM" "$(aws ecs describe-task-definition --task-definition "$TD" --query "taskDefinition.containerDefinitions[?name=='web'].environment[0].value" --output text)" '^127\.0\.0\.1:3000$'
check "Log group" "$(aws logs describe-log-groups --log-group-name-prefix "/ecs/${NAME}" --query 'logGroups[0].retentionInDays' --output text)" '^[0-9]+$'
check "IAM execution role" "$(aws iam get-role --role-name "${NAME}-task-execution" --query 'Role.RoleName' --output text)" "^${NAME}-task-execution$"

echo "Image round-trip (pull from emulated ECR and boot)"
REG="$(tf output -json ecr_repository_urls | python3 -c 'import json,sys; print(json.load(sys.stdin)["api"].split("/")[0])')"
aws ecr get-login-password | docker login -u AWS --password-stdin "$REG" >/dev/null 2>&1
NET="meetly-verify-$$"
cleanup() { docker rm -f "${NET}-api" "${NET}-web" >/dev/null 2>&1; docker network rm "$NET" >/dev/null 2>&1; }
trap cleanup EXIT
docker network create "$NET" >/dev/null
for app in api web; do docker rmi "${REG}/meetly/${app}:${TAG}" >/dev/null 2>&1; done
check "docker pull meetly/api" "$(docker pull -q "${REG}/meetly/api:${TAG}" 2>&1 | tail -1)" "meetly/api:${TAG}$"
check "docker pull meetly/web" "$(docker pull -q "${REG}/meetly/web:${TAG}" 2>&1 | tail -1)" "meetly/web:${TAG}$"
docker run -d --name "${NET}-api" --network "$NET" --network-alias api --read-only --tmpfs /tmp "${REG}/meetly/api:${TAG}" >/dev/null
docker run -d --name "${NET}-web" --network "$NET" --read-only --tmpfs /tmp -e API_UPSTREAM=api:3000 "${REG}/meetly/web:${TAG}" >/dev/null
for _ in $(seq 1 30); do
  status="$(docker exec "${NET}-web" wget -qO- http://127.0.0.1:8080/api/health 2>/dev/null)" && break
  sleep 1
done
check "Pulled images serve /api/health" "${status:-none}" '"status":"ok"'

echo
echo "Note: the AWS Emulator records ECS tasks but never runs containers, so the ECS service"
echo "stays at 0 running tasks and the ALB answers 503 (no healthy targets). See README."
echo "${PASS} passed, ${FAIL} failed"
[ "$FAIL" -eq 0 ]
