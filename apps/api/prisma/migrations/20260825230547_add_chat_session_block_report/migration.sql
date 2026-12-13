-- CreateEnum
CREATE TYPE "chat_mode" AS ENUM ('VIDEO', 'TEXT');

-- CreateEnum
CREATE TYPE "session_end_reason" AS ENUM ('SKIPPED', 'PEER_DISCONNECTED', 'TIME_LIMIT_REACHED', 'REPORTED', 'MODERATION_BLOCKED', 'SERVER_SHUTDOWN', 'CONNECTION_FAILED');

-- CreateEnum
CREATE TYPE "report_reason" AS ENUM ('NUDITY', 'SEXUAL_CONTENT', 'HARASSMENT', 'VIOLENCE', 'SUSPECTED_MINOR', 'SPAM', 'OTHER');

-- CreateEnum
CREATE TYPE "report_status" AS ENUM ('OPEN', 'UNDER_REVIEW', 'ACTION_TAKEN', 'DISMISSED');

-- CreateTable
CREATE TABLE "chat_sessions" (
    "id" TEXT NOT NULL,
    "mode" "chat_mode" NOT NULL,
    "participantAId" TEXT NOT NULL,
    "participantBId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "endReason" "session_end_reason",

    CONSTRAINT "chat_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocks" (
    "id" TEXT NOT NULL,
    "blockerParticipantId" TEXT NOT NULL,
    "blockedParticipantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "chatSessionId" TEXT NOT NULL,
    "reporterParticipantId" TEXT NOT NULL,
    "reportedParticipantId" TEXT NOT NULL,
    "reason" "report_reason" NOT NULL,
    "details" TEXT,
    "status" "report_status" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "chat_sessions_participantAId_startedAt_idx" ON "chat_sessions"("participantAId", "startedAt");

-- CreateIndex
CREATE INDEX "chat_sessions_participantBId_startedAt_idx" ON "chat_sessions"("participantBId", "startedAt");

-- CreateIndex
CREATE INDEX "blocks_blockedParticipantId_idx" ON "blocks"("blockedParticipantId");

-- CreateIndex
CREATE UNIQUE INDEX "blocks_blockerParticipantId_blockedParticipantId_key" ON "blocks"("blockerParticipantId", "blockedParticipantId");

-- CreateIndex
CREATE INDEX "reports_reportedParticipantId_createdAt_idx" ON "reports"("reportedParticipantId", "createdAt");

-- AddForeignKey
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_participantAId_fkey" FOREIGN KEY ("participantAId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_participantBId_fkey" FOREIGN KEY ("participantBId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_blockerParticipantId_fkey" FOREIGN KEY ("blockerParticipantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_blockedParticipantId_fkey" FOREIGN KEY ("blockedParticipantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_chatSessionId_fkey" FOREIGN KEY ("chatSessionId") REFERENCES "chat_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporterParticipantId_fkey" FOREIGN KEY ("reporterParticipantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reportedParticipantId_fkey" FOREIGN KEY ("reportedParticipantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
