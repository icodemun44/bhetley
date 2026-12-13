-- CreateEnum
CREATE TYPE "message_kind" AS ENUM ('SESSION', 'DIRECT');

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "kind" "message_kind" NOT NULL,
    "chatSessionId" TEXT,
    "senderParticipantId" TEXT NOT NULL,
    "recipientParticipantId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follows" (
    "id" TEXT NOT NULL,
    "followerUserId" TEXT NOT NULL,
    "followingUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "messages_chatSessionId_createdAt_idx" ON "messages"("chatSessionId", "createdAt");

-- CreateIndex
CREATE INDEX "messages_senderParticipantId_recipientParticipantId_created_idx" ON "messages"("senderParticipantId", "recipientParticipantId", "createdAt");

-- CreateIndex
CREATE INDEX "messages_recipientParticipantId_senderParticipantId_created_idx" ON "messages"("recipientParticipantId", "senderParticipantId", "createdAt");

-- CreateIndex
CREATE INDEX "follows_followingUserId_idx" ON "follows"("followingUserId");

-- CreateIndex
CREATE UNIQUE INDEX "follows_followerUserId_followingUserId_key" ON "follows"("followerUserId", "followingUserId");

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_chatSessionId_fkey" FOREIGN KEY ("chatSessionId") REFERENCES "chat_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderParticipantId_fkey" FOREIGN KEY ("senderParticipantId") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_recipientParticipantId_fkey" FOREIGN KEY ("recipientParticipantId") REFERENCES "participants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follows" ADD CONSTRAINT "follows_followerUserId_fkey" FOREIGN KEY ("followerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follows" ADD CONSTRAINT "follows_followingUserId_fkey" FOREIGN KEY ("followingUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
