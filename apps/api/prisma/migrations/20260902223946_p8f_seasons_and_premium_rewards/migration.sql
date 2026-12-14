-- AlterTable
ALTER TABLE "badge_definitions" ADD COLUMN     "seasonId" TEXT;

-- AlterTable
ALTER TABLE "conversation_prompts" ADD COLUMN     "seasonId" TEXT;

-- AlterTable
ALTER TABLE "quest_templates" ADD COLUMN     "premiumCoinBonus" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "seasonId" TEXT;

-- CreateTable
CREATE TABLE "quest_seasons" (
    "id" TEXT NOT NULL,
    "titleKey" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quest_seasons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quest_seasons_isActive_startDate_endDate_idx" ON "quest_seasons"("isActive", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "badge_definitions_seasonId_idx" ON "badge_definitions"("seasonId");

-- CreateIndex
CREATE INDEX "conversation_prompts_seasonId_idx" ON "conversation_prompts"("seasonId");

-- CreateIndex
CREATE INDEX "quest_templates_seasonId_idx" ON "quest_templates"("seasonId");

-- AddForeignKey
ALTER TABLE "quest_templates" ADD CONSTRAINT "quest_templates_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "quest_seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation_prompts" ADD CONSTRAINT "conversation_prompts_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "quest_seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badge_definitions" ADD CONSTRAINT "badge_definitions_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "quest_seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
