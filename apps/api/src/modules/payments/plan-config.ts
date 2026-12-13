import { SubscriptionPlan } from "@nepchat/types";
import { env } from "../../shared/config/env.js";

export const PURCHASABLE_SUBSCRIPTION_PLANS = [SubscriptionPlan.PremiumMonthly] as const;
export type PurchasableSubscriptionPlan = (typeof PURCHASABLE_SUBSCRIPTION_PLANS)[number];

export function isPurchasableSubscriptionPlan(plan: string): plan is PurchasableSubscriptionPlan {
  return (PURCHASABLE_SUBSCRIPTION_PLANS as readonly string[]).includes(plan);
}

export function getPlanPriceNpr(plan: PurchasableSubscriptionPlan): number {
  switch (plan) {
    case SubscriptionPlan.PremiumMonthly:
      return env.SUBSCRIPTION_PREMIUM_MONTHLY_PRICE_NPR;
  }
}

export function getPlanPeriodDays(plan: PurchasableSubscriptionPlan): number {
  switch (plan) {
    case SubscriptionPlan.PremiumMonthly:
      return 30;
  }
}
