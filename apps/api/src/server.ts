import { createServer } from "node:http";
import { createApp } from "./app.js";
import { env, isRedisRealtime, isTest, realtimeDriver, TurnProvider } from "./shared/config/env.js";
import { logger } from "./shared/logger.js";
import { closeRedis, connectRedis } from "./shared/redis/redis.client.js";
import { createSocketServer, shutdownSocketServer } from "./socket-server.js";
import type { AppSocketServer } from "./shared/socket/types.js";
import { assertTurnReachableOrWarn } from "./modules/realtime/turn-connectivity-check.js";

const SHUTDOWN_SIGNALS = ["SIGTERM", "SIGINT"] as const;
const FORCED_EXIT_TIMEOUT_MS = 10_000;

const app = createApp();
const server = createServer(app);

async function start(): Promise<AppSocketServer> {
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

  return io;
}

const ioPromise = start();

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

  const io = await ioPromise;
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
