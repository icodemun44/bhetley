-- AlterTable
ALTER TABLE "user_progress" ADD COLUMN     "leaderboardOptIn" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "homeCity" "nepal_city";
