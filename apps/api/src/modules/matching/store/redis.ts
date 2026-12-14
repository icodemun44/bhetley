import type { ChatMode } from "@nepchat/types";
import { env } from "../../../shared/config/env.js";
import { getRedis } from "../../../shared/redis/redis.client.js";
import { redisKeys } from "../../../shared/redis/redis.keys.js";
import { logger } from "../../../shared/logger.js";
import {
  ALL_CHAT_MODES,
  type ActiveMatchStore,
  type ActivePair,
  type MatchmakingStore,
  type QueueEntry,
  type RecentlyMatchedStore,
} from "./types.js";

const CLAIM_PAIR_SCRIPT = `
if redis.call('sismember', KEYS[2], ARGV[1]) == 0 then return 0 end
if redis.call('sismember', KEYS[2], ARGV[2]) == 0 then return 0 end
redis.call('lrem', KEYS[1], 0, ARGV[1])
redis.call('lrem', KEYS[1], 0, ARGV[2])
redis.call('srem', KEYS[2], ARGV[1], ARGV[2])
redis.call('del', KEYS[3], KEYS[4])
return 1
`;

function parseEntry(raw: string | null): QueueEntry | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as QueueEntry;
  } catch {
    return null;
  }
}

export class RedisMatchmakingStore implements MatchmakingStore {
  private get ttl(): number {
    return env.QUEUE_ENTRY_TTL_SECONDS;
  }

  async enqueue(entry: QueueEntry): Promise<void> {
    await this.insert(entry, "back");
  }

  async enqueueFront(entry: QueueEntry): Promise<void> {
    await this.insert(entry, "front");
  }

  private async insert(entry: QueueEntry, side: "front" | "back"): Promise<void> {
    const added = await getRedis().sadd(redisKeys.matchQueueSet(entry.mode), entry.socketId);
    if (added === 0) return;
    const listKey = redisKeys.matchQueue(entry.mode);
    const pipeline = getRedis().multi();
    if (side === "front") pipeline.lpush(listKey, entry.socketId);
    else pipeline.rpush(listKey, entry.socketId);
    pipeline.set(redisKeys.matchQueueEntry(entry.socketId), JSON.stringify(entry), "EX", this.ttl);
    await pipeline.exec();
  }

  async dequeueBySocketId(mode: ChatMode, socketId: string): Promise<QueueEntry | null> {
    const raw = await getRedis().get(redisKeys.matchQueueEntry(socketId));
    await getRedis()
      .multi()
      .lrem(redisKeys.matchQueue(mode), 0, socketId)
      .srem(redisKeys.matchQueueSet(mode), socketId)
      .del(redisKeys.matchQueueEntry(socketId))
      .exec();
    return parseEntry(raw);
  }

  async removeFromAllQueues(socketId: string): Promise<void> {
    for (const mode of ALL_CHAT_MODES) await this.dequeueBySocketId(mode, socketId);
  }

  async findQueueEntry(socketId: string): Promise<QueueEntry | null> {
    return parseEntry(await getRedis().get(redisKeys.matchQueueEntry(socketId)));
  }

  async positionInQueue(mode: ChatMode, socketId: string): Promise<number | null> {
    const index = await getRedis().lpos(redisKeys.matchQueue(mode), socketId);
    return index === null ? null : index + 1;
  }

  async queueSnapshot(mode: ChatMode): Promise<QueueEntry[]> {
    const socketIds: string[] = await getRedis().lrange(redisKeys.matchQueue(mode), 0, -1);
    if (socketIds.length === 0) return [];
    const raws = await getRedis().mget(
      socketIds.map((socketId) => redisKeys.matchQueueEntry(socketId)),
    );

    const entries: QueueEntry[] = [];
    const stale: string[] = [];
    const live: string[] = [];
    socketIds.forEach((socketId, index) => {
      const entry = parseEntry(raws[index] ?? null);
      if (entry) {
        entries.push(entry);
        live.push(socketId);
      } else {
        stale.push(socketId);
      }
    });

    if (stale.length > 0) {
      const pipeline = getRedis().multi();
      for (const socketId of stale) {
        pipeline.lrem(redisKeys.matchQueue(mode), 0, socketId);
        pipeline.srem(redisKeys.matchQueueSet(mode), socketId);
      }
      await pipeline.exec();
    }

    if (live.length > 0) {
      const pipeline = getRedis().multi();
      for (const socketId of live) {
        pipeline.expire(redisKeys.matchQueueEntry(socketId), this.ttl);
      }
      await pipeline.exec();
    }

    return entries;
  }

  async clearMode(mode: ChatMode): Promise<QueueEntry[]> {
    const entries = await this.queueSnapshot(mode);
    const pipeline = getRedis().multi();
    pipeline.del(redisKeys.matchQueue(mode));
    pipeline.del(redisKeys.matchQueueSet(mode));
    for (const entry of entries) pipeline.del(redisKeys.matchQueueEntry(entry.socketId));
    await pipeline.exec();
    return entries;
  }

