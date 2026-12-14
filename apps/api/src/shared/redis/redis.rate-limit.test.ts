import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeRedis } from "./redis.client.js";
import { RedisFixedWindowLimiter } from "./redis.rate-limit.js";
import { flushTestRedis, redisTestsEnabled } from "./redis.test-helpers.js";

describe.skipIf(!redisTestsEnabled)("RedisFixedWindowLimiter", () => {
  beforeEach(flushTestRedis);
  afterAll(closeRedis);

  it("allows up to the limit within a window, then denies", async () => {
    const limiter = new RedisFixedWindowLimiter("test-a", 3, 60_000);

    expect((await limiter.consume("subject")).allowed).toBe(true);
    expect((await limiter.consume("subject")).allowed).toBe(true);
    expect((await limiter.consume("subject")).allowed).toBe(true);

    const denied = await limiter.consume("subject");
    expect(denied.allowed).toBe(false);
    expect(denied.remaining).toBe(0);
    expect(denied.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tracks subjects independently", async () => {
    const limiter = new RedisFixedWindowLimiter("test-b", 1, 60_000);

    expect((await limiter.consume("one")).allowed).toBe(true);
    expect((await limiter.consume("one")).allowed).toBe(false);
    expect((await limiter.consume("two")).allowed).toBe(true);
  });

  it("resets after the window elapses", async () => {
    const limiter = new RedisFixedWindowLimiter("test-c", 1, 150);

    expect((await limiter.consume("subject")).allowed).toBe(true);
    expect((await limiter.consume("subject")).allowed).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 250));
    expect((await limiter.consume("subject")).allowed).toBe(true);
  });
});
