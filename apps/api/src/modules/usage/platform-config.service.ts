import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";

const SINGLETON_WHERE = { singleton: true as const };

export interface SponsorBannerConfig {
  enabled: boolean;
  text: string | null;
  linkUrl: string | null;
}

interface PlatformConfigData {
  freeDailySeconds: number;
  sponsorBanner: SponsorBannerConfig;
}

interface CachedConfig extends PlatformConfigData {
  expiresAt: number;
}

let cache: CachedConfig | null = null;

function toCache(data: PlatformConfigData): CachedConfig {
  return { ...data, expiresAt: Date.now() + env.PLATFORM_CONFIG_CACHE_TTL_MS };
}

async function loadConfig(): Promise<CachedConfig> {
  if (cache && Date.now() < cache.expiresAt) return cache;

  const config = await prisma.platformConfig.upsert({
    where: SINGLETON_WHERE,
    create: { freeDailySeconds: env.FREE_DAILY_SECONDS },
    update: {},
  });

  cache = toCache({
    freeDailySeconds: config.freeDailySeconds,
    sponsorBanner: {
      enabled: config.sponsorBannerEnabled,
      text: config.sponsorBannerText,
      linkUrl: config.sponsorBannerLinkUrl,
    },
  });
  return cache;
}

export async function getFreeDailySeconds(): Promise<number> {
  return (await loadConfig()).freeDailySeconds;
}

export async function updateFreeDailySeconds(freeDailySeconds: number): Promise<number> {
  const config = await prisma.platformConfig.upsert({
    where: SINGLETON_WHERE,
    create: { freeDailySeconds },
    update: { freeDailySeconds },
  });

  cache = toCache({
    freeDailySeconds: config.freeDailySeconds,
    sponsorBanner: {
      enabled: config.sponsorBannerEnabled,
      text: config.sponsorBannerText,
      linkUrl: config.sponsorBannerLinkUrl,
    },
  });
  return config.freeDailySeconds;
}

export async function getSponsorBanner(): Promise<SponsorBannerConfig> {
  return (await loadConfig()).sponsorBanner;
}

export async function updateSponsorBanner(
  input: SponsorBannerConfig,
): Promise<SponsorBannerConfig> {
  const config = await prisma.platformConfig.upsert({
    where: SINGLETON_WHERE,
    create: {
      freeDailySeconds: env.FREE_DAILY_SECONDS,
      sponsorBannerEnabled: input.enabled,
      sponsorBannerText: input.text,
      sponsorBannerLinkUrl: input.linkUrl,
    },
    update: {
      sponsorBannerEnabled: input.enabled,
      sponsorBannerText: input.text,
      sponsorBannerLinkUrl: input.linkUrl,
    },
  });

  cache = toCache({
    freeDailySeconds: config.freeDailySeconds,
    sponsorBanner: {
      enabled: config.sponsorBannerEnabled,
      text: config.sponsorBannerText,
      linkUrl: config.sponsorBannerLinkUrl,
    },
  });

  return {
    enabled: config.sponsorBannerEnabled,
    text: config.sponsorBannerText,
    linkUrl: config.sponsorBannerLinkUrl,
  };
}

export function invalidatePlatformConfigCache(): void {
  cache = null;
}
