import { describe, expect, it } from "vitest";
import { selectDailyTemplateIds } from "./deck.service.js";

const templateIds = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8"];

describe("selectDailyTemplateIds", () => {
  it("is deterministic for the same user and date key", () => {
    const first = selectDailyTemplateIds(templateIds, "user-1", "2026-03-15");
    const second = selectDailyTemplateIds(templateIds, "user-1", "2026-03-15");
    expect(second).toEqual(first);
  });

  it("returns exactly 3 template ids when more than 3 are active", () => {
    const picked = selectDailyTemplateIds(templateIds, "user-1", "2026-03-15");
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
  });

  it("returns a different deck for a different date key", () => {
    const day1 = selectDailyTemplateIds(templateIds, "user-1", "2026-03-15");
    const day2 = selectDailyTemplateIds(templateIds, "user-1", "2026-03-16");
    expect(day2).not.toEqual(day1);
  });

  it("returns a different deck for a different user on the same day", () => {
    const userA = selectDailyTemplateIds(templateIds, "user-1", "2026-03-15");
    const userB = selectDailyTemplateIds(templateIds, "user-2", "2026-03-15");
    expect(userB).not.toEqual(userA);
  });

  it("returns every template, sorted, when the pool is at or below the daily count", () => {
    const small = ["tb", "ta"];
    expect(selectDailyTemplateIds(small, "user-1", "2026-03-15")).toEqual(["ta", "tb"]);
  });

  it("only ever picks ids from the active pool", () => {
    const picked = selectDailyTemplateIds(templateIds, "user-1", "2026-03-15");
    for (const id of picked) {
      expect(templateIds).toContain(id);
    }
  });
});
