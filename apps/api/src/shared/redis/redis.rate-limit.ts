import type { RateLimitResult } from "../rate-limit/fixed-window-limiter.js";
import { getRedis } from "./redis.client.js";
import { redisKeys } from "./redis.keys.js";

const CONSUME_SCRIPT = `
local current = redis.call("incr", KEYS[1])
if current == 1 then
  redis.call("pexpire", KEYS[1], ARGV[1])
end
local ttl = redis.call("pttl", KEYS[1])
return {current, ttl}
`;

export class RedisFixedWindowLimiter {
  constructor(
    private readonly name: string,
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  async consume(subject: string): Promise<RateLimitResult> {
    const [current, ttlMs] = (await getRedis().eval(
      CONSUME_SCRIPT,
      1,
      redisKeys.rateLimit(this.name, subject),
      this.windowMs,
    )) as [number, number];

    if (current <= this.limit) {
      return { allowed: true, remaining: this.limit - current, retryAfterSeconds: 0 };
    }

    const retryAfterSeconds = ttlMs > 0 ? Math.ceil(ttlMs / 1000) : 0;
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
}
