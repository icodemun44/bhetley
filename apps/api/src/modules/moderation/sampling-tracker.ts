import { ModerationEventType } from "@nepchat/types";
import { logger } from "../../shared/logger.js";
import { writeModerationEvent } from "./moderation-event.service.js";

interface ExpectedSample {
  sessionId: string;
  samplerSocketId: string;
  targetParticipantId: string;
  expectedByMs: number;
  received: boolean;
}

const expectations = new Map<string, ExpectedSample>();

function keyFor(sessionId: string, samplerSocketId: string): string {
  return `${sessionId}:${samplerSocketId}`;
}

export function expectSample(
  sessionId: string,
  samplerSocketId: string,
  targetParticipantId: string,
  expectedByMs: number,
): void {
  expectations.set(keyFor(sessionId, samplerSocketId), {
    sessionId,
    samplerSocketId,
    targetParticipantId,
    expectedByMs,
    received: false,
  });
}

export function markSampleReceived(sessionId: string, samplerSocketId: string): void {
  const entry = expectations.get(keyFor(sessionId, samplerSocketId));
  if (entry) entry.received = true;
}

export function clearExpectationsForSession(sessionId: string): void {
  for (const key of expectations.keys()) {
    if (key.startsWith(`${sessionId}:`)) expectations.delete(key);
  }
}

export async function sweepMissingSamples(now: number = Date.now()): Promise<void> {
  const overdue: ExpectedSample[] = [];

  for (const [key, entry] of expectations) {
    if (entry.received) {
      expectations.delete(key);
      continue;
    }
    if (now >= entry.expectedByMs) {
      overdue.push(entry);
      expectations.delete(key);
    }
  }

  for (const entry of overdue) {
    try {
      await writeModerationEvent({
        participantId: entry.targetParticipantId,
        type: ModerationEventType.SamplingMissing,
        chatSessionId: entry.sessionId,
      });
    } catch (error) {
      logger.error({ err: error, sessionId: entry.sessionId }, "failed to record missing sample");
    }
  }
}

export function resetSamplingTrackerForTests(): void {
  expectations.clear();
}

const SAMPLING_SWEEP_INTERVAL_MS = 5_000;
let sweepTimer: ReturnType<typeof setInterval> | null = null;

export function startSamplingSweepLoop(): void {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => {
    void sweepMissingSamples();
  }, SAMPLING_SWEEP_INTERVAL_MS);
}

export function stopSamplingSweepLoop(): void {
  if (sweepTimer) {
    clearInterval(sweepTimer);
    sweepTimer = null;
  }
}
