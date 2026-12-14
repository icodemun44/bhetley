-- CreateEnum
CREATE TYPE "quest_category" AS ENUM ('SESSION_COUNT', 'DURATION', 'DISTINCT_PARTNERS', 'TEXT_MESSAGE', 'SOCIAL');

-- CreateEnum
CREATE TYPE "prompt_category" AS ENUM ('CULTURE', 'LOCAL', 'DEBATE', 'ICEBREAKER');

-- CreateEnum
CREATE TYPE "badge_kind" AS ENUM ('MILESTONE', 'STREAK', 'SEASONAL', 'CUSTOM');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "audit_action" ADD VALUE 'QUEST_TEMPLATE_UPDATED';
ALTER TYPE "audit_action" ADD VALUE 'PROMPT_UPDATED';
ALTER TYPE "audit_action" ADD VALUE 'BADGE_DEFINITION_UPDATED';
ALTER TYPE "audit_action" ADD VALUE 'BADGE_GRANTED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "audit_target_type" ADD VALUE 'QUEST_TEMPLATE';
ALTER TYPE "audit_target_type" ADD VALUE 'PROMPT';
ALTER TYPE "audit_target_type" ADD VALUE 'BADGE_DEFINITION';

-- CreateTable
CREATE TABLE "quest_templates" (
    "id" TEXT NOT NULL,
    "category" "quest_category" NOT NULL,
    "titleKey" TEXT NOT NULL,
    "descriptionKey" TEXT NOT NULL,
    "targetCount" INTEGER NOT NULL,
    "xpReward" INTEGER NOT NULL,
    "coinReward" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quest_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quest_assignments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "dateKey" TEXT NOT NULL,
    "progressCount" INTEGER NOT NULL DEFAULT 0,
    "progressData" JSONB,
    "completedAt" TIMESTAMP(3),
    "rewardedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quest_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "totalXp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "currentStreakDays" INTEGER NOT NULL DEFAULT 0,
    "longestStreakDays" INTEGER NOT NULL DEFAULT 0,
    "lastActivityDateKey" TEXT,
    "streakFreezesAvailable" INTEGER NOT NULL DEFAULT 0,
    "lastFreezeGrantDateKey" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversation_prompts" (
    "id" TEXT NOT NULL,
    "category" "prompt_category" NOT NULL,
    "textKey" TEXT NOT NULL,
    "interest" TEXT,
    "city" "nepal_city",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversation_prompts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "badge_definitions" (
    "id" TEXT NOT NULL,
    "kind" "badge_kind" NOT NULL,
    "titleKey" TEXT NOT NULL,
    "descriptionKey" TEXT NOT NULL,
    "iconKey" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "badge_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "badge_awards" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "badgeDefinitionId" TEXT NOT NULL,
    "awardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "equippedAt" TIMESTAMP(3),

    CONSTRAINT "badge_awards_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quest_templates_isActive_category_idx" ON "quest_templates"("isActive", "category");

-- CreateIndex
CREATE INDEX "quest_assignments_userId_dateKey_idx" ON "quest_assignments"("userId", "dateKey");

-- CreateIndex
CREATE UNIQUE INDEX "quest_assignments_userId_templateId_dateKey_key" ON "quest_assignments"("userId", "templateId", "dateKey");

-- CreateIndex
CREATE UNIQUE INDEX "user_progress_userId_key" ON "user_progress"("userId");

-- CreateIndex
CREATE INDEX "conversation_prompts_isActive_category_idx" ON "conversation_prompts"("isActive", "category");

-- CreateIndex
CREATE INDEX "badge_awards_userId_idx" ON "badge_awards"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "badge_awards_userId_badgeDefinitionId_key" ON "badge_awards"("userId", "badgeDefinitionId");

-- AddForeignKey
ALTER TABLE "quest_assignments" ADD CONSTRAINT "quest_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quest_assignments" ADD CONSTRAINT "quest_assignments_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "quest_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badge_awards" ADD CONSTRAINT "badge_awards_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badge_awards" ADD CONSTRAINT "badge_awards_badgeDefinitionId_fkey" FOREIGN KEY ("badgeDefinitionId") REFERENCES "badge_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
