import { env } from "../../shared/config/env.js";
import type { QueueEntry } from "./store/types.js";

function hasNoPreferences(entry: QueueEntry): boolean {
  return entry.interests.length === 0 && entry.city === null;
}

function sharesAPreference(a: QueueEntry, b: QueueEntry): boolean {
  if (a.city !== null && a.city === b.city) return true;
  return a.interests.some((interest) => b.interests.includes(interest));
}

export function isPreferenceMatch(a: QueueEntry, b: QueueEntry): boolean {
  if (hasNoPreferences(a) || hasNoPreferences(b)) return true;
  return sharesAPreference(a, b);
}

export function isTargetCityBoostMatch(a: QueueEntry, b: QueueEntry): boolean {
  if (a.targetCity !== null && a.targetCity === b.city) return true;
  if (b.targetCity !== null && b.targetCity === a.city) return true;
  return false;
}

export function isAcceptablePair(a: QueueEntry, b: QueueEntry, now: number): boolean {
  if (isPreferenceMatch(a, b)) return true;
  const aWaitedLongEnough = now - a.joinedAt >= env.MATCHING_PREFERENCE_RELAX_WINDOW_MS;
  const bWaitedLongEnough = now - b.joinedAt >= env.MATCHING_PREFERENCE_RELAX_WINDOW_MS;
  return aWaitedLongEnough || bWaitedLongEnough;
}
