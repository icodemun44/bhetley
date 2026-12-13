import type { ApiClientCore } from "./create-api-client.js";

export interface PlatformConfigResult {
  freeDailySeconds: number;
}

export function createUsageApi(client: ApiClientCore) {
  return {
    getPlatformConfig() {
      return client.get<PlatformConfigResult>("/admin/platform-config");
    },
    updatePlatformConfig(freeDailySeconds: number) {
      return client.patch<PlatformConfigResult>("/admin/platform-config", { freeDailySeconds });
    },
  };
}

export type UsageApi = ReturnType<typeof createUsageApi>;
