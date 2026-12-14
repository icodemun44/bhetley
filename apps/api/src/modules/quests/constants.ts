import { SessionEndReason } from "@bhetly/types";

export const DAILY_QUEST_COUNT = 3;

export const MIN_SESSION_DURATION_FOR_QUEST_SECONDS = 30;

export const QUEST_EXCLUDED_END_REASONS: ReadonlySet<SessionEndReason> = new Set([
  SessionEndReason.Reported,
  SessionEndReason.ModerationBlocked,
]);

export const BASE_XP_PER_LEVEL = 100;
export const LEVEL_XP_GROWTH = 1.4;

export const STREAK_FREEZE_GRANT_INTERVAL_DAYS = 7;
export const STREAK_FREEZE_MAX_STORED = 2;

export const QUEST_CACHE_TTL_SECONDS = 24 * 60 * 60;
