FROM node:22-bookworm-slim AS base
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
ENV HUSKY=0
WORKDIR /app

FROM base AS pruner
COPY . .
RUN npx turbo prune @nepchat/api --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
COPY --from=pruner /app/tsconfig.base.json ./tsconfig.base.json
RUN pnpm --filter @nepchat/api exec prisma generate
RUN pnpm turbo run build --filter=@nepchat/api
RUN pnpm --filter @nepchat/api deploy --prod --legacy /app/deploy
RUN cd /app/deploy && npx --yes prisma@6.19.3 generate
RUN find /app/deploy/node_modules -iname '*onnxruntime_providers_cuda*' -delete \
  && find /app/deploy/node_modules -iname '*onnxruntime_providers_tensorrt*' -delete

FROM node:22-bookworm-slim AS runner
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN groupadd --system --gid 1001 nepchat \
  && useradd --system --uid 1001 --gid nepchat nepchat

COPY --from=builder --chown=nepchat:nepchat /app/deploy .

USER nepchat
ENV NODE_ENV=production
EXPOSE 4000
CMD ["sh", "-c", "npx --yes prisma@6.19.3 migrate deploy && node dist/server.js"]
