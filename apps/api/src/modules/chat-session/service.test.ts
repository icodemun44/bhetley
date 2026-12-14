import { afterAll, describe, expect, it } from "vitest";
import { ChatMode, ParticipantKind, SessionEndReason } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";
import { endChatSession, markChatSessionConnected, startChatSession } from "./service.js";

const createdParticipantIds: string[] = [];
const createdSessionIds: string[] = [];

afterAll(async () => {
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newParticipant(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.Guest } });
  createdParticipantIds.push(participant.id);
  return participant.id;
}

describe("startChatSession", () => {
  it("marks a text-mode session connected immediately - there is no connection phase", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const session = await startChatSession({
      mode: ChatMode.Text,
      participantAId: a,
      participantBId: b,
    });
    createdSessionIds.push(session.id);

    expect(session.connectedAt).not.toBeNull();
  });

  it("leaves a video-mode session unconnected until markChatSessionConnected", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const session = await startChatSession({
      mode: ChatMode.Video,
      participantAId: a,
      participantBId: b,
    });
    createdSessionIds.push(session.id);

    expect(session.connectedAt).toBeNull();
  });
});

describe("markChatSessionConnected", () => {
  it("sets connectedAt exactly once, idempotently", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const session = await startChatSession({
      mode: ChatMode.Video,
      participantAId: a,
      participantBId: b,
    });
    createdSessionIds.push(session.id);

    await markChatSessionConnected(session.id);
    const afterFirst = await prisma.chatSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(afterFirst.connectedAt).not.toBeNull();

    await new Promise((resolve) => setTimeout(resolve, 5));
    await markChatSessionConnected(session.id);
    const afterSecond = await prisma.chatSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(afterSecond.connectedAt?.getTime()).toBe(afterFirst.connectedAt?.getTime());
  });
});

describe("endChatSession", () => {
  it("does not overwrite an already-ended session on a duplicate end event", async () => {
    const a = await newParticipant();
    const b = await newParticipant();
    const session = await startChatSession({
      mode: ChatMode.Video,
      participantAId: a,
      participantBId: b,
    });
    createdSessionIds.push(session.id);

    await endChatSession(session.id, SessionEndReason.Skipped);
    const afterFirst = await prisma.chatSession.findUniqueOrThrow({ where: { id: session.id } });

    await endChatSession(session.id, SessionEndReason.PeerDisconnected);
    const afterSecond = await prisma.chatSession.findUniqueOrThrow({ where: { id: session.id } });

    expect(afterSecond.endReason).toBe(SessionEndReason.Skipped);
    expect(afterSecond.endedAt?.getTime()).toBe(afterFirst.endedAt?.getTime());
  });
});
