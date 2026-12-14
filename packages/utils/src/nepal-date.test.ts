import { describe, expect, it } from "vitest";
import {
  daysBetweenNepalDateKeys,
  getNepalDateKey,
  isSameNepalDay,
  nepalDateKeyToUtcRange,
} from "./nepal-date.js";

describe("getNepalDateKey", () => {
  it("returns an ISO-style date key", () => {
    expect(getNepalDateKey(new Date("2026-03-15T06:00:00Z"))).toBe("2026-03-15");
  });

  it("applies the +05:45 offset rather than UTC", () => {
    expect(getNepalDateKey(new Date("2026-03-15T18:20:00Z"))).toBe("2026-03-16");
  });

  it("rolls over at Kathmandu midnight, not UTC midnight", () => {
    const justBeforeNepalMidnight = new Date("2026-03-15T18:14:59Z");
    const justAfterNepalMidnight = new Date("2026-03-15T18:15:01Z");

    expect(getNepalDateKey(justBeforeNepalMidnight)).toBe("2026-03-15");
    expect(getNepalDateKey(justAfterNepalMidnight)).toBe("2026-03-16");
  });

  it("keeps a UTC-midnight crossing inside the same Nepali day", () => {
    const beforeUtcMidnight = new Date("2026-03-15T23:59:00Z");
    const afterUtcMidnight = new Date("2026-03-16T00:01:00Z");

    expect(isSameNepalDay(beforeUtcMidnight, afterUtcMidnight)).toBe(true);
  });
});

describe("nepalDateKeyToUtcRange", () => {
  it("starts a Nepal day at the UTC instant 5:45 earlier the previous UTC day", () => {
    const { start, end } = nepalDateKeyToUtcRange("2026-03-16");

    expect(start.toISOString()).toBe("2026-03-15T18:15:00.000Z");
    expect(end.toISOString()).toBe("2026-03-16T18:15:00.000Z");
  });

  it("round-trips with getNepalDateKey for every instant in the range", () => {
    const { start, end } = nepalDateKeyToUtcRange("2026-08-31");

    expect(getNepalDateKey(start)).toBe("2026-08-31");
    expect(getNepalDateKey(new Date(end.getTime() - 1))).toBe("2026-08-31");
    expect(getNepalDateKey(end)).toBe("2026-09-01");
  });

  it("spans exactly 24 hours", () => {
    const { start, end } = nepalDateKeyToUtcRange("2026-01-01");
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);
  });
});

describe("daysBetweenNepalDateKeys", () => {
  it("returns 0 for the same date key", () => {
    expect(daysBetweenNepalDateKeys("2026-03-15", "2026-03-15")).toBe(0);
  });

  it("returns 1 for consecutive days", () => {
    expect(daysBetweenNepalDateKeys("2026-03-15", "2026-03-16")).toBe(1);
  });

  it("returns a negative number when the second key is earlier", () => {
    expect(daysBetweenNepalDateKeys("2026-03-16", "2026-03-15")).toBe(-1);
  });

  it("rolls over a month boundary correctly", () => {
    expect(daysBetweenNepalDateKeys("2026-02-28", "2026-03-01")).toBe(1);
  });

  it("counts a multi-day gap", () => {
    expect(daysBetweenNepalDateKeys("2026-03-10", "2026-03-17")).toBe(7);
  });
});
