import { describe, expect, it } from "vitest";
import { FixedWindowLimiter } from "./fixed-window-limiter.js";

const ONE_MINUTE_MS = 60_000;

describe("FixedWindowLimiter", () => {
  it("allows up to the limit within a window", () => {
    const limiter = new FixedWindowLimiter(3, ONE_MINUTE_MS);
    const now = 0;

    expect(limiter.consume("phone:1", now).allowed).toBe(true);
    expect(limiter.consume("phone:1", now + 1).allowed).toBe(true);
    expect(limiter.consume("phone:1", now + 2).allowed).toBe(true);
  });

  it("blocks once the limit is exceeded within the window", () => {
    const limiter = new FixedWindowLimiter(2, ONE_MINUTE_MS);
    const now = 0;

    limiter.consume("phone:1", now);
    limiter.consume("phone:1", now + 1);
    const blocked = limiter.consume("phone:1", now + 2);

    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets after the window elapses", () => {
    const limiter = new FixedWindowLimiter(1, ONE_MINUTE_MS);

    expect(limiter.consume("phone:1", 0).allowed).toBe(true);
    expect(limiter.consume("phone:1", 1).allowed).toBe(false);
    expect(limiter.consume("phone:1", ONE_MINUTE_MS + 1).allowed).toBe(true);
  });

  it("tracks each key independently", () => {
    const limiter = new FixedWindowLimiter(1, ONE_MINUTE_MS);

    expect(limiter.consume("phone:1", 0).allowed).toBe(true);
    expect(limiter.consume("phone:2", 0).allowed).toBe(true);
  });

  it("sweep evicts only expired windows", () => {
    const limiter = new FixedWindowLimiter(1, ONE_MINUTE_MS);
    limiter.consume("stale", 0);
    limiter.consume("fresh", ONE_MINUTE_MS);

    limiter.sweep(ONE_MINUTE_MS + 1);

    expect(limiter.consume("stale", ONE_MINUTE_MS + 1).allowed).toBe(true);
    expect(limiter.consume("fresh", ONE_MINUTE_MS + 1).allowed).toBe(false);
  });
});
