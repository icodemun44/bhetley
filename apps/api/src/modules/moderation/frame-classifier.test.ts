import { describe, expect, it } from "vitest";
import { getFrameClassifier, mockFlaggedFrameBytes } from "./frame-classifier.js";

describe("MockFrameClassifier (via getFrameClassifier, MODERATION_FRAME_PROVIDER=mock in test env)", () => {
  it("does not flag an ordinary frame", async () => {
    const result = await getFrameClassifier().classify(Buffer.from("just-some-jpeg-bytes"));
    expect(result.flagged).toBe(false);
    expect(result.score).toBe(0);
  });

  it("flags a frame carrying the test marker", async () => {
    const result = await getFrameClassifier().classify(mockFlaggedFrameBytes());
    expect(result.flagged).toBe(true);
    expect(result.score).toBe(1);
  });
});
