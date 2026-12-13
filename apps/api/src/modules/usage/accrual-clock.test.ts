import { beforeEach, describe, expect, it, vi } from "vitest";
import { elapsedSecondsSinceLastAccrual, resetAccrualClock } from "./accrual-clock.js";

beforeEach(() => {
  resetAccrualClock();
  vi.useRealTimers();
});

describe("elapsedSecondsSinceLastAccrual", () => {
  it("returns zero on the first heartbeat, establishing a baseline instead of back-dating credit", () => {
    expect(elapsedSecondsSinceLastAccrual("participant-a", 1_000)).toBe(0);
  });

  it("returns the real wall-clock gap between two heartbeats for the same participant", () => {
    elapsedSecondsSinceLastAccrual("participant-a", 1_000);
    expect(elapsedSecondsSinceLastAccrual("participant-a", 6_000)).toBe(5);
  });

  it("caps the elapsed credit so a missed heartbeat cannot backfill an unbounded gap", () => {
    elapsedSecondsSinceLastAccrual("participant-a", 0);
    const oneHourLater = 60 * 60 * 1000;
    expect(elapsedSecondsSinceLastAccrual("participant-a", oneHourLater)).toBeLessThan(60 * 60);
  });

  it("tracks each participant independently", () => {
    elapsedSecondsSinceLastAccrual("participant-a", 1_000);
    expect(elapsedSecondsSinceLastAccrual("participant-b", 1_000)).toBe(0);
  });

  it("a second tab cannot earn extra time: two near-simultaneous heartbeats for one participant only credit the wall-clock gap once", () => {
    elapsedSecondsSinceLastAccrual("participant-a", 0);

    const tabAElapsed = elapsedSecondsSinceLastAccrual("participant-a", 5_000);
    const tabBElapsed = elapsedSecondsSinceLastAccrual("participant-a", 5_000);

    expect(tabAElapsed + tabBElapsed).toBe(5);
  });
});
