import { describe, expect, it } from "vitest";
import { decodeGuestCookie, encodeGuestCookie } from "./guest-cookie.js";

describe("guest cookie signing", () => {
  it("round-trips a participant id", () => {
    const cookie = encodeGuestCookie("participant_abc123");
    expect(decodeGuestCookie(cookie)).toBe("participant_abc123");
  });

  it("rejects a tampered participant id", () => {
    const cookie = encodeGuestCookie("participant_abc123");
    const [, signature] = cookie.split(".");
    const tampered = `participant_XXXXXX.${signature}`;

    expect(decodeGuestCookie(tampered)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const cookie = encodeGuestCookie("participant_abc123");
    const tampered = `${cookie}deadbeef`;

    expect(decodeGuestCookie(tampered)).toBeNull();
  });

  it("rejects a value with no signature", () => {
    expect(decodeGuestCookie("no-dot-here")).toBeNull();
  });

  it("cannot be forged without the secret", () => {
    const forged = `participant_someone_elses.0000000000000000000000000000000000000000000000000000000000000000`;
    expect(decodeGuestCookie(forged)).toBeNull();
  });
});
