-- CreateEnum
CREATE TYPE "moderation_event_type" AS ENUM ('TEXT_FLAGGED', 'FRAME_FLAGGED', 'SAMPLING_MISSING', 'REPORT_FILED');

-- CreateTable
CREATE TABLE "moderation_events" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "chatSessionId" TEXT,
    "type" "moderation_event_type" NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "moderation_events_participantId_createdAt_idx" ON "moderation_events"("participantId", "createdAt");

-- CreateIndex
CREATE INDEX "moderation_events_type_createdAt_idx" ON "moderation_events"("type", "createdAt");

-- AddForeignKey
ALTER TABLE "moderation_events" ADD CONSTRAINT "moderation_events_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_events" ADD CONSTRAINT "moderation_events_chatSessionId_fkey" FOREIGN KEY ("chatSessionId") REFERENCES "chat_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
