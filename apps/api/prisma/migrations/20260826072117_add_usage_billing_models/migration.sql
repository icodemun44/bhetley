-- CreateEnum
CREATE TYPE "subscription_plan" AS ENUM ('FREE', 'PREMIUM_MONTHLY');

-- CreateEnum
CREATE TYPE "subscription_status" AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ad_network" AS ENUM ('TEST');

-- CreateTable
CREATE TABLE "platform_config" (
    "id" TEXT NOT NULL,
    "singleton" BOOLEAN NOT NULL DEFAULT true,
    "freeDailySeconds" INTEGER NOT NULL DEFAULT 7200,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_ledgers" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "secondsUsed" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usage_ledgers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plan" "subscription_plan" NOT NULL DEFAULT 'PREMIUM_MONTHLY',
    "status" "subscription_status" NOT NULL DEFAULT 'ACTIVE',
    "currentPeriodEnd" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_rewards" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "network" "ad_network" NOT NULL,
    "externalTransactionId" TEXT NOT NULL,
    "rewardSeconds" INTEGER NOT NULL,
    "dateKey" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ad_rewards_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_config_singleton_key" ON "platform_config"("singleton");

-- CreateIndex
CREATE INDEX "usage_ledgers_dateKey_idx" ON "usage_ledgers"("dateKey");

-- CreateIndex
CREATE UNIQUE INDEX "usage_ledgers_participantId_dateKey_key" ON "usage_ledgers"("participantId", "dateKey");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_userId_key" ON "subscriptions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ad_rewards_externalTransactionId_key" ON "ad_rewards"("externalTransactionId");

-- CreateIndex
CREATE INDEX "ad_rewards_participantId_dateKey_idx" ON "ad_rewards"("participantId", "dateKey");

-- AddForeignKey
ALTER TABLE "usage_ledgers" ADD CONSTRAINT "usage_ledgers_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_rewards" ADD CONSTRAINT "ad_rewards_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
