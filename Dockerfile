# syntax=docker/dockerfile:1
# The bot in apps/dsabot, built from the repository root with its workspace packages.
FROM node:26-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818 AS build
RUN npm install --global --no-fund --no-audit pnpm@12.29.0
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY packages ./packages
COPY apps/dsabot ./apps/dsabot
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @dsabot/app...
RUN cd apps/dsabot && pnpm exec tsdown

# The bundle inlines every dependency, so the image holds no node_modules.
FROM node:26-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818
RUN useradd --system --uid 10001 --no-create-home dsabot
WORKDIR /app
COPY --from=build /src/apps/dsabot/dist ./dist
# DEFAULT_MIGRATIONS resolves to ../drizzle from the bundle.
COPY packages/db/drizzle ./drizzle
ENV NODE_ENV=production \
    TZ=UTC
USER dsabot
# Healthy while connected to Discord (src/health.ts).
HEALTHCHECK --interval=30s --timeout=10s --start-period=2m --start-interval=5s --retries=3 \
    CMD ["node", "dist/healthcheck.js"]
# The heap limit stays below the container's 256 MB.
CMD ["node", "--enable-source-maps", "--max-old-space-size=160", "dist/main.js"]
