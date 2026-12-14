import { isRedisRealtime } from "../config/env.js";
import { getRedis, isRedisReady } from "./redis.client.js";

export type RedisHealth = "up" | "down" | "disabled";

export async function redisHealth(): Promise<RedisHealth> {
  if (!isRedisRealtime) return "disabled";
  if (!isRedisReady()) return "down";
  try {
    await getRedis().ping();
    return "up";
  } catch {
    return "down";
  }
}
