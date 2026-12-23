# web: servidor de Next. ops: migraciones, alta del administrador y simulador de la demo.
FROM node:24-trixie-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml prisma.config.ts ./
COPY prisma/schema.prisma ./prisma/
RUN --mount=type=cache,id=tracking-pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS source
COPY src ./src
COPY tsconfig.json next.config.ts postcss.config.mjs ./

FROM source AS build
ENV NEXT_STANDALONE=1 NEXT_BUILD_CPUS=2
RUN pnpm build

FROM source AS ops
COPY prisma ./prisma
COPY scripts ./scripts
USER node

FROM node:24-trixie-slim AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
