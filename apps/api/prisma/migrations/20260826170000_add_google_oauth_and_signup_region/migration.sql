-- AlterTable
ALTER TABLE "users"
  ALTER COLUMN "phoneHash" DROP NOT NULL,
  ALTER COLUMN "phoneEncrypted" DROP NOT NULL,
  ADD COLUMN "googleId" TEXT,
  ADD COLUMN "emailHash" TEXT,
  ADD COLUMN "emailEncrypted" TEXT,
  ADD COLUMN "signupCountryCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");

-- CreateIndex
CREATE UNIQUE INDEX "users_emailHash_key" ON "users"("emailHash");
