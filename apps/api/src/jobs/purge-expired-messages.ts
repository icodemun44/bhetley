import { logger } from "../shared/logger.js";
import { prisma } from "../shared/prisma/client.js";
import { purgeExpiredSessionMessages } from "../modules/chat/message.service.js";

async function run(): Promise<void> {
  const deletedCount = await purgeExpiredSessionMessages();
  logger.info({ deletedCount }, "purged expired session messages");
}

run()
  .catch((error: unknown) => {
    logger.error({ err: error }, "message purge job failed");
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