  async claimPair(mode: ChatMode, socketIdA: string, socketIdB: string): Promise<boolean> {
    const result = (await getRedis().eval(
      CLAIM_PAIR_SCRIPT,
      4,
      redisKeys.matchQueue(mode),
      redisKeys.matchQueueSet(mode),
      redisKeys.matchQueueEntry(socketIdA),
      redisKeys.matchQueueEntry(socketIdB),
      socketIdA,
      socketIdB,
    )) as number;
    return result === 1;
  }

  async reset(): Promise<void> {
    for (const mode of ALL_CHAT_MODES) await this.clearMode(mode);
  }
}

function hashToPair(hash: Record<string, string>): ActivePair | null {
  const { sessionId, mode, socketIdA, socketIdB, participantIdA, participantIdB } = hash;
  if (!sessionId || !mode || !socketIdA || !socketIdB || !participantIdA || !participantIdB) {
    return null;
  }
  return {
    sessionId,
    mode: mode as ChatMode,
    socketIdA,
    socketIdB,
    participantIdA,
    participantIdB,
  };
}

export class RedisActiveMatchStore implements ActiveMatchStore {
  private readonly localSessionIds = new Set<string>();

  private get ttl(): number {
    return env.MATCH_STATE_TTL_SECONDS;
  }

  async registerPair(pair: ActivePair): Promise<void> {
    await getRedis()
      .multi()
      .hset(redisKeys.match(pair.sessionId), {
        sessionId: pair.sessionId,
        mode: pair.mode,
        socketIdA: pair.socketIdA,
        socketIdB: pair.socketIdB,
        participantIdA: pair.participantIdA,
        participantIdB: pair.participantIdB,
      })
      .expire(redisKeys.match(pair.sessionId), this.ttl)
      .set(redisKeys.matchBySocket(pair.socketIdA), pair.sessionId, "EX", this.ttl)
      .set(redisKeys.matchBySocket(pair.socketIdB), pair.sessionId, "EX", this.ttl)
      .set(redisKeys.matchByParticipant(pair.participantIdA), pair.sessionId, "EX", this.ttl)
      .set(redisKeys.matchByParticipant(pair.participantIdB), pair.sessionId, "EX", this.ttl)
      .exec();
    this.localSessionIds.add(pair.sessionId);
  }

  private async pairBySessionId(sessionId: string): Promise<ActivePair | null> {
    const hash = await getRedis().hgetall(redisKeys.match(sessionId));
    if (Object.keys(hash).length === 0) return null;
    return hashToPair(hash);
  }

  async getActivePair(socketId: string): Promise<ActivePair | null> {
    const sessionId = await getRedis().get(redisKeys.matchBySocket(socketId));
    if (!sessionId) return null;
    return this.pairBySessionId(sessionId);
  }

  async getActivePairByParticipant(participantId: string): Promise<ActivePair | null> {
    const sessionId = await getRedis().get(redisKeys.matchByParticipant(participantId));
    if (!sessionId) return null;
    return this.pairBySessionId(sessionId);
  }

  async clearPair(socketId: string): Promise<ActivePair | null> {
    const pair = await this.getActivePair(socketId);
    if (!pair) return null;
    await getRedis()
      .multi()
      .del(redisKeys.match(pair.sessionId))
      .del(redisKeys.matchBySocket(pair.socketIdA))
      .del(redisKeys.matchBySocket(pair.socketIdB))
      .del(redisKeys.matchByParticipant(pair.participantIdA))
      .del(redisKeys.matchByParticipant(pair.participantIdB))
      .exec();
    this.localSessionIds.delete(pair.sessionId);
    return pair;
  }

  async localActivePairs(): Promise<ActivePair[]> {
    const pairs: ActivePair[] = [];
    for (const sessionId of this.localSessionIds) {
      const pair = await this.pairBySessionId(sessionId);
      if (pair) pairs.push(pair);
    }
    return pairs;
  }

  async reset(): Promise<void> {
    for (const sessionId of this.localSessionIds) {
      const pair = await this.pairBySessionId(sessionId);
      if (pair) await this.clearPair(pair.socketIdA);
    }
    this.localSessionIds.clear();
  }
}

export class RedisRecentlyMatchedStore implements RecentlyMatchedStore {
  private async record(participantId: string, partnerId: string, now: number): Promise<void> {
    await getRedis()
      .multi()
      .zadd(redisKeys.recentlyMatched(participantId), now, partnerId)
      .zremrangebyrank(
        redisKeys.recentlyMatched(participantId),
        0,
        -(env.RECENTLY_MATCHED_EXCLUSION_COUNT + 1),
      )
      .pexpire(redisKeys.recentlyMatched(participantId), env.RECENTLY_MATCHED_EXCLUSION_WINDOW_MS)
      .exec();
  }

  async recordMatch(participantAId: string, participantBId: string): Promise<void> {
    const now = Date.now();
    await this.record(participantAId, participantBId, now);
    await this.record(participantBId, participantAId, now);
  }

  async isRecentlyMatched(participantAId: string, participantBId: string): Promise<boolean> {
    const score = await getRedis().zscore(
      redisKeys.recentlyMatched(participantAId),
      participantBId,
    );
    if (score === null) return false;
    return Number(score) >= Date.now() - env.RECENTLY_MATCHED_EXCLUSION_WINDOW_MS;
  }

  async reset(): Promise<void> {
    logger.debug("RedisRecentlyMatchedStore.reset is a no-op outside tests");
  }
}
