import { env } from "../config/env.js";
import { getRedis } from "./redis.client.js";

export const redisTestsEnabled = Boolean(process.env.REDIS_URL);

export async function flushTestRedis(): Promise<void> {
  if (!redisTestsEnabled) return;
  const redis = getRedis();
  const keys = await redis.keys(`${env.REDIS_KEY_PREFIX}*`);
  if (keys.length > 0) await redis.del(...keys);
}
