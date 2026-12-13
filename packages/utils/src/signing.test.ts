import { describe, expect, it } from "vitest";
import { signHmacSha256, verifyHmacSha256 } from "./signing.js";

const SECRET = "test-secret-value";

describe("verifyHmacSha256", () => {
  it("accepts a signature it produced", () => {
    const payload = "total_amount=100,transaction_uuid=abc,product_code=EPAYTEST";
    expect(verifyHmacSha256(payload, signHmacSha256(payload, SECRET), SECRET)).toBe(true);
  });

  it("rejects a tampered payload", () => {
    const signature = signHmacSha256("total_amount=100", SECRET);
    expect(verifyHmacSha256("total_amount=1", signature, SECRET)).toBe(false);
  });

  it("rejects a signature made with a different secret", () => {
    const payload = "total_amount=100";
    expect(verifyHmacSha256(payload, signHmacSha256(payload, "other"), SECRET)).toBe(false);
  });

  it("rejects a malformed signature without throwing", () => {
    expect(verifyHmacSha256("total_amount=100", "notbase64!!", SECRET)).toBe(false);
  });
});
