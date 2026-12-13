import { describe, expect, it } from "vitest";
import {
  InvalidNepalPhoneError,
  isNepalMobileNumber,
  maskNepalPhone,
  normalizeNepalPhone,
} from "./phone.js";

describe("normalizeNepalPhone", () => {
  it.each([
    ["9812345678", "+9779812345678"],
    ["+9779812345678", "+9779812345678"],
    ["9779812345678", "+9779812345678"],
    ["009779812345678", "+9779812345678"],
    ["+977 98-1234-5678", "+9779812345678"],
    ["9712345678", "+9779712345678"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizeNepalPhone(input)).toBe(expected);
  });

  it.each([
    ["981234567", "too short"],
    ["98123456789", "too long"],
    ["9612345678", "landline prefix"],
    ["+919812345678", "indian number"],
    ["", "empty"],
    ["not a phone", "letters"],
  ])("rejects %s (%s)", (input) => {
    expect(() => normalizeNepalPhone(input)).toThrow(InvalidNepalPhoneError);
  });
});

describe("isNepalMobileNumber", () => {
  it("does not throw on invalid input", () => {
    expect(isNepalMobileNumber("nonsense")).toBe(false);
    expect(isNepalMobileNumber("+9779812345678")).toBe(true);
  });
});

describe("maskNepalPhone", () => {
  it("hides the middle digits", () => {
    expect(maskNepalPhone("+9779812345678")).toBe("+97798****78");
  });
});
