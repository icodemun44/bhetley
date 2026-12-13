interface WindowState {
  count: number;
  windowStartedAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class FixedWindowLimiter {
  private readonly windows = new Map<string, WindowState>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  consume(key: string, now: number = Date.now()): RateLimitResult {
    const existing = this.windows.get(key);

    if (!existing || now - existing.windowStartedAt >= this.windowMs) {
      this.windows.set(key, { count: 1, windowStartedAt: now });
      return { allowed: true, remaining: this.limit - 1, retryAfterSeconds: 0 };
    }

    if (existing.count >= this.limit) {
      const retryAfterSeconds = Math.ceil((existing.windowStartedAt + this.windowMs - now) / 1000);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    existing.count += 1;
    return { allowed: true, remaining: this.limit - existing.count, retryAfterSeconds: 0 };
  }

  sweep(now: number = Date.now()): void {
    for (const [key, state] of this.windows) {
      if (now - state.windowStartedAt >= this.windowMs) this.windows.delete(key);
    }
  }

  reset(): void {
    this.windows.clear();
  }
}
