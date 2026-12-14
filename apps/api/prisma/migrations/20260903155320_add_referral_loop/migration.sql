-- AlterEnum
ALTER TYPE "coin_ledger_entry_type" ADD VALUE 'REFERRAL_REWARD';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "referralActivatedAt" TIMESTAMP(3),
ADD COLUMN     "referralCode" TEXT,
ADD COLUMN     "referredById" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_referralCode_key" ON "users"("referralCode");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

