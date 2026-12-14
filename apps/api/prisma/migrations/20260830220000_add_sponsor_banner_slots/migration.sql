-- CreateEnum
CREATE TYPE "sponsor_banner_slot" AS ENUM ('LOBBY', 'CHAT');

-- CreateTable
CREATE TABLE "sponsor_banners" (
    "id" TEXT NOT NULL,
    "slot" "sponsor_banner_slot" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "text" TEXT,
    "linkUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sponsor_banners_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sponsor_banners_slot_key" ON "sponsor_banners"("slot");

-- SeedData: carry the existing single sponsor banner into both new slots
INSERT INTO "sponsor_banners" ("id", "slot", "enabled", "text", "linkUrl", "updatedAt")
SELECT gen_random_uuid()::text, 'LOBBY', "sponsorBannerEnabled", "sponsorBannerText", "sponsorBannerLinkUrl", now()
FROM "platform_config"
WHERE "singleton" = true;

INSERT INTO "sponsor_banners" ("id", "slot", "enabled", "text", "linkUrl", "updatedAt")
SELECT gen_random_uuid()::text, 'CHAT', "sponsorBannerEnabled", "sponsorBannerText", "sponsorBannerLinkUrl", now()
FROM "platform_config"
WHERE "singleton" = true;

-- AlterTable
ALTER TABLE "platform_config" DROP COLUMN "sponsorBannerEnabled",
DROP COLUMN "sponsorBannerLinkUrl",
DROP COLUMN "sponsorBannerText";
