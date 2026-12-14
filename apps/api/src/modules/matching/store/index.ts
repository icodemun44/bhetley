import { isRedisRealtime } from "../../../shared/config/env.js";
import {
  MemoryActiveMatchStore,
  MemoryMatchmakingStore,
  MemoryRecentlyMatchedStore,
} from "./memory.js";
import {
  RedisActiveMatchStore,
  RedisMatchmakingStore,
  RedisRecentlyMatchedStore,
} from "./redis.js";
import type { ActiveMatchStore, MatchmakingStore, RecentlyMatchedStore } from "./types.js";

export const matchmakingStore: MatchmakingStore = isRedisRealtime
  ? new RedisMatchmakingStore()
  : new MemoryMatchmakingStore();

export const activeMatchStore: ActiveMatchStore = isRedisRealtime
  ? new RedisActiveMatchStore()
  : new MemoryActiveMatchStore();

export const recentlyMatchedStore: RecentlyMatchedStore = isRedisRealtime
  ? new RedisRecentlyMatchedStore()
  : new MemoryRecentlyMatchedStore();
