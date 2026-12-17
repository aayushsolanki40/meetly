# syntax=docker/dockerfile:1.7
# ──────────────────── Meetly Web (React SPA served by nginx) ────────────────────
# Build context: repository root.  docker build -f apps/web/Dockerfile .

ARG NODE_VERSION=22-alpine
# Build stages use glibc (pnpm ≥ 11 ships a glibc CLI binary); runtime stays on Alpine.
ARG BUILD_NODE_VERSION=22-bookworm-slim
ARG PNPM_VERSION=12.6.0

FROM node:${BUILD_NODE_VERSION} AS base
ARG PNPM_VERSION
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN npm install -g pnpm@${PNPM_VERSION}
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@meetly/web..."

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm --filter @meetly/shared build && pnpm --filter @meetly/web build

# Unprivileged nginx (listens on 8080, runs as uid 101)
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
LABEL org.opencontainers.image.title="meetly-web" \
      org.opencontainers.image.description="Meetly web client + gateway" \
      org.opencontainers.image.licenses="MIT"
COPY apps/web/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY apps/web/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY apps/web/nginx/templates /etc/nginx/templates
# API_UPSTREAM: host:port of the Meetly API (Compose service name by default).
# Templates render into /tmp so the container keeps a read-only root filesystem.
ENV API_UPSTREAM=api:3000 \
    NGINX_ENVSUBST_OUTPUT_DIR=/tmp \
    NGINX_ENVSUBST_FILTER=API_UPSTREAM
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
