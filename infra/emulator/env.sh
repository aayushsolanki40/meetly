#!/usr/bin/env bash
# Point the AWS CLI, SDKs and Terraform at the local AWS Emulator.
#   source infra/emulator/env.sh
# Values come from the files the emulator writes on start (regenerated each run).
EMULATOR_PORT="${EMULATOR_PORT:-9297}"
EMULATOR_DIR="${HOME}/.aws/emulator/${EMULATOR_PORT}"

if [ ! -f "${EMULATOR_DIR}/ca.pem" ]; then
  echo "AWS Emulator is not running (no ${EMULATOR_DIR}/ca.pem). Start it with: pnpm emulator:up" >&2
  return 1 2>/dev/null || exit 1
fi

unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_PROFILE
export AWS_ENDPOINT_URL="https://127.0.0.1:${EMULATOR_PORT}"
export AWS_SHARED_CREDENTIALS_FILE="${EMULATOR_DIR}/emulator_credentials"
export AWS_CONFIG_FILE="${EMULATOR_DIR}/config"
export AWS_CA_BUNDLE="${EMULATOR_DIR}/ca.pem"
export AWS_EC2_METADATA_DISABLED=true
export AWS_DISABLE_HOST_PREFIX_INJECTION=true
export AWS_REGION="${AWS_REGION:-us-east-1}"
export AWS_DEFAULT_REGION="${AWS_REGION}"
# Terraform: feed the emulator endpoint + CA to the AWS provider (see infra/terraform/providers.tf).
export TF_VAR_aws_endpoint_url="${AWS_ENDPOINT_URL}"
export TF_VAR_aws_ca_bundle="${AWS_CA_BUNDLE}"
