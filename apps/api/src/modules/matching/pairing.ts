import { ChatMode, ServerSocketEvent } from "@bhetly/types";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { env, isRedisRealtime } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";
import { redisKeys } from "../../shared/redis/redis.keys.js";
import { withLock } from "../../shared/redis/redis.locks.js";
import { shouldSampleParticipant } from "../moderation/flagging-policy.js";
import { expectSample } from "../moderation/sampling-tracker.js";
import { isBlockedPair } from "../safety/block.service.js";
import { isOnline } from "../presence/presence.service.js";
import { isRegisteredParticipant, startChatSession } from "../chat-session/service.js";
import { getRandomActivePrompt } from "../quests/quest-template.service.js";
import { ALL_CHAT_MODES, type QueueEntry } from "./store/types.js";
import { matchmakingStore, recentlyMatchedStore } from "./store/index.js";
import { isAcceptablePair, isPreferenceMatch, isTargetCityBoostMatch } from "./compatibility.js";
import { registerPair } from "./registry.js";

let pairingTimer: ReturnType<typeof setInterval> | null = null;
let pairingInFlight = false;

const MIN_QUEUED_TO_PAIR = 2;

function hasEnoughQueuedToPair(io: AppSocketServer): boolean {
  let queued = 0;
  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.queued && ++queued >= MIN_QUEUED_TO_PAIR) return true;
  }
  return false;
}

async function isEligibleCandidate(io: AppSocketServer, entry: QueueEntry): Promise<boolean> {
  if (io.sockets.sockets.has(entry.socketId)) return true;
  if (!isRedisRealtime) return false;
  return isOnline(entry.participantId);
}

async function findValidPair(
  io: AppSocketServer,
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
      if (await recentlyMatchedStore.isRecentlyMatched(first.participantId, second.participantId)) {
        continue;
      }
      if (await isBlockedPair(first.participantId, second.participantId)) continue;
      if (!(await isEligibleCandidate(io, first))) continue;
      if (!(await isEligibleCandidate(io, second))) continue;
      return [first, second];
    }
  }
  return null;
}

async function findCandidatePair(
  io: AppSocketServer,
  mode: ChatMode,
): Promise<[QueueEntry, QueueEntry] | null> {
  const queue = await matchmakingStore.queueSnapshot(mode);

  const boostMatch = await findValidPair(io, queue, isTargetCityBoostMatch);
  if (boostMatch) return boostMatch;

  const preferenceMatch = await findValidPair(io, queue, isPreferenceMatch);
  if (preferenceMatch) return preferenceMatch;

  const now = Date.now();
  return findValidPair(io, queue, (first, second) => isAcceptablePair(first, second, now));
}

async function pairOnce(io: AppSocketServer, mode: ChatMode): Promise<boolean> {
  const candidate = await findCandidatePair(io, mode);
  if (!candidate) return false;
  const [first, second] = candidate;

  const claimed = await matchmakingStore.claimPair(mode, first.socketId, second.socketId);
  if (!claimed) return false;

  const socketA = io.sockets.sockets.get(first.socketId);
  const socketB = io.sockets.sockets.get(second.socketId);
  if (!socketA || !socketB) {
    if (socketA) await matchmakingStore.enqueueFront(first);
    if (socketB) await matchmakingStore.enqueueFront(second);
    logger.warn(
      { mode, hadSocketA: Boolean(socketA), hadSocketB: Boolean(socketB) },
      "matchmaking:match-failed a claimed socket was gone, requeued the survivor",
    );
    return false;
  }
  socketA.data.queued = false;
  socketB.data.queued = false;

  const session = await startChatSession({
    mode,
    participantAId: first.participantId,
    participantBId: second.participantId,
  });

  await recentlyMatchedStore.recordMatch(first.participantId, second.participantId);
  await registerPair({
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

  const [firstIsRegistered, secondIsRegistered, activePrompt] = await Promise.all([
    isRegisteredParticipant(first.participantId),
    isRegisteredParticipant(second.participantId),
    getRandomActivePrompt(),
  ]);
  const prompt = activePrompt ? { id: activePrompt.id, textKey: activePrompt.textKey } : null;

  socketA.emit(ServerSocketEvent.Matched, {
    sessionId: session.id,
    mode,
    isInitiator: true,
    shouldSampleRemote: sampleSecond,
    partnerIsRegistered: secondIsRegistered,
    prompt,
  });
  socketB.emit(ServerSocketEvent.Matched, {
    sessionId: session.id,
    mode,
    isInitiator: false,
    shouldSampleRemote: sampleFirst,
    partnerIsRegistered: firstIsRegistered,
    prompt,
  });

  logger.info({ sessionId: session.id, mode }, "matchmaking:match-created");
  return true;
}

async function pairAllModes(io: AppSocketServer): Promise<void> {
  try {
    for (const mode of ALL_CHAT_MODES) {
      let matched = true;
      while (matched) {
        matched = await pairOnce(io, mode);
      }
    }
  } catch (error) {
    logger.error({ err: error }, "matchmaking:match-failed pairing tick failed");
  }
}

async function runPairingTick(io: AppSocketServer): Promise<void> {
  if (!hasEnoughQueuedToPair(io)) return;

  if (isRedisRealtime) {
    await withLock(redisKeys.pairingTickLock(), env.MATCHING_TICK_LOCK_TTL_MS, () =>
      pairAllModes(io),
    );
    return;
  }

  if (pairingInFlight) return;
  pairingInFlight = true;
  try {
    await pairAllModes(io);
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
