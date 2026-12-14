-- CreateEnum
CREATE TYPE "badge_shape" AS ENUM ('CIRCLE', 'HEXAGON', 'SHIELD', 'STAR', 'ROUNDED_SQUARE');

-- AlterTable
ALTER TABLE "badge_definitions" ADD COLUMN     "backgroundColor" TEXT,
ADD COLUMN     "borderColor" TEXT,
ADD COLUMN     "designConfig" JSONB,
ADD COLUMN     "iconName" TEXT,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "shape" "badge_shape";
