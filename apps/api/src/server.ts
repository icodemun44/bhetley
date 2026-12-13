import { createApp } from "./app.js";
import { env } from "./shared/config/env.js";
import { logger } from "./shared/logger.js";

const SHUTDOWN_SIGNALS = ["SIGTERM", "SIGINT"] as const;
const FORCED_EXIT_TIMEOUT_MS = 10_000;

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, "api listening");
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
