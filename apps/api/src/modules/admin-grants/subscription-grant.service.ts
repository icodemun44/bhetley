import type { SubscriptionPlan } from "@nepchat/types";
import {
  activateOrExtendSubscriptionFromPayment,
  type SubscriptionActivationResult,
} from "../usage/subscription.service.js";

export async function grantSubscription(
  targetUserId: string,
  plan: SubscriptionPlan,
  durationDays: number,
  at: Date = new Date(),
): Promise<SubscriptionActivationResult> {
  return activateOrExtendSubscriptionFromPayment(targetUserId, plan, durationDays, null, at);
}
