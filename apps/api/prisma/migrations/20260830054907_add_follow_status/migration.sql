-- CreateEnum
CREATE TYPE "follow_status" AS ENUM ('PENDING', 'ACCEPTED');

-- AlterTable
ALTER TABLE "follows" ADD COLUMN     "status" "follow_status" NOT NULL DEFAULT 'PENDING';

-- Backfill
UPDATE "follows" SET "status" = 'ACCEPTED';
