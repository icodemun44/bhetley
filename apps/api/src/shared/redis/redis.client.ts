import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../logger.js";

const RECONNECT_BASE_DELAY_MS = 200;
const RECONNECT_MAX_DELAY_MS = 5000;

function buildClient(url: string): Redis {
  return new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    retryStrategy: (attempt: number) =>
      Math.min(attempt * RECONNECT_BASE_DELAY_MS, RECONNECT_MAX_DELAY_MS),
  });
}

let client: Redis | null = null;

function attachLifecycleLogs(instance: Redis): void {
  instance.on("connect", () => logger.info("redis:connected"));
  instance.on("ready", () => logger.info("redis:ready"));
  instance.on("reconnecting", (delayMs: number) => logger.warn({ delayMs }, "redis:reconnecting"));
  instance.on("end", () => logger.warn("redis:end"));
  instance.on("error", (err: unknown) => logger.error({ err }, "redis:error"));
}

export function getRedis(): Redis {
  if (client) return client;
  if (!env.REDIS_URL) {
    throw new Error("getRedis() called without REDIS_URL configured");
  }
  client = buildClient(env.REDIS_URL);
  attachLifecycleLogs(client);
  return client;
}

export async function connectRedis(): Promise<void> {
  const instance = getRedis();
  if (instance.status === "ready" || instance.status === "connecting") return;
  await instance.connect();
}

export async function closeRedis(): Promise<void> {
  if (!client) return;
  try {
    await client.quit();
  } catch (err) {
    logger.warn({ err }, "redis:error closing client");
    client.disconnect();
  }
  client = null;
}

export function isRedisReady(): boolean {
  return client?.status === "ready";
}

export function pubSubPair(): [Redis, Redis] {
  const base = getRedis();
  return [base.duplicate(), base.duplicate()];
}
