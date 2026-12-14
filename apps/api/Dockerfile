FROM node:22-bookworm-slim AS base
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
ENV HUSKY=0
WORKDIR /app

FROM base AS pruner
COPY . .
RUN npx turbo prune @bhetly/api --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
COPY --from=pruner /app/tsconfig.base.json ./tsconfig.base.json
RUN pnpm --filter @bhetly/api exec prisma generate
RUN pnpm turbo run build --filter=@bhetly/api
RUN pnpm --filter @bhetly/api deploy --prod --legacy /app/deploy
RUN cd /app/deploy && npx prisma generate
RUN find /app/deploy/node_modules -iname '*onnxruntime_providers_cuda*' -delete \
  && find /app/deploy/node_modules -iname '*onnxruntime_providers_tensorrt*' -delete

FROM node:22-bookworm-slim AS runner
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN groupadd --system --gid 1001 bhetly \
  && useradd --system --uid 1001 --gid bhetly bhetly

COPY --from=builder --chown=bhetly:bhetly /app/deploy .

USER bhetly
ENV NODE_ENV=production
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
