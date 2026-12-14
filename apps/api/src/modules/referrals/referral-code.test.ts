import { describe, expect, it } from "vitest";
import { REFERRAL_CODE_PATTERN } from "./constants.js";
import { generateReferralCode } from "./referral-code.js";

describe("generateReferralCode", () => {
  it("produces codes matching the referral code pattern", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateReferralCode()).toMatch(REFERRAL_CODE_PATTERN);
    }
  });

  it("produces high-entropy, effectively unique codes", () => {
    const codes = new Set(Array.from({ length: 200 }, () => generateReferralCode()));
    expect(codes.size).toBe(200);
  });
});
