import { describe, expect, it } from "vitest";
import { getLevelProgress, xpRequiredForLevel } from "./xp-curve.js";

describe("xpRequiredForLevel", () => {
  it("requires exactly the base amount for level 1", () => {
    expect(xpRequiredForLevel(1)).toBe(100);
  });

  it("increases monotonically with level", () => {
    for (let level = 1; level < 20; level += 1) {
      expect(xpRequiredForLevel(level + 1)).toBeGreaterThan(xpRequiredForLevel(level));
    }
  });
});

describe("getLevelProgress", () => {
  it("starts at level 1 with zero xp", () => {
    expect(getLevelProgress(0)).toEqual({
      level: 1,
      xpIntoLevel: 0,
      xpForNextLevel: xpRequiredForLevel(1),
    });
  });

  it("stays at level 1 just below the level-1 requirement", () => {
    const progress = getLevelProgress(xpRequiredForLevel(1) - 1);
    expect(progress.level).toBe(1);
  });

  it("advances to level 2 exactly at the level-1 requirement", () => {
    const progress = getLevelProgress(xpRequiredForLevel(1));
    expect(progress.level).toBe(2);
    expect(progress.xpIntoLevel).toBe(0);
    expect(progress.xpForNextLevel).toBe(xpRequiredForLevel(2));
  });

  it("carries leftover xp into the current level's progress", () => {
    const totalXp = xpRequiredForLevel(1) + 25;
    const progress = getLevelProgress(totalXp);
    expect(progress.level).toBe(2);
    expect(progress.xpIntoLevel).toBe(25);
  });

  it("never decreases level as totalXp grows", () => {
    let previousLevel = 1;
    for (let xp = 0; xp <= 5000; xp += 50) {
      const { level } = getLevelProgress(xp);
      expect(level).toBeGreaterThanOrEqual(previousLevel);
      previousLevel = level;
    }
  });
});
