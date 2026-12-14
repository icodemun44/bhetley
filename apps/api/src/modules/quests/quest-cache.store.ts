import { isRedisRealtime } from "../../shared/config/env.js";
import { getRedis } from "../../shared/redis/redis.client.js";
import { redisKeys } from "../../shared/redis/redis.keys.js";
import { QUEST_CACHE_TTL_SECONDS } from "./constants.js";

export interface QuestCacheStore {
  getDailyAssignmentIds(userId: string, dateKey: string): Promise<string[] | null>;
  setDailyAssignmentIds(userId: string, dateKey: string, templateIds: string[]): Promise<void>;
  invalidate(userId: string, dateKey: string): Promise<void>;
  reset(): Promise<void>;
}

function cacheKey(userId: string, dateKey: string): string {
  return `${userId}:${dateKey}`;
}

export class MemoryQuestCacheStore implements QuestCacheStore {
  private readonly cache = new Map<string, { templateIds: string[]; expiresAt: number }>();

  getDailyAssignmentIds(userId: string, dateKey: string): Promise<string[] | null> {
    const key = cacheKey(userId, dateKey);
    const entry = this.cache.get(key);
    if (!entry) return Promise.resolve(null);
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(key);
      return Promise.resolve(null);
    }
    return Promise.resolve(entry.templateIds);
  }

  setDailyAssignmentIds(userId: string, dateKey: string, templateIds: string[]): Promise<void> {
    this.cache.set(cacheKey(userId, dateKey), {
      templateIds,
      expiresAt: Date.now() + QUEST_CACHE_TTL_SECONDS * 1000,
    });
    return Promise.resolve();
  }

  invalidate(userId: string, dateKey: string): Promise<void> {
    this.cache.delete(cacheKey(userId, dateKey));
    return Promise.resolve();
  }

  reset(): Promise<void> {
    this.cache.clear();
    return Promise.resolve();
  }
}

export class RedisQuestCacheStore implements QuestCacheStore {
  async getDailyAssignmentIds(userId: string, dateKey: string): Promise<string[] | null> {
    const raw = await getRedis().get(redisKeys.questDailyAssignments(userId, dateKey));
    if (!raw) return null;
    return JSON.parse(raw) as string[];
  }

  async setDailyAssignmentIds(
    userId: string,
    dateKey: string,
    templateIds: string[],
  ): Promise<void> {
    await getRedis().set(
      redisKeys.questDailyAssignments(userId, dateKey),
      JSON.stringify(templateIds),
      "EX",
      QUEST_CACHE_TTL_SECONDS,
    );
  }

  async invalidate(userId: string, dateKey: string): Promise<void> {
    await getRedis().del(redisKeys.questDailyAssignments(userId, dateKey));
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

export const questCacheStore: QuestCacheStore = isRedisRealtime
  ? new RedisQuestCacheStore()
  : new MemoryQuestCacheStore();
