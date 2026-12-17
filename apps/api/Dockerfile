# syntax=docker/dockerfile:1.7
# ───────────────────────────── Meetly API (NestJS) ─────────────────────────────
# Build context: repository root.  docker build -f apps/api/Dockerfile .

ARG NODE_VERSION=22-alpine
# Build stages use glibc (pnpm ≥ 11 ships a glibc CLI binary); runtime stays on Alpine.
ARG BUILD_NODE_VERSION=22-bookworm-slim
ARG PNPM_VERSION=12.6.0

FROM node:${BUILD_NODE_VERSION} AS base
ARG PNPM_VERSION
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN npm install -g pnpm@${PNPM_VERSION} && pnpm --version
WORKDIR /repo

# 1) Install dependencies (cached unless manifests change)
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@meetly/api..."

# 2) Compile shared contracts + API, then produce a pruned production bundle
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @meetly/shared build \
 && pnpm --filter @meetly/api build \
 && pnpm --filter @meetly/api deploy --prod --legacy /out

# 3) Minimal runtime image (non-root, tini as PID 1)
FROM node:${NODE_VERSION} AS runtime
LABEL org.opencontainers.image.title="meetly-api" \
      org.opencontainers.image.description="Meetly signaling + REST API" \
      org.opencontainers.image.licenses="MIT"
RUN apk add --no-cache tini
ENV NODE_ENV=production API_PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
