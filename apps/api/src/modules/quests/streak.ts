import { daysBetweenNepalDateKeys } from "@bhetly/utils";
import { STREAK_FREEZE_GRANT_INTERVAL_DAYS, STREAK_FREEZE_MAX_STORED } from "./constants.js";

export interface StreakState {
  currentStreakDays: number;
  longestStreakDays: number;
  lastActivityDateKey: string | null;
  streakFreezesAvailable: number;
  lastFreezeGrantDateKey: string | null;
}

function grantFreezeIfDue(state: StreakState, todayDateKey: string): StreakState {
  if (state.lastFreezeGrantDateKey === null) {
    return { ...state, lastFreezeGrantDateKey: todayDateKey };
  }

  const daysSinceGrant = daysBetweenNepalDateKeys(state.lastFreezeGrantDateKey, todayDateKey);
  if (daysSinceGrant < STREAK_FREEZE_GRANT_INTERVAL_DAYS) return state;

  if (state.streakFreezesAvailable >= STREAK_FREEZE_MAX_STORED) {
    return { ...state, lastFreezeGrantDateKey: todayDateKey };
  }

  return {
    ...state,
    streakFreezesAvailable: state.streakFreezesAvailable + 1,
    lastFreezeGrantDateKey: todayDateKey,
  };
}

export function applyActivityForDay(state: StreakState, todayDateKey: string): StreakState {
  if (state.lastActivityDateKey === todayDateKey) {
    return grantFreezeIfDue(state, todayDateKey);
  }

  const daysSinceLast =
    state.lastActivityDateKey === null
      ? null
      : daysBetweenNepalDateKeys(state.lastActivityDateKey, todayDateKey);

  let currentStreakDays: number;
  let streakFreezesAvailable = state.streakFreezesAvailable;

  if (daysSinceLast === null || daysSinceLast === 1) {
    currentStreakDays = state.currentStreakDays + 1;
  } else if (daysSinceLast === 2 && streakFreezesAvailable > 0) {
    currentStreakDays = state.currentStreakDays + 1;
    streakFreezesAvailable -= 1;
  } else {
    currentStreakDays = 1;
  }

  return grantFreezeIfDue(
    {
      currentStreakDays,
      longestStreakDays: Math.max(state.longestStreakDays, currentStreakDays),
      lastActivityDateKey: todayDateKey,
      streakFreezesAvailable,
      lastFreezeGrantDateKey: state.lastFreezeGrantDateKey,
    },
    todayDateKey,
  );
}
