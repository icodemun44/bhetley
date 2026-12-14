import { describe, expect, it, vi } from "vitest";
import { createExchangeCode, redeemExchangeCode } from "./session-exchange.js";

describe("session exchange codes", () => {
  it("redeems a freshly created code exactly once", () => {
    const code = createExchangeCode("access-1", "refresh-1");

    expect(redeemExchangeCode(code)).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
    });
    expect(redeemExchangeCode(code)).toBeNull();
  });

  it("rejects an unknown code", () => {
    expect(redeemExchangeCode("never-issued")).toBeNull();
  });

  it("rejects a code past its ttl", () => {
    vi.useFakeTimers();
    try {
      const code = createExchangeCode("access-1", "refresh-1");
      vi.advanceTimersByTime(61_000);
      expect(redeemExchangeCode(code)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("issues distinct codes for distinct sessions", () => {
    const codeA = createExchangeCode("access-a", "refresh-a");
    const codeB = createExchangeCode("access-b", "refresh-b");

    expect(codeA).not.toBe(codeB);
    expect(redeemExchangeCode(codeA)).toEqual({
      accessToken: "access-a",
      refreshToken: "refresh-a",
    });
    expect(redeemExchangeCode(codeB)).toEqual({
      accessToken: "access-b",
      refreshToken: "refresh-b",
    });
  });
});
