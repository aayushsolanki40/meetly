# Local AWS Emulator target — used by `pnpm tf:emulator <cmd>`.
# The endpoint and CA bundle come from infra/emulator/env.sh (TF_VAR_aws_endpoint_url / TF_VAR_aws_ca_bundle).
environment           = "emulator"
aws_region            = "us-east-1"
wait_for_steady_state = false # the emulator records ECS tasks but never runs containers
ecr_force_delete      = true

app_config = {
  swagger_enabled = true
}
