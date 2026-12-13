import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { hasModerationHistory } from "./moderation-event.service.js";

async function countCompletedSessions(participantId: string): Promise<number> {
  return prisma.chatSession.count({
    where: {
      endedAt: { not: null },
      OR: [{ participantAId: participantId }, { participantBId: participantId }],
    },
  });
}

export interface FlaggingPolicyRates {
  newParticipantSessionThreshold: number;
  newParticipantSampleRate: number;
  reportedSampleRate: number;
  baselineSampleRate: number;
}

const defaultRates: FlaggingPolicyRates = {
  newParticipantSessionThreshold: env.MODERATION_NEW_PARTICIPANT_SESSION_THRESHOLD,
  newParticipantSampleRate: env.MODERATION_NEW_PARTICIPANT_SAMPLE_RATE,
  reportedSampleRate: env.MODERATION_REPORTED_SAMPLE_RATE,
  baselineSampleRate: env.MODERATION_BASELINE_SAMPLE_RATE,
};

export async function shouldSampleParticipant(
  participantId: string,
  rates: FlaggingPolicyRates = defaultRates,
): Promise<boolean> {
  if (await hasModerationHistory(participantId)) {
    return Math.random() < rates.reportedSampleRate;
  }

  const completedSessions = await countCompletedSessions(participantId);
  if (completedSessions < rates.newParticipantSessionThreshold) {
    return Math.random() < rates.newParticipantSampleRate;
  }

  return Math.random() < rates.baselineSampleRate;
}
