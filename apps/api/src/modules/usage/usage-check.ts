import { getTodayAdRewardBonusSeconds } from "./ad-reward.service.js";
import { getFreeDailySeconds } from "./platform-config.service.js";
import { hasActiveSubscription } from "./subscription.service.js";

export interface UsageCheckResult {
  secondsUsedToday: number;
  effectiveDailySeconds: number;
  remainingSeconds: number | null;
  isSubscribed: boolean;
  limitReached: boolean;
}

export async function checkUsage(
  participantId: string,
  userId: string | null,
  secondsUsedToday: number,
): Promise<UsageCheckResult> {
  const [isSubscribed, freeDailySeconds, bonusSeconds] = await Promise.all([
    hasActiveSubscription(userId),
    getFreeDailySeconds(),
    getTodayAdRewardBonusSeconds(participantId),
  ]);

  const effectiveDailySeconds = freeDailySeconds + bonusSeconds;
  const remainingSeconds = isSubscribed
    ? null
    : Math.max(0, effectiveDailySeconds - secondsUsedToday);
  const limitReached = !isSubscribed && secondsUsedToday >= effectiveDailySeconds;

  return { secondsUsedToday, effectiveDailySeconds, remainingSeconds, isSubscribed, limitReached };
}
