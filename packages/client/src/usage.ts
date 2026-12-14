import type { SponsorBannerSlot } from "@nepchat/types";
import type { ApiClientCore } from "./create-api-client.js";

export interface PlatformConfigResult {
  freeDailySeconds: number;
}

export interface SponsorBannerConfig {
  enabled: boolean;
  text: string | null;
  linkUrl: string | null;
}

export type SponsorBannersBySlot = Record<SponsorBannerSlot, SponsorBannerConfig>;

export interface WatchAdResult {
  granted: boolean;
  rewardSeconds: number;
  secondsUsedToday?: number;
  effectiveDailySeconds?: number;
  remainingSeconds?: number | null;
}

export interface TodayUsageResult {
  secondsUsedToday: number;
  effectiveDailySeconds: number;
  remainingSeconds: number | null;
  isSubscribed: boolean;
}

export function createUsageApi(client: ApiClientCore) {
  return {
    getPlatformConfig() {
      return client.get<PlatformConfigResult>("/admin/platform-config");
    },
    updatePlatformConfig(freeDailySeconds: number) {
      return client.patch<PlatformConfigResult>("/admin/platform-config", { freeDailySeconds });
    },
    watchAd() {
      return client.post<WatchAdResult>("/usage/ad-reward/watch");
    },
    getToday() {
      return client.get<TodayUsageResult>("/usage/today");
    },
    getPublicSponsorBanners() {
      return client
        .get<{ sponsorBanners: SponsorBannersBySlot }>("/platform-config/public")
        .then((result) => result.sponsorBanners);
    },
    getSponsorBanners() {
      return client.get<SponsorBannersBySlot>("/admin/sponsor-banners");
    },
    updateSponsorBanner(slot: SponsorBannerSlot, input: SponsorBannerConfig) {
      return client.patch<SponsorBannerConfig>(`/admin/sponsor-banners/${slot}`, input);
    },
  };
}

export type UsageApi = ReturnType<typeof createUsageApi>;
