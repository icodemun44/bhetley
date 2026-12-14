import type { ApiClientCore } from "./create-api-client.js";

export interface PlatformConfigResult {
  freeDailySeconds: number;
}

export interface SponsorBannerConfig {
  enabled: boolean;
  text: string | null;
  linkUrl: string | null;
}

export interface WatchAdResult {
  granted: boolean;
  rewardSeconds: number;
  secondsUsedToday?: number;
  effectiveDailySeconds?: number;
  remainingSeconds?: number | null;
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
    getPublicSponsorBanner() {
      return client
        .get<{ sponsorBanner: SponsorBannerConfig }>("/platform-config/public")
        .then((result) => result.sponsorBanner);
    },
    getSponsorBanner() {
      return client.get<SponsorBannerConfig>("/admin/sponsor-banner");
    },
    updateSponsorBanner(input: SponsorBannerConfig) {
      return client.patch<SponsorBannerConfig>("/admin/sponsor-banner", input);
    },
  };
}

export type UsageApi = ReturnType<typeof createUsageApi>;
