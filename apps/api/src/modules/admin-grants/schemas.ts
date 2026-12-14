import { z } from "zod";
import { SubscriptionPlan } from "@bhetly/types";

const DAYS_PER_YEAR = 365;
const SECONDS_PER_DAY = 24 * 60 * 60;
const MAX_BONUS_TIME_DAYS = 30;
const MAX_COIN_GRANT_AMOUNT = 100_000;

export const grantSubscriptionSchema = z.object({
  email: z.string().trim().email(),
  plan: z.literal(SubscriptionPlan.PremiumMonthly),
  durationDays: z.number().int().positive().max(DAYS_PER_YEAR).default(30),
});

export const grantCoinsSchema = z.object({
  email: z.string().trim().email(),
  amount: z.number().int().positive().max(MAX_COIN_GRANT_AMOUNT),
});

export const grantBonusTimeSchema = z.object({
  email: z.string().trim().email(),
  secondsPerDay: z.number().int().positive().max(SECONDS_PER_DAY),
  days: z.number().int().positive().max(MAX_BONUS_TIME_DAYS).default(1),
});

export const grantBadgeSchema = z.object({
  email: z.string().trim().email(),
  badgeDefinitionId: z.string().min(1),
});

export type GrantSubscriptionInput = z.infer<typeof grantSubscriptionSchema>;
export type GrantCoinsInput = z.infer<typeof grantCoinsSchema>;
export type GrantBonusTimeInput = z.infer<typeof grantBonusTimeSchema>;
export type GrantBadgeInput = z.infer<typeof grantBadgeSchema>;
