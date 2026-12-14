import { describe, expect, it } from "vitest";
import { ChatMode, Interest, NepalCity } from "@bhetly/types";
import type { QueueEntry } from "./store/types.js";
import { isAcceptablePair, isPreferenceMatch, isTargetCityBoostMatch } from "./compatibility.js";

function entry(overrides: Partial<QueueEntry> = {}): QueueEntry {
  return {
    socketId: "socket-a",
    participantId: "participant-a",
    mode: ChatMode.Video,
    joinedAt: Date.now(),
    interests: [],
    city: null,
    targetCity: null,
    ...overrides,
  };
}

describe("isPreferenceMatch", () => {
  it("is true when neither side set any preference", () => {
    expect(isPreferenceMatch(entry(), entry())).toBe(true);
  });

  it("is true when only one side set a preference", () => {
    const withInterest = entry({ interests: [Interest.Music] });
    expect(isPreferenceMatch(withInterest, entry())).toBe(true);
    expect(isPreferenceMatch(entry(), withInterest)).toBe(true);
  });

  it("is true when both share at least one interest", () => {
    const a = entry({ interests: [Interest.Music, Interest.Gaming] });
    const b = entry({ interests: [Interest.Gaming, Interest.Sports] });
    expect(isPreferenceMatch(a, b)).toBe(true);
  });

  it("is true when both set the same city", () => {
    const a = entry({ city: NepalCity.Pokhara });
    const b = entry({ city: NepalCity.Pokhara });
    expect(isPreferenceMatch(a, b)).toBe(true);
  });

  it("is false when both set preferences but share nothing", () => {
    const a = entry({ interests: [Interest.Music], city: NepalCity.Pokhara });
    const b = entry({ interests: [Interest.Sports], city: NepalCity.Kathmandu });
    expect(isPreferenceMatch(a, b)).toBe(false);
  });
});

describe("isTargetCityBoostMatch", () => {
  it("is true when the other side's city equals a premium side's target city", () => {
    const premium = entry({ targetCity: NepalCity.Pokhara });
    const seeker = entry({ city: NepalCity.Pokhara });
    expect(isTargetCityBoostMatch(premium, seeker)).toBe(true);
    expect(isTargetCityBoostMatch(seeker, premium)).toBe(true);
  });

  it("is false when the target city doesn't match the other side's city", () => {
    const premium = entry({ targetCity: NepalCity.Pokhara });
    const seeker = entry({ city: NepalCity.Kathmandu });
    expect(isTargetCityBoostMatch(premium, seeker)).toBe(false);
  });

  it("is false when neither side has a target city, even if interests match", () => {
    const a = entry({ interests: [Interest.Music], city: NepalCity.Pokhara });
    const b = entry({ interests: [Interest.Music], city: NepalCity.Pokhara });
    expect(isTargetCityBoostMatch(a, b)).toBe(false);
  });

  it("is false when the premium side's target city has no queued match", () => {
    const premium = entry({ targetCity: NepalCity.Pokhara });
    const other = entry({ city: null });
    expect(isTargetCityBoostMatch(premium, other)).toBe(false);
  });
});

describe("isAcceptablePair", () => {
  it("is true immediately when preferences already match", () => {
    const a = entry({ interests: [Interest.Music] });
    const b = entry({ interests: [Interest.Music] });
    expect(isAcceptablePair(a, b, Date.now())).toBe(true);
  });

  it("is false for mismatched preferences before the relax window elapses", () => {
    const now = Date.now();
    const a = entry({ interests: [Interest.Music], joinedAt: now });
    const b = entry({ interests: [Interest.Sports], joinedAt: now });
    expect(isAcceptablePair(a, b, now + 1000)).toBe(false);
  });

  it("becomes true once either side has waited past the relax window", () => {
    const now = 1_000_000;
    const a = entry({ interests: [Interest.Music], joinedAt: now - 8000 });
    const b = entry({ interests: [Interest.Sports], joinedAt: now });
    expect(isAcceptablePair(a, b, now)).toBe(true);
  });

  it("stays false for mismatched preferences when neither has waited long enough", () => {
    const now = 1_000_000;
    const a = entry({ interests: [Interest.Music], joinedAt: now - 2000 });
    const b = entry({ interests: [Interest.Sports], joinedAt: now - 1000 });
    expect(isAcceptablePair(a, b, now)).toBe(false);
  });
});
