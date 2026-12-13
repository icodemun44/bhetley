import { afterAll, describe, expect, it } from "vitest";
import { ChatMode, ModerationEventType, ParticipantKind, ReportReason } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";
import { startChatSession, endChatSession } from "../chat-session/service.js";
import { SessionEndReason } from "@nepchat/types";
import { shouldSampleParticipant } from "./flagging-policy.js";

const createdParticipantIds: string[] = [];
const createdSessionIds: string[] = [];

afterAll(async () => {
  await prisma.moderationEvent.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newParticipant(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.Guest } });
  createdParticipantIds.push(participant.id);
  return participant.id;
}

async function completeSession(participantAId: string, participantBId: string): Promise<void> {
  const session = await startChatSession({
    mode: ChatMode.Video,
    participantAId,
    participantBId,
  });
  createdSessionIds.push(session.id);
  await endChatSession(session.id, SessionEndReason.Skipped);
}

describe("shouldSampleParticipant", () => {
  it("always samples a participant with moderation history", async () => {
    const participantId = await newParticipant();
    await prisma.moderationEvent.create({
      data: { participantId, type: ModerationEventType.ReportFiled, detail: ReportReason.Spam },
    });

    const outcomes = await Promise.all(
      Array.from({ length: 10 }, () => shouldSampleParticipant(participantId)),
    );
    expect(outcomes.every((sampled) => sampled)).toBe(true);
  });

  it("never samples a clean, established participant when the baseline rate is 0", async () => {
    const participantId = await newParticipant();
    const other = await newParticipant();
    for (let i = 0; i < 4; i += 1) {
      await completeSession(participantId, other);
    }

    const sampled = await shouldSampleParticipant(participantId, {
      newParticipantSessionThreshold: 3,
      newParticipantSampleRate: 0,
      reportedSampleRate: 1,
      baselineSampleRate: 0,
    });
    expect(sampled).toBe(false);
  });

  it("always samples a brand-new participant when the new-participant rate is 1", async () => {
    const participantId = await newParticipant();

    const sampled = await shouldSampleParticipant(participantId, {
      newParticipantSessionThreshold: 3,
      newParticipantSampleRate: 1,
      reportedSampleRate: 1,
      baselineSampleRate: 0,
    });
    expect(sampled).toBe(true);
  });
});
