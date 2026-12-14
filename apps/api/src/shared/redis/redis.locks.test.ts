import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeRedis } from "./redis.client.js";
import { tryLock, unlock, withLock } from "./redis.locks.js";
import { flushTestRedis, redisTestsEnabled } from "./redis.test-helpers.js";

const LOCK_KEY = "nepchat-test:lock:example";

describe.skipIf(!redisTestsEnabled)("redis distributed lock", () => {
  beforeEach(flushTestRedis);
  afterAll(closeRedis);

  it("grants the lock to one caller and denies concurrent callers", async () => {
    const first = await tryLock(LOCK_KEY, 5000);
    const second = await tryLock(LOCK_KEY, 5000);

    expect(first).not.toBeNull();
    expect(second).toBeNull();

    if (first) await unlock(LOCK_KEY, first);
    const third = await tryLock(LOCK_KEY, 5000);
    expect(third).not.toBeNull();
  });

  it("does not release a lock held by a different token", async () => {
    const token = await tryLock(LOCK_KEY, 5000);
    await unlock(LOCK_KEY, "someone-elses-token");

    const stillHeld = await tryLock(LOCK_KEY, 5000);
    expect(stillHeld).toBeNull();
    if (token) await unlock(LOCK_KEY, token);
  });

  it("auto-expires the lock after its TTL", async () => {
    await tryLock(LOCK_KEY, 150);
    await new Promise((resolve) => setTimeout(resolve, 250));

    const reacquired = await tryLock(LOCK_KEY, 5000);
    expect(reacquired).not.toBeNull();
  });

  it("runs the critical section once and releases when withLock returns", async () => {
    let runs = 0;
    const [a, b] = await Promise.all([
      withLock(LOCK_KEY, 5000, async () => {
        runs += 1;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return "done";
      }),
      withLock(LOCK_KEY, 5000, () => Promise.resolve("done")),
    ]);

    expect(runs).toBe(1);
    expect([a, b].filter((result) => result === "done")).toHaveLength(1);
    expect([a, b].filter((result) => result === null)).toHaveLength(1);
  });
});
