-- AlterTable
ALTER TABLE "chat_sessions" ADD COLUMN     "connectedAt" TIMESTAMP(3);

-- Backfill: text-mode sessions never had a connection phase, so their
-- connection time is deterministically their start time. Video-mode
-- rows are intentionally left NULL - there's no way to know, after
-- the fact, whether an old video call actually connected.
UPDATE "chat_sessions" SET "connectedAt" = "startedAt" WHERE "mode" = 'TEXT';

-- AlterTable
ALTER TABLE "follows" ADD COLUMN     "originChatSessionId" TEXT;

-- CreateIndex
CREATE INDEX "chat_sessions_startedAt_idx" ON "chat_sessions"("startedAt");

-- CreateIndex
CREATE INDEX "chat_sessions_endReason_startedAt_idx" ON "chat_sessions"("endReason", "startedAt");

-- CreateIndex
CREATE INDEX "chat_sessions_connectedAt_idx" ON "chat_sessions"("connectedAt");

-- CreateIndex
CREATE INDEX "follows_createdAt_idx" ON "follows"("createdAt");

-- CreateIndex
CREATE INDEX "follows_status_createdAt_idx" ON "follows"("status", "createdAt");

-- CreateIndex
CREATE INDEX "follows_originChatSessionId_idx" ON "follows"("originChatSessionId");

-- CreateIndex
CREATE INDEX "messages_kind_createdAt_idx" ON "messages"("kind", "createdAt");

-- AddForeignKey
ALTER TABLE "follows" ADD CONSTRAINT "follows_originChatSessionId_fkey" FOREIGN KEY ("originChatSessionId") REFERENCES "chat_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
