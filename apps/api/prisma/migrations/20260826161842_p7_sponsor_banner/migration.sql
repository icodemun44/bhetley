-- AlterTable
ALTER TABLE "platform_config" ADD COLUMN     "sponsorBannerEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sponsorBannerLinkUrl" TEXT,
ADD COLUMN     "sponsorBannerText" TEXT;
