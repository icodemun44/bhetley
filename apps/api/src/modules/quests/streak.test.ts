import { describe, expect, it } from "vitest";
import { applyActivityForDay, type StreakState } from "./streak.js";

const initialState: StreakState = {
  currentStreakDays: 0,
  longestStreakDays: 0,
  lastActivityDateKey: null,
  streakFreezesAvailable: 0,
  lastFreezeGrantDateKey: null,
};

describe("applyActivityForDay", () => {
  it("starts a streak of 1 on the first-ever activity", () => {
    const state = applyActivityForDay(initialState, "2026-03-01");
    expect(state.currentStreakDays).toBe(1);
    expect(state.longestStreakDays).toBe(1);
    expect(state.lastActivityDateKey).toBe("2026-03-01");
  });

  it("is idempotent for repeated activity on the same day", () => {
    const first = applyActivityForDay(initialState, "2026-03-01");
    const second = applyActivityForDay(first, "2026-03-01");
    expect(second.currentStreakDays).toBe(1);
  });

  it("extends the streak on consecutive days", () => {
    let state = applyActivityForDay(initialState, "2026-03-01");
    state = applyActivityForDay(state, "2026-03-02");
    state = applyActivityForDay(state, "2026-03-03");
    expect(state.currentStreakDays).toBe(3);
    expect(state.longestStreakDays).toBe(3);
  });

  it("resets to 1 after a gap with no freeze available", () => {
    let state = applyActivityForDay(initialState, "2026-03-01");
    state = applyActivityForDay(state, "2026-03-02");
    state = applyActivityForDay(state, "2026-03-05");
    expect(state.currentStreakDays).toBe(1);
    expect(state.longestStreakDays).toBe(2);
  });

  it("consumes a stored freeze to bridge a single missed day", () => {
    let state: StreakState = { ...initialState, streakFreezesAvailable: 1 };
    state = applyActivityForDay(state, "2026-03-01");
    state = applyActivityForDay(state, "2026-03-02");
    state = applyActivityForDay(state, "2026-03-04");
    expect(state.currentStreakDays).toBe(3);
    expect(state.streakFreezesAvailable).toBe(0);
  });

  it("resets even with a freeze available when the gap is more than one day", () => {
    let state: StreakState = { ...initialState, streakFreezesAvailable: 1 };
    state = applyActivityForDay(state, "2026-03-01");
    state = applyActivityForDay(state, "2026-03-05");
    expect(state.currentStreakDays).toBe(1);
    expect(state.streakFreezesAvailable).toBe(1);
  });

  it("grants a free freeze after the configured interval, capped at the max stored", () => {
    let state = applyActivityForDay(initialState, "2026-01-01");
    let dateKey = new Date("2026-01-01T00:00:00Z");
    for (let i = 0; i < 30; i += 1) {
      dateKey = new Date(dateKey.getTime() + 24 * 60 * 60 * 1000);
      const key = dateKey.toISOString().slice(0, 10);
      state = applyActivityForDay(state, key);
    }
    expect(state.streakFreezesAvailable).toBeGreaterThan(0);
    expect(state.streakFreezesAvailable).toBeLessThanOrEqual(2);
  });
});
