#!/usr/bin/env bash
# Push the meetly-api / meetly-web images (built by `docker compose build`) to the
# ECR repositories created by Terraform.
#
#   bash infra/scripts/push-images.sh             # real AWS (current AWS credentials)
#   bash infra/scripts/push-images.sh --emulator  # local AWS Emulator  (pnpm emulator:push)
#
# Env: IMAGE_TAG (default 1.0.0, must match var.image_tag), PLATFORM (default linux/arm64,
# must match var.cpu_architecture).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TAG="${IMAGE_TAG:-1.0.0}"
PLATFORM="${PLATFORM:-linux/arm64}"
TARGET="aws"
[ "${1:-}" = "--emulator" ] && TARGET="emulator"

if [ "${TARGET}" = "emulator" ]; then
  # shellcheck source=../emulator/env.sh
  source "${ROOT}/infra/emulator/env.sh"
  tf() { bash "${ROOT}/infra/scripts/tf-emulator.sh" "$@"; }
else
  tf() { terraform -chdir="${ROOT}/infra/terraform" "$@"; }
fi

URLS_JSON="$(tf output -json ecr_repository_urls)"
url_for() { python3 -c 'import json,sys; print(json.loads(sys.argv[1])[sys.argv[2]])' "${URLS_JSON}" "$1"; }
REGISTRY="$(url_for api | cut -d/ -f1)"

echo "→ Logging in to ${REGISTRY} (${TARGET})"
aws ecr get-login-password | docker login --username AWS --password-stdin "${REGISTRY}" >/dev/null

for app in api web; do
  url="$(url_for "${app}")"
  repo="${url#*/}"
  local_image="meetly-${app}:${TAG}"
  remote_image="${url}:${TAG}"

  docker image inspect "${local_image}" >/dev/null 2>&1 \
    || { echo "✗ ${local_image} not found; run: docker compose build" >&2; exit 1; }

  if aws ecr describe-images --repository-name "${repo}" --image-ids "imageTag=${TAG}" >/dev/null 2>&1; then
    echo "✓ ${remote_image} already exists (tags are immutable), skipping"
    continue
  fi

  echo "→ Pushing ${local_image} → ${remote_image} (${PLATFORM})"
  docker tag "${local_image}" "${remote_image}"
  if [ "${TARGET}" = "aws" ]; then
    docker push --quiet --platform "${PLATFORM}" "${remote_image}"
  else
    # The emulator's registry accepts layer (blob) uploads but refuses manifest PUTs,
    # so upload the layers with docker and register the manifest through the ECR API.
    docker push --quiet --platform "${PLATFORM}" "${remote_image}" >/dev/null 2>&1 || true
    manifest="$(docker save --platform "${PLATFORM}" "${local_image}" | python3 "${ROOT}/infra/scripts/oci-manifest.py" "${PLATFORM}")"
    aws ecr put-image --repository-name "${repo}" --image-tag "${TAG}" \
      --image-manifest "${manifest}" --query 'image.imageId.imageDigest' --output text >/dev/null
  fi
  digest="$(aws ecr describe-images --repository-name "${repo}" --image-ids "imageTag=${TAG}" \
    --query 'imageDetails[0].imageDigest' --output text)"
  echo "✓ ${remote_image} @ ${digest}"
done
