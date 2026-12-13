import { describe, expect, it } from "vitest";
import { getNepalDateKey, isSameNepalDay } from "./nepal-date.js";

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
