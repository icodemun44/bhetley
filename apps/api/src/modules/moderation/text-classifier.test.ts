import { describe, expect, it } from "vitest";
import { moderateText } from "./text-classifier.js";

describe("moderateText", () => {
  it("flags a known unsafe phrase", () => {
    const result = moderateText("go kill yourself");
    expect(result.flagged).toBe(true);
    expect(result.matchedTerm).not.toBeNull();
  });

  it("is case-insensitive", () => {
    expect(moderateText("KILL YOURSELF").flagged).toBe(true);
  });

  it("does not flag ordinary conversation", () => {
    const result = moderateText("hey, how's it going? nice to meet you");
    expect(result.flagged).toBe(false);
    expect(result.matchedTerm).toBeNull();
  });
});
