import { ChatMode, ServerSocketEvent } from "@nepchat/types";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { env } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";
import { shouldSampleParticipant } from "../moderation/flagging-policy.js";
import { expectSample } from "../moderation/sampling-tracker.js";
import { isBlockedPair } from "../safety/block.service.js";
import { isRegisteredParticipant, startChatSession } from "../chat-session/service.js";
import {
  ALL_CHAT_MODES,
  dequeueBySocketId,
  enqueueFront,
  queueSnapshot,
  type QueueEntry,
} from "./queue.js";
import { isAcceptablePair, isPreferenceMatch } from "./compatibility.js";
import { isRecentlyMatched, recordMatch } from "./recently-matched.js";
import { registerPair } from "./registry.js";

let pairingTimer: ReturnType<typeof setInterval> | null = null;
let pairingInFlight = false;

async function findValidPair(
  queue: QueueEntry[],
  isAccepted: (first: QueueEntry, second: QueueEntry) => boolean,
): Promise<[QueueEntry, QueueEntry] | null> {
  for (let i = 0; i < queue.length; i += 1) {
    const first = queue[i];
    if (!first) continue;
    for (let j = i + 1; j < queue.length; j += 1) {
      const second = queue[j];
      if (!second) continue;
      if (first.participantId === second.participantId) continue;
      if (!isAccepted(first, second)) continue;
      if (isRecentlyMatched(first.participantId, second.participantId)) continue;
      if (await isBlockedPair(first.participantId, second.participantId)) continue;
      return [first, second];
    }
  }
  return null;
}

async function findCandidatePair(mode: ChatMode): Promise<[QueueEntry, QueueEntry] | null> {
  const queue = queueSnapshot(mode);

  const preferenceMatch = await findValidPair(queue, isPreferenceMatch);
  if (preferenceMatch) return preferenceMatch;

  const now = Date.now();
  return findValidPair(queue, (first, second) => isAcceptablePair(first, second, now));
}

async function pairOnce(io: AppSocketServer, mode: ChatMode): Promise<boolean> {
  const candidate = await findCandidatePair(mode);
  if (!candidate) return false;
  const [first, second] = candidate;

  const removedFirst = dequeueBySocketId(mode, first.socketId);
  const removedSecond = dequeueBySocketId(mode, second.socketId);
  if (!removedFirst || !removedSecond) {
    if (removedFirst) enqueueFront(removedFirst);
    if (removedSecond) enqueueFront(removedSecond);
    return false;
  }

  const socketA = io.sockets.sockets.get(first.socketId);
  const socketB = io.sockets.sockets.get(second.socketId);
  if (!socketA || !socketB) return false;

  const session = await startChatSession({
    mode,
    participantAId: first.participantId,
    participantBId: second.participantId,
  });

  recordMatch(first.participantId, second.participantId);
  registerPair({
    sessionId: session.id,
    mode,
    socketIdA: first.socketId,
    socketIdB: second.socketId,
    participantIdA: first.participantId,
    participantIdB: second.participantId,
  });

  const isVideo = mode === ChatMode.Video;
  const [sampleFirst, sampleSecond] = isVideo
    ? await Promise.all([
        shouldSampleParticipant(first.participantId),
        shouldSampleParticipant(second.participantId),
      ])
    : [false, false];

  if (sampleFirst) {
    expectSample(
      session.id,
      second.socketId,
      first.participantId,
      Date.now() + env.MODERATION_SAMPLE_EXPECTED_WITHIN_MS,
    );
  }
  if (sampleSecond) {
    expectSample(
      session.id,
      first.socketId,
      second.participantId,
      Date.now() + env.MODERATION_SAMPLE_EXPECTED_WITHIN_MS,
    );
  }

  const [firstIsRegistered, secondIsRegistered] = await Promise.all([
    isRegisteredParticipant(first.participantId),
    isRegisteredParticipant(second.participantId),
  ]);

  socketA.emit(ServerSocketEvent.Matched, {
    sessionId: session.id,
    mode,
    isInitiator: true,
    shouldSampleRemote: sampleSecond,
    partnerIsRegistered: secondIsRegistered,
  });
  socketB.emit(ServerSocketEvent.Matched, {
    sessionId: session.id,
    mode,
    isInitiator: false,
    shouldSampleRemote: sampleFirst,
    partnerIsRegistered: firstIsRegistered,
  });

  logger.info({ sessionId: session.id, mode }, "chat session matched");
  return true;
}

async function runPairingTick(io: AppSocketServer): Promise<void> {
  if (pairingInFlight) return;
  pairingInFlight = true;
  try {
    for (const mode of ALL_CHAT_MODES) {
      let matched = true;
      while (matched) {
        matched = await pairOnce(io, mode);
      }
    }
  } catch (error) {
    logger.error({ err: error }, "pairing tick failed");
  } finally {
    pairingInFlight = false;
  }
}

export function startPairingLoop(io: AppSocketServer): void {
  if (pairingTimer) return;
  pairingTimer = setInterval(() => {
    void runPairingTick(io);
  }, env.MATCHING_PAIRING_INTERVAL_MS);
}

export function stopPairingLoop(): void {
  if (pairingTimer) {
    clearInterval(pairingTimer);
    pairingTimer = null;
  }
}

export function triggerPairingTick(io: AppSocketServer): Promise<void> {
  return runPairingTick(io);
}
