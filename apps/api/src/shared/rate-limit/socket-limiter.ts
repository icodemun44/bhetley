import { isRedisRealtime } from "../config/env.js";
import { RedisFixedWindowLimiter } from "../redis/redis.rate-limit.js";
import { FixedWindowLimiter, type RateLimitResult } from "./fixed-window-limiter.js";

export interface SocketRateLimiter {
  consume(subject: string): Promise<RateLimitResult>;
}

class MemorySocketLimiter implements SocketRateLimiter {
  private readonly inner: FixedWindowLimiter;

  constructor(limit: number, windowMs: number) {
    this.inner = new FixedWindowLimiter(limit, windowMs);
  }

  consume(subject: string): Promise<RateLimitResult> {
    return Promise.resolve(this.inner.consume(subject));
  }
}

export function createSocketLimiter(
  name: string,
  limit: number,
  windowMs: number,
): SocketRateLimiter {
  return isRedisRealtime
    ? new RedisFixedWindowLimiter(name, limit, windowMs)
    : new MemorySocketLimiter(limit, windowMs);
}
