import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";

const SINGLETON_WHERE = { singleton: true as const };

interface CachedFreeDailySeconds {
  freeDailySeconds: number;
  expiresAt: number;
}

let cache: CachedFreeDailySeconds | null = null;

function toCache(freeDailySeconds: number): CachedFreeDailySeconds {
  return { freeDailySeconds, expiresAt: Date.now() + env.PLATFORM_CONFIG_CACHE_TTL_MS };
}

export async function getFreeDailySeconds(): Promise<number> {
  if (cache && Date.now() < cache.expiresAt) return cache.freeDailySeconds;

  const config = await prisma.platformConfig.upsert({
    where: SINGLETON_WHERE,
    create: { freeDailySeconds: env.FREE_DAILY_SECONDS },
    update: {},
  });

  cache = toCache(config.freeDailySeconds);
  return cache.freeDailySeconds;
}

export async function updateFreeDailySeconds(freeDailySeconds: number): Promise<number> {
  const config = await prisma.platformConfig.upsert({
    where: SINGLETON_WHERE,
    create: { freeDailySeconds },
    update: { freeDailySeconds },
  });

  cache = toCache(config.freeDailySeconds);
  return config.freeDailySeconds;
}

export function invalidatePlatformConfigCache(): void {
  cache = null;
}
