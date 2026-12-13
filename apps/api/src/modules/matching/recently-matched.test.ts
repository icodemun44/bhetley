import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearRecentlyMatchedHistory, isRecentlyMatched, recordMatch } from "./recently-matched.js";

beforeEach(() => {
  clearRecentlyMatchedHistory();
  vi.useRealTimers();
});

describe("recently-matched exclusion", () => {
  it("excludes a partner matched within the exclusion window, in both directions", () => {
    recordMatch("participant-a", "participant-b");

    expect(isRecentlyMatched("participant-a", "participant-b")).toBe(true);
    expect(isRecentlyMatched("participant-b", "participant-a")).toBe(true);
  });

  it("does not exclude a partner that was never matched", () => {
    recordMatch("participant-a", "participant-b");

    expect(isRecentlyMatched("participant-a", "participant-c")).toBe(false);
  });

  it("stops excluding once the match falls outside the exclusion window", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    recordMatch("participant-a", "participant-b");

    vi.setSystemTime(60 * 60 * 1000 + 1);
    expect(isRecentlyMatched("participant-a", "participant-b")).toBe(false);
  });

  it("only remembers the most recent N partners per participant", () => {
    for (let i = 0; i < 15; i += 1) {
      recordMatch("participant-a", `partner-${i}`);
    }

    expect(isRecentlyMatched("participant-a", "partner-0")).toBe(false);
    expect(isRecentlyMatched("participant-a", "partner-14")).toBe(true);
  });
});
