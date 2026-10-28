FROM oven/bun:1.4-slim AS base
LABEL maintainer="usman@usman-ghani.dev"
LABEL owner="usman@usman-ghani.dev"
WORKDIR /app

FROM base AS install-dev
COPY package.json bun.lock ./
RUN --mount=type=cache,id=global-bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

FROM base AS install-prod
COPY package.json bun.lock ./
RUN --mount=type=cache,id=global-bun-cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production

FROM install-dev AS development
COPY . .
RUN bun dotenvx protect --docker
EXPOSE 3000
CMD ["bun", "run", "dev"]

FROM install-dev AS prerelease
COPY . .
RUN bun dotenvx protect --docker
RUN bun run build

FROM base AS release
ENV NODE_ENV=production
COPY --from=install-prod /app/node_modules ./node_modules
COPY --from=prerelease /app/dist ./dist
COPY --from=prerelease /app/package.json ./
COPY --from=prerelease /app/.env.pord ./
USER bun
EXPOSE 3000
CMD ["bun", "run", "start"]