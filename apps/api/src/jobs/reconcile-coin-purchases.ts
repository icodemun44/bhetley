import { logger } from "../shared/logger.js";
import { prisma } from "../shared/prisma/client.js";
import { reconcileStuckCoinPurchaseAttempts } from "../modules/coins/coin-purchase.service.js";

async function run(): Promise<void> {
  const resolvedCount = await reconcileStuckCoinPurchaseAttempts();
  logger.info({ resolvedCount }, "reconciled stuck coin purchase attempts");
}

run()
  .catch((error: unknown) => {
    logger.error({ err: error }, "coin purchase reconciliation job failed");
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
