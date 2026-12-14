-- AlterEnum
ALTER TYPE "ad_network" ADD VALUE 'ADMIN_GRANT';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "audit_action" ADD VALUE 'SUBSCRIPTION_GRANTED';
ALTER TYPE "audit_action" ADD VALUE 'COINS_GRANTED';
ALTER TYPE "audit_action" ADD VALUE 'BONUS_TIME_GRANTED';

-- AlterEnum
ALTER TYPE "coin_ledger_entry_type" ADD VALUE 'ADMIN_GRANT';
