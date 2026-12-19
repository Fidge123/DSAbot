# syntax=docker/dockerfile:1
FROM node:26-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818 AS build
RUN npm install --global --no-fund --no-audit pnpm@12.29.0
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY packages ./packages
COPY apps/dsabot ./apps/dsabot
COPY apps/web ./apps/web
COPY tools/e2e ./tools/e2e
COPY tools/regelwiki ./tools/regelwiki
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @dsabot/app... --filter @dsabot/regelwiki... --filter @dsabot/web...
RUN cd apps/dsabot && pnpm exec tsdown
RUN cd apps/web && pnpm exec vite build

FROM node:26-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818
RUN useradd --system --uid 10001 --no-create-home dsabot
WORKDIR /app
COPY --from=build /src/apps/dsabot/dist ./dist
COPY --from=build /src/apps/web/build ./web
COPY packages/db/drizzle ./drizzle
ENV NODE_ENV=production \
    TZ=UTC
USER dsabot
HEALTHCHECK --interval=30s --timeout=10s --start-period=2m --start-interval=5s --retries=3 \
    CMD ["node", "dist/healthcheck.js"]
CMD ["node", "--enable-source-maps", "--max-old-space-size=160", "dist/main.js"]
