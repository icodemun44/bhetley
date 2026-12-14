import { BASE_XP_PER_LEVEL, LEVEL_XP_GROWTH } from "./constants.js";

export function xpRequiredForLevel(level: number): number {
  return Math.round(BASE_XP_PER_LEVEL * level ** LEVEL_XP_GROWTH);
}

export interface LevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
}

export function getLevelProgress(totalXp: number): LevelProgress {
  let level = 1;
  let xpConsumed = 0;

  while (xpConsumed + xpRequiredForLevel(level) <= totalXp) {
    xpConsumed += xpRequiredForLevel(level);
    level += 1;
  }

  return {
    level,
    xpIntoLevel: totalXp - xpConsumed,
    xpForNextLevel: xpRequiredForLevel(level),
  };
}
