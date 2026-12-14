import { env, isRedisRealtime } from "../../shared/config/env.js";
import { getRedis } from "../../shared/redis/redis.client.js";
import { redisKeys } from "../../shared/redis/redis.keys.js";

export interface PresenceStore {
  markOnline(participantId: string, socketId: string): Promise<void>;
  heartbeat(participantId: string, socketId: string): Promise<void>;
  isOnline(participantId: string): Promise<boolean>;
  markOffline(participantId: string, socketId: string): Promise<void>;
  reset(): Promise<void>;
}

const MEMORY_SWEEP_INTERVAL_MS = 15_000;

export class MemoryPresenceStore implements PresenceStore {
  private readonly online = new Map<string, { socketId: string; expiresAt: number }>();

  constructor(private readonly ttlSeconds: number = env.PRESENCE_TTL_SECONDS) {
    const timer = setInterval(() => this.sweep(), MEMORY_SWEEP_INTERVAL_MS);
    timer.unref();
  }

  private sweep(): void {
    const now = Date.now();
    for (const [participantId, record] of this.online) {
      if (record.expiresAt <= now) this.online.delete(participantId);
    }
  }

  markOnline(participantId: string, socketId: string): Promise<void> {
    this.online.set(participantId, {
      socketId,
      expiresAt: Date.now() + this.ttlSeconds * 1000,
    });
    return Promise.resolve();
  }

  heartbeat(participantId: string, socketId: string): Promise<void> {
    return this.markOnline(participantId, socketId);
  }

  isOnline(participantId: string): Promise<boolean> {
    const record = this.online.get(participantId);
    if (!record) return Promise.resolve(false);
    if (record.expiresAt <= Date.now()) {
      this.online.delete(participantId);
      return Promise.resolve(false);
    }
    return Promise.resolve(true);
  }

  markOffline(participantId: string, socketId: string): Promise<void> {
    const record = this.online.get(participantId);
    if (record && record.socketId === socketId) this.online.delete(participantId);
    return Promise.resolve();
  }

  reset(): Promise<void> {
    this.online.clear();
    return Promise.resolve();
  }
}

const OFFLINE_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

export class RedisPresenceStore implements PresenceStore {
  constructor(private readonly ttlSeconds: number = env.PRESENCE_TTL_SECONDS) {}

  async markOnline(participantId: string, socketId: string): Promise<void> {
    await getRedis().set(redisKeys.presence(participantId), socketId, "EX", this.ttlSeconds);
  }

  async heartbeat(participantId: string, socketId: string): Promise<void> {
    await this.markOnline(participantId, socketId);
  }

  async isOnline(participantId: string): Promise<boolean> {
    return (await getRedis().exists(redisKeys.presence(participantId))) === 1;
  }

  async markOffline(participantId: string, socketId: string): Promise<void> {
    await getRedis().eval(OFFLINE_SCRIPT, 1, redisKeys.presence(participantId), socketId);
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

export const presenceStore: PresenceStore = isRedisRealtime
  ? new RedisPresenceStore()
  : new MemoryPresenceStore();
