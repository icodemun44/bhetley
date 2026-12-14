import { SponsorBannerSlot } from "@nepchat/types";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";

export interface SponsorBannerConfig {
  enabled: boolean;
  text: string | null;
  linkUrl: string | null;
}

export type SponsorBannersBySlot = Record<SponsorBannerSlot, SponsorBannerConfig>;

interface CachedSponsorBanners {
  banners: SponsorBannersBySlot;
  expiresAt: number;
}

const EMPTY_BANNER: SponsorBannerConfig = { enabled: false, text: null, linkUrl: null };

let cache: CachedSponsorBanners | null = null;

function toCache(banners: SponsorBannersBySlot): CachedSponsorBanners {
  return { banners, expiresAt: Date.now() + env.PLATFORM_CONFIG_CACHE_TTL_MS };
}

async function loadAllBanners(): Promise<SponsorBannersBySlot> {
  if (cache && Date.now() < cache.expiresAt) return cache.banners;

  const rows = await prisma.sponsorBanner.findMany();
  const bySlot: SponsorBannersBySlot = {
    [SponsorBannerSlot.Lobby]: EMPTY_BANNER,
    [SponsorBannerSlot.Chat]: EMPTY_BANNER,
  };
  for (const row of rows) {
    bySlot[row.slot as SponsorBannerSlot] = {
      enabled: row.enabled,
      text: row.text,
      linkUrl: row.linkUrl,
    };
  }

  cache = toCache(bySlot);
  return bySlot;
}

export async function getAllSponsorBanners(): Promise<SponsorBannersBySlot> {
  return loadAllBanners();
}

export async function getSponsorBanner(slot: SponsorBannerSlot): Promise<SponsorBannerConfig> {
  const banners = await loadAllBanners();
  return banners[slot];
}

export async function updateSponsorBanner(
  slot: SponsorBannerSlot,
  input: SponsorBannerConfig,
): Promise<SponsorBannerConfig> {
  const row = await prisma.sponsorBanner.upsert({
    where: { slot },
    create: { slot, enabled: input.enabled, text: input.text, linkUrl: input.linkUrl },
    update: { enabled: input.enabled, text: input.text, linkUrl: input.linkUrl },
  });

  cache = null;

  return { enabled: row.enabled, text: row.text, linkUrl: row.linkUrl };
}
