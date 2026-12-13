-- CreateEnum
CREATE TYPE "coin_ledger_entry_type" AS ENUM ('PURCHASE', 'GIFT_SENT', 'GIFT_RECEIVED');

-- CreateEnum
CREATE TYPE "coin_gift_status" AS ENUM ('PENDING', 'CLAIMED');

-- CreateTable
CREATE TABLE "coin_wallets" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coin_wallets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coin_ledger_entries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "coin_ledger_entry_type" NOT NULL,
    "amount" INTEGER NOT NULL,
    "coinGiftId" TEXT,
    "purchaseAttemptId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coin_gifts" (
    "id" TEXT NOT NULL,
    "senderUserId" TEXT NOT NULL,
    "recipientUserId" TEXT NOT NULL,
    "chatSessionId" TEXT,
    "amount" INTEGER NOT NULL,
    "status" "coin_gift_status" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),

    CONSTRAINT "coin_gifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coin_purchase_attempts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "coins" INTEGER NOT NULL,
    "amountNpr" INTEGER NOT NULL,
    "productCode" TEXT NOT NULL,
    "transactionUuid" TEXT NOT NULL,
    "status" "payment_status" NOT NULL DEFAULT 'PENDING',
    "refId" TEXT,
    "initiatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coin_purchase_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "coin_wallets_userId_key" ON "coin_wallets"("userId");

-- CreateIndex
CREATE INDEX "coin_ledger_entries_userId_createdAt_idx" ON "coin_ledger_entries"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "coin_gifts_recipientUserId_status_createdAt_idx" ON "coin_gifts"("recipientUserId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "coin_gifts_senderUserId_createdAt_idx" ON "coin_gifts"("senderUserId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "coin_purchase_attempts_transactionUuid_key" ON "coin_purchase_attempts"("transactionUuid");

-- CreateIndex
CREATE INDEX "coin_purchase_attempts_userId_initiatedAt_idx" ON "coin_purchase_attempts"("userId", "initiatedAt");

-- CreateIndex
CREATE INDEX "coin_purchase_attempts_status_expiresAt_idx" ON "coin_purchase_attempts"("status", "expiresAt");

-- AddForeignKey
ALTER TABLE "coin_wallets" ADD CONSTRAINT "coin_wallets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_ledger_entries" ADD CONSTRAINT "coin_ledger_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_ledger_entries" ADD CONSTRAINT "coin_ledger_entries_coinGiftId_fkey" FOREIGN KEY ("coinGiftId") REFERENCES "coin_gifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_ledger_entries" ADD CONSTRAINT "coin_ledger_entries_purchaseAttemptId_fkey" FOREIGN KEY ("purchaseAttemptId") REFERENCES "coin_purchase_attempts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_gifts" ADD CONSTRAINT "coin_gifts_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_gifts" ADD CONSTRAINT "coin_gifts_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_gifts" ADD CONSTRAINT "coin_gifts_chatSessionId_fkey" FOREIGN KEY ("chatSessionId") REFERENCES "chat_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_purchase_attempts" ADD CONSTRAINT "coin_purchase_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
