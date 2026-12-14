import type { ApiClientCore } from "./create-api-client.js";

export interface ReferralSummaryResult {
  code: string;
  shareUrl: string;
  referredCount: number;
  activatedCount: number;
  coinsEarned: number;
}

export function createReferralsApi(client: ApiClientCore) {
  return {
    getSummary() {
      return client.get<ReferralSummaryResult>("/referrals/me");
    },
  };
}

export type ReferralsApi = ReturnType<typeof createReferralsApi>;
