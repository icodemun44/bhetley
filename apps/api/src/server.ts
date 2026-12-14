import { createServer } from "node:http";

const SHUTDOWN_SIGNALS = ["SIGTERM", "SIGINT"] as const;
const FORCED_EXIT_TIMEOUT_MS = 10_000;
const REDIS_PROBE_TIMEOUT_MS = 5_000;

async function probeRedis(): Promise<Error | null> {
  const url = process.env.REDIS_URL;
  if (!url || process.env.REALTIME_DRIVER === "memory") return null;

  const { Redis } = await import("ioredis");
  const probe = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
    connectTimeout: REDIS_PROBE_TIMEOUT_MS,
  });

  try {
    await probe.connect();
    await probe.ping();
    return null;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  } finally {
    probe.disconnect();
  }
}

async function main(): Promise<void> {
  const redisProbeError = await probeRedis();

  if (redisProbeError && process.env.NODE_ENV === "production") {
    const bootLogger = (await import("./shared/logger.js")).logger;
    bootLogger.fatal(
      { err: redisProbeError },
      "redis:error - unreachable at boot in production, exiting",
    );
    process.exit(1);
  }
  if (redisProbeError) {
    process.env.REALTIME_DRIVER = "memory";
  }

  const { logger } = await import("./shared/logger.js");
  const { env, isRedisRealtime, isTest, realtimeDriver, TurnProvider } =
    await import("./shared/config/env.js");
  const { createApp } = await import("./app.js");
  const { createSocketServer, shutdownSocketServer } = await import("./socket-server.js");
  const { closeRedis, connectRedis } = await import("./shared/redis/redis.client.js");
  const { assertTurnReachableOrWarn } =
    await import("./modules/realtime/turn-connectivity-check.js");

  if (redisProbeError) {
    logger.error(
      { err: redisProbeError },
      "redis:error - unreachable at boot, continuing on the in-memory realtime driver",
    );
  }

  const server = createServer(createApp());

  if (isRedisRealtime) {
    try {
      await connectRedis();
    } catch (error) {
      logger.fatal({ err: error }, "redis:error - failed to connect at boot, exiting");
      process.exit(1);
    }
  }

  const io = createSocketServer(server);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV, realtimeDriver }, "api listening");
    if (!isTest && env.TURN_PROVIDER === TurnProvider.SelfHosted) void assertTurnReachableOrWarn();
  });

  let shuttingDown = false;

  async function shutdown(signal: string): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info({ signal }, "shutting down");

    const forcedExit = setTimeout(() => {
      logger.error("shutdown timed out, forcing exit");
      process.exit(1);
    }, FORCED_EXIT_TIMEOUT_MS);
    forcedExit.unref();

    await shutdownSocketServer(io);
    await new Promise((resolve) => setTimeout(resolve, env.GRACEFUL_SHUTDOWN_DRAIN_MS));
    io.close();
    await closeRedis();

    server.close((error) => {
      if (error) {
        logger.error({ err: error }, "error closing server");
        process.exit(1);
      }
      logger.info("shutdown complete");
      process.exit(0);
    });
  }

  for (const signal of SHUTDOWN_SIGNALS) {
    process.on(signal, () => void shutdown(signal));
  }

  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "unhandled rejection");
  });

  process.on("uncaughtException", (error) => {
    logger.fatal({ err: error }, "uncaught exception");
    void shutdown("uncaughtException");
  });
}

void main();
