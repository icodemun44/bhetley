import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  InvalidEncryptionKeyError,
  constantTimeEqual,
  decryptWithKey,
  encryptWithKey,
  generateOpaqueToken,
} from "./crypto.js";

const KEY = randomBytes(32).toString("base64");
const OTHER_KEY = randomBytes(32).toString("base64");

describe("encryptWithKey / decryptWithKey", () => {
  it("round-trips a plaintext value", () => {
    const ciphertext = encryptWithKey("+9779812345678", KEY);
    expect(decryptWithKey(ciphertext, KEY)).toBe("+9779812345678");
  });

  it("produces different ciphertext for the same plaintext (random IV)", () => {
    const a = encryptWithKey("+9779812345678", KEY);
    const b = encryptWithKey("+9779812345678", KEY);
    expect(a).not.toBe(b);
  });

  it("fails to decrypt with the wrong key", () => {
    const ciphertext = encryptWithKey("+9779812345678", KEY);
    expect(() => decryptWithKey(ciphertext, OTHER_KEY)).toThrow();
  });

  it("fails to decrypt tampered ciphertext", () => {
    const ciphertext = encryptWithKey("+9779812345678", KEY);
    const bytes = Buffer.from(ciphertext, "base64");
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 0xff;
    expect(() => decryptWithKey(bytes.toString("base64"), KEY)).toThrow();
  });

  it("rejects a key that is not 32 bytes", () => {
    const shortKey = Buffer.from("too-short").toString("base64");
    expect(() => encryptWithKey("value", shortKey)).toThrow(InvalidEncryptionKeyError);
  });
});

describe("constantTimeEqual", () => {
  it("returns true for equal strings", () => {
    expect(constantTimeEqual("abc123", "abc123")).toBe(true);
  });

  it("returns false for different strings of the same length", () => {
    expect(constantTimeEqual("abc123", "abc124")).toBe(false);
  });

  it("returns false for different lengths without throwing", () => {
    expect(constantTimeEqual("short", "a-lot-longer")).toBe(false);
  });
});

describe("generateOpaqueToken", () => {
  it("generates distinct high-entropy tokens", () => {
    const a = generateOpaqueToken();
    const b = generateOpaqueToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(32);
  });
});
