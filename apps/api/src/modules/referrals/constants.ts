import { SessionEndReason } from "@bhetly/types";

export const REFERRAL_CODE_LENGTH = 8;
export const REFERRAL_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const REFERRAL_CODE_PATTERN = new RegExp(
  `^[${REFERRAL_CODE_ALPHABET}]{${REFERRAL_CODE_LENGTH}}$`,
);
export const REFERRAL_CODE_GENERATION_MAX_ATTEMPTS = 5;

export const REFERRER_REWARD_COINS = 50;
export const REFEREE_REWARD_COINS = 25;

export const MIN_SESSION_DURATION_FOR_REFERRAL_SECONDS = 30;

export const REFERRAL_EXCLUDED_END_REASONS: ReadonlySet<SessionEndReason> = new Set([
  SessionEndReason.Reported,
  SessionEndReason.ModerationBlocked,
]);
