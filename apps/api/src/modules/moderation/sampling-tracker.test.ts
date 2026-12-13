import { afterEach, describe, expect, it } from "vitest";
import { ChatMode, ParticipantKind } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";
import { startChatSession } from "../chat-session/service.js";
import {
  clearExpectationsForSession,
  expectSample,
  markSampleReceived,
  resetSamplingTrackerForTests,
  sweepMissingSamples,
} from "./sampling-tracker.js";

const createdParticipantIds: string[] = [];
const createdSessionIds: string[] = [];

afterEach(async () => {
  resetSamplingTrackerForTests();
  await prisma.moderationEvent.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
  createdParticipantIds.length = 0;
  createdSessionIds.length = 0;
});

async function newParticipant(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.Guest } });
  createdParticipantIds.push(participant.id);
  return participant.id;
}

async function newSession(participantAId: string, participantBId: string): Promise<string> {
  const session = await startChatSession({
    mode: ChatMode.Video,
    participantAId,
    participantBId,
  });
  createdSessionIds.push(session.id);
  return session.id;
}

describe("sampling tracker", () => {
  it("does not flag a sample that arrived before its deadline", async () => {
    const targetId = await newParticipant();
    const otherId = await newParticipant();
    const sessionId = await newSession(targetId, otherId);
    const now = Date.now();
    expectSample(sessionId, "socket-a", targetId, now + 1000);
    markSampleReceived(sessionId, "socket-a");

    await sweepMissingSamples(now + 2000);

    const events = await prisma.moderationEvent.findMany({ where: { participantId: targetId } });
    expect(events).toHaveLength(0);
  });

  it("records SAMPLING_MISSING when the deadline passes with no sample", async () => {
    const targetId = await newParticipant();
    const otherId = await newParticipant();
    const sessionId = await newSession(targetId, otherId);
    const now = Date.now();
    expectSample(sessionId, "socket-b", targetId, now + 1000);

    await sweepMissingSamples(now + 2000);

    const events = await prisma.moderationEvent.findMany({ where: { participantId: targetId } });
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe("SAMPLING_MISSING");
    expect(events[0]?.chatSessionId).toBe(sessionId);
  });

  it("does not flag before the deadline has passed", async () => {
    const targetId = await newParticipant();
    const otherId = await newParticipant();
    const sessionId = await newSession(targetId, otherId);
    const now = Date.now();
    expectSample(sessionId, "socket-c", targetId, now + 5000);

    await sweepMissingSamples(now + 1000);

    const events = await prisma.moderationEvent.findMany({ where: { participantId: targetId } });
    expect(events).toHaveLength(0);
  });

  it("clearExpectationsForSession removes pending expectations without flagging them", async () => {
    const targetId = await newParticipant();
    const otherId = await newParticipant();
    const sessionId = await newSession(targetId, otherId);
    const now = Date.now();
    expectSample(sessionId, "socket-d", targetId, now + 1000);
    clearExpectationsForSession(sessionId);

    await sweepMissingSamples(now + 2000);

    const events = await prisma.moderationEvent.findMany({ where: { participantId: targetId } });
    expect(events).toHaveLength(0);
  });
});
