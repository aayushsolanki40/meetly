#!/usr/bin/env bash
# Run Terraform against the local AWS Emulator.
#   pnpm tf:emulator plan | apply | destroy | output | state list | …
# Uses workspace "emulator" and environments/emulator.tfvars. Because the emulator
# keeps everything in memory, its state is reset whenever the emulator restarts.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TF_DIR="${ROOT}/infra/terraform"
# shellcheck source=../emulator/env.sh
source "${ROOT}/infra/emulator/env.sh"

cd "${TF_DIR}"
[ -d .terraform ] || terraform init -input=false >/dev/null

# The emulator regenerates its CA on every start; if it changed, the old state
# describes resources that no longer exist, so start from a clean workspace.
STAMP="${TF_DIR}/terraform.tfstate.d/emulator/.emulator-ca.sha256"
CURRENT_CA="$(shasum -a 256 "${AWS_CA_BUNDLE}" | cut -d' ' -f1)"
if [ -f "${STAMP}" ] && [ "$(cat "${STAMP}")" != "${CURRENT_CA}" ]; then
  echo "AWS Emulator restarted since the last apply; resetting the emulator workspace state." >&2
  rm -f "${TF_DIR}/terraform.tfstate.d/emulator/terraform.tfstate"*
fi
terraform workspace select -or-create emulator >/dev/null
mkdir -p "$(dirname "${STAMP}")" && echo "${CURRENT_CA}" > "${STAMP}"

cmd="${1:-plan}"; shift || true
case "${cmd}" in
  plan | apply | destroy | import | refresh)
    exec terraform "${cmd}" -var-file=environments/emulator.tfvars "$@" ;;
  *)
    exec terraform "${cmd}" "$@" ;;
esac
