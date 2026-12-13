import type { ChatMode, SessionEndReason } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

export interface StartChatSessionInput {
  mode: ChatMode;
  participantAId: string;
  participantBId: string;
}

export async function startChatSession(input: StartChatSessionInput) {
  return prisma.chatSession.create({
    data: {
      mode: input.mode,
      participantAId: input.participantAId,
      participantBId: input.participantBId,
    },
  });
}

export async function endChatSession(sessionId: string, reason: SessionEndReason): Promise<void> {
  await prisma.chatSession.updateMany({
    where: { id: sessionId, endedAt: null },
    data: { endedAt: new Date(), endReason: reason },
  });
}
