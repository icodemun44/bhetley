import { describe, expect, it } from "vitest";
import { InvalidDurationError, parseDurationToMs } from "./duration.js";

describe("parseDurationToMs", () => {
  it.each([
    ["15m", 15 * 60_000],
    ["30d", 30 * 86_400_000],
    ["1h", 3_600_000],
    ["45s", 45_000],
  ])("parses %s", (input, expected) => {
    expect(parseDurationToMs(input)).toBe(expected);
  });

  it.each(["15", "15x", "m15", "", "-5m"])("rejects %s", (input) => {
    expect(() => parseDurationToMs(input)).toThrow(InvalidDurationError);
  });
});
