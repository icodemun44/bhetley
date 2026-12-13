import { logger } from "../shared/logger.js";
import { prisma } from "../shared/prisma/client.js";
import { reconcileStuckPaymentAttempts } from "../modules/payments/payment-attempt.service.js";

async function run(): Promise<void> {
  const resolvedCount = await reconcileStuckPaymentAttempts();
  logger.info({ resolvedCount }, "reconciled stuck payment attempts");
}

run()
  .catch((error: unknown) => {
    logger.error({ err: error }, "payment reconciliation job failed");
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
