# syntax=docker/dockerfile:1.7@sha256:a57df69d0ea827fb7266491f2813635de6f17269be881f696fbfdf2d83dda33e
# AreSocial server images (#249). Built from the repository root:
#   docker build -f deploy/Dockerfile --target web .
#   docker build -f deploy/Dockerfile --target worker .
# web:    the Next.js server only (standalone output), small.
# worker: the media worker, with the full source and tools. Also runs the
#         one-off jobs: migrations, bucket setup and the demo seed.

FROM node:24.24.0-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base

# ─── Dependencies (web and packages/shared; the Expo app is left out) ────────
FROM base AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
# Only the manifest, so the lockfile matches the workspace; nothing of the
# Expo app is installed.
COPY apps/mobile/package.json apps/mobile/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@aresocial/web..."

# ─── Source + Prisma client ─────────────────────────────────────────────────
FROM deps AS source
COPY . .
# Prisma only needs a URL shape to generate the client; nothing connects.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm --filter @aresocial/web exec prisma generate

# ─── Next.js build ──────────────────────────────────────────────────────────
FROM source AS build
# Public, non-secret values that Next.js fixes at build time: the CSP and
# other headers, metadata URLs and the build label.
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG MEDIA_PUBLIC_BASE_URL=
ARG S3_PUBLIC_ENDPOINT=
ARG SITE_NOINDEX=
ARG APP_VERSION=dev
ARG APP_BUILD=0
ARG APP_COMMIT=local
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_OUTPUT=standalone \
    NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL} \
    MEDIA_PUBLIC_BASE_URL=${MEDIA_PUBLIC_BASE_URL} \
    S3_PUBLIC_ENDPOINT=${S3_PUBLIC_ENDPOINT} \
    SITE_NOINDEX=${SITE_NOINDEX} \
    APP_VERSION=${APP_VERSION} \
    APP_BUILD=${APP_BUILD} \
    APP_COMMIT=${APP_COMMIT} \
    DATABASE_URL=postgresql://build:build@localhost:5432/build
# The key that keeps server action ids the same between builds (#460), as a
# build secret: build arguments can be recorded with a published image.
# Without it, Next.js makes a random key for this build.
RUN --mount=type=secret,id=server_actions_key \
    if [ -s /run/secrets/server_actions_key ]; then \
      export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(cat /run/secrets/server_actions_key)"; \
    fi; \
    pnpm --filter @aresocial/web build

# ─── web ────────────────────────────────────────────────────────────────────
FROM base AS web
WORKDIR /app
ARG APP_VERSION=dev
ARG APP_BUILD=0
ARG APP_COMMIT=local
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    APP_VERSION=${APP_VERSION} \
    APP_BUILD=${APP_BUILD} \
    APP_COMMIT=${APP_COMMIT}
# outputFileTracingRoot is the workspace root, so the server sits at apps/web.
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
# Session locations (#266): the worker writes GeoLite2 files to the shared
# geoip volume; the web server only reads them.
ENV GEOIP_DIR=/data/geoip
RUN mkdir -p /data/geoip && chown node:node /data/geoip
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "apps/web/server.js"]

# ─── worker (and one-off jobs) ──────────────────────────────────────────────
FROM source AS worker
ARG APP_VERSION=dev
ARG APP_BUILD=0
ARG APP_COMMIT=local
ENV NODE_ENV=production \
    APP_VERSION=${APP_VERSION} \
    APP_BUILD=${APP_BUILD} \
    APP_COMMIT=${APP_COMMIT}
WORKDIR /app/apps/web
# The weekly "geoip-update" job writes here (#266): the geoip volume.
ENV GEOIP_DIR=/data/geoip
RUN mkdir -p /data/geoip && chown node:node /data/geoip
# Data exports are built here (#390): the exports volume, on disk.
ENV DATA_EXPORT_DIR=/data/exports
RUN mkdir -p /data/exports && chown node:node /data/exports && chmod 700 /data/exports
# Read-only for the node user: nothing here needs writing at runtime (tsx
# caches in /tmp).
USER node
# tsx resolves the "@/..." paths from tsconfig.json.
CMD ["node", "--import", "tsx", "src/workers/media-worker.ts"]
