import { ChatMode, type SessionEndReason } from "@bhetly/types";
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
      connectedAt: input.mode === ChatMode.Text ? new Date() : null,
    },
  });
}

export async function endChatSession(sessionId: string, reason: SessionEndReason): Promise<void> {
  await prisma.chatSession.updateMany({
    where: { id: sessionId, endedAt: null },
    data: { endedAt: new Date(), endReason: reason },
  });
}

export async function markChatSessionConnected(sessionId: string): Promise<void> {
  await prisma.chatSession.updateMany({
    where: { id: sessionId, connectedAt: null },
    data: { connectedAt: new Date() },
  });
}

export async function isRegisteredParticipant(participantId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { participantId }, select: { id: true } });
  return user !== null;
}

export interface SessionParticipantUsers {
  mode: ChatMode;
  connectedAt: Date | null;
  userIdA: string | null;
  userIdB: string | null;
}

export async function getSessionParticipantUsers(
  sessionId: string,
): Promise<SessionParticipantUsers | null> {
  const session = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    select: {
      mode: true,
      connectedAt: true,
      participantA: { select: { user: { select: { id: true } } } },
      participantB: { select: { user: { select: { id: true } } } },
    },
  });
  if (!session) return null;

  return {
    mode: session.mode,
    connectedAt: session.connectedAt,
    userIdA: session.participantA.user?.id ?? null,
    userIdB: session.participantB.user?.id ?? null,
  };
}

export type OtherParticipantUserResult =
  | { status: "ok"; recipientUserId: string; recipientParticipantId: string }
  | { status: "not-participant" }
  | { status: "guest" };

export async function resolveOtherParticipantUser(
  chatSessionId: string,
  requestingParticipantId: string,
): Promise<OtherParticipantUserResult> {
  const session = await prisma.chatSession.findUnique({
    where: { id: chatSessionId },
    select: {
      participantAId: true,
      participantBId: true,
      participantA: { select: { id: true, user: { select: { id: true } } } },
      participantB: { select: { id: true, user: { select: { id: true } } } },
    },
  });
  if (!session) return { status: "not-participant" };

  const isA = session.participantAId === requestingParticipantId;
  const isB = session.participantBId === requestingParticipantId;
  if (!isA && !isB) return { status: "not-participant" };

  const other = isA ? session.participantB : session.participantA;
  if (!other.user) return { status: "guest" };

  return { status: "ok", recipientUserId: other.user.id, recipientParticipantId: other.id };
}
