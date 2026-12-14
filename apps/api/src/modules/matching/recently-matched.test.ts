import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRecentlyMatchedStore } from "./store/memory.js";

let store: MemoryRecentlyMatchedStore;

beforeEach(() => {
  store = new MemoryRecentlyMatchedStore();
  vi.useRealTimers();
});

describe("recently-matched exclusion", () => {
  it("excludes a partner matched within the exclusion window, in both directions", async () => {
    await store.recordMatch("participant-a", "participant-b");

    expect(await store.isRecentlyMatched("participant-a", "participant-b")).toBe(true);
    expect(await store.isRecentlyMatched("participant-b", "participant-a")).toBe(true);
  });

  it("does not exclude a partner that was never matched", async () => {
    await store.recordMatch("participant-a", "participant-b");

    expect(await store.isRecentlyMatched("participant-a", "participant-c")).toBe(false);
  });

  it("stops excluding once the match falls outside the exclusion window", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    await store.recordMatch("participant-a", "participant-b");

    vi.setSystemTime(60 * 60 * 1000 + 1);
    expect(await store.isRecentlyMatched("participant-a", "participant-b")).toBe(false);
  });

  it("only remembers the most recent N partners per participant", async () => {
    for (let i = 0; i < 15; i += 1) {
      await store.recordMatch("participant-a", `partner-${i}`);
    }

    expect(await store.isRecentlyMatched("participant-a", "partner-0")).toBe(false);
    expect(await store.isRecentlyMatched("participant-a", "partner-14")).toBe(true);
  });
});
