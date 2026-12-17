# syntax=docker/dockerfile:1.7
# ─────────────── AWS Emulator (https://github.com/aws/aws-emulator) ───────────────
# AWS publishes no prebuilt image, so we build one from the official, GPG-signed RPM.
# The signature is verified against AWS's publishing key before installing; the
# build fails if the key fingerprint or the package signature does not match.
#
#   docker build -t meetly/aws-emulator infra/emulator

ARG BASE_IMAGE=public.ecr.aws/amazonlinux/amazonlinux:2023-minimal

FROM ${BASE_IMAGE} AS verify
ARG TARGETARCH
ARG CHANNEL=LTS/latest
# AWS publishing key fingerprint, from the AWS Emulator User Guide (getting-started-linux).
ARG AWS_PUBLISHING_FPR=98BCF336A3BE53B734E967C52E5BF49BD940F624
WORKDIR /work
RUN set -eu; \
    case "${TARGETARCH:-amd64}" in \
      arm64) ARCH=aarch64 ;; \
      amd64) ARCH=x86_64 ;; \
      *) echo "unsupported arch: ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    BASE="https://downloads.aws.com/aws-emulator/packages/aws-emulator/${CHANNEL}"; \
    curl -fsSLo aws-emulator.rpm     "${BASE}/aws-emulator-${ARCH}.rpm"; \
    curl -fsSLo aws-emulator.rpm.sig "${BASE}/aws-emulator-${ARCH}.rpm.sig"; \
    curl -fsSLo aws-publishing.asc   https://downloads.aws.com/keys/gpg/current.asc; \
    export GNUPGHOME="$(mktemp -d)"; \
    # gnupg2-minimal has no gpg-agent, so --import exits non-zero after importing;
    # the explicit fingerprint check below is what gates trust in the key.
    gpg --batch --import aws-publishing.asc || true; \
    gpg --batch --with-colons --fingerprint | awk -F: '/^fpr:/ {print $10}' | grep -qx "${AWS_PUBLISHING_FPR}" \
      || { echo "AWS publishing key fingerprint mismatch" >&2; exit 1; }; \
    gpg --batch --verify aws-emulator.rpm.sig aws-emulator.rpm; \
    echo "aws-emulator package signature verified"

FROM ${BASE_IMAGE} AS runtime
LABEL org.opencontainers.image.title="aws-emulator" \
      org.opencontainers.image.description="Local AWS API emulator for Meetly's Terraform stack" \
      org.opencontainers.image.source="https://github.com/aws/aws-emulator"
RUN --mount=type=bind,from=verify,source=/work/aws-emulator.rpm,target=/tmp/aws-emulator.rpm \
    rpm -i /tmp/aws-emulator.rpm \
 && mkdir -p /home/emulator && chown 1000 /home/emulator
USER 1000
ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0
ENTRYPOINT ["aws-emulator"]
