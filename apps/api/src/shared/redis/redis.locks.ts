import { randomUUID } from "node:crypto";
import { getRedis } from "./redis.client.js";

const RELEASE_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

export async function tryLock(lockKey: string, ttlMs: number): Promise<string | null> {
  const token = randomUUID();
  const acquired = await getRedis().set(lockKey, token, "PX", ttlMs, "NX");
  return acquired === "OK" ? token : null;
}

export async function unlock(lockKey: string, token: string): Promise<void> {
  await getRedis().eval(RELEASE_SCRIPT, 1, lockKey, token);
}

export async function withLock<T>(
  lockKey: string,
  ttlMs: number,
  fn: () => Promise<T>,
): Promise<T | null> {
  const token = await tryLock(lockKey, ttlMs);
  if (!token) return null;
  try {
    return await fn();
  } finally {
    await unlock(lockKey, token);
  }
}
