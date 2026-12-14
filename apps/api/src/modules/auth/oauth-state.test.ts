import { describe, expect, it } from "vitest";
import { OAuthReturnApp } from "@bhetly/types";
import { createOAuthNonce, decodeOAuthState, encodeOAuthState } from "./oauth-state.js";

describe("OAuth state encode/decode", () => {
  it("round-trips a payload it signed itself", () => {
    const payload = {
      nonce: createOAuthNonce(),
      guestParticipantId: "participant-1",
      tosAccepted: true,
    };
    const encoded = encodeOAuthState(payload);
    expect(decodeOAuthState(encoded)).toEqual(payload);
  });

  it("rejects a tampered payload even with the original signature", () => {
    const payload = {
      nonce: createOAuthNonce(),
      guestParticipantId: "participant-1",
      tosAccepted: false,
    };
    const encoded = encodeOAuthState(payload);
    const [body, signature] = encoded.split(".");
    const tamperedBody = Buffer.from(JSON.stringify({ ...payload, tosAccepted: true })).toString(
      "base64url",
    );

    expect(decodeOAuthState(`${tamperedBody}.${signature}`)).toBeNull();
    expect(body).toBeDefined();
  });

  it("rejects garbage input", () => {
    expect(decodeOAuthState("not-a-valid-state-token")).toBeNull();
    expect(decodeOAuthState("")).toBeNull();
  });

  it("round-trips an admin returnApp", () => {
    const payload = {
      nonce: createOAuthNonce(),
      guestParticipantId: "participant-1",
      tosAccepted: true,
      returnApp: OAuthReturnApp.Admin,
    };
    const encoded = encodeOAuthState(payload);
    expect(decodeOAuthState(encoded)).toEqual(payload);
  });

  it("round-trips a referral code", () => {
    const payload = {
      nonce: createOAuthNonce(),
      guestParticipantId: "participant-1",
      tosAccepted: true,
      referralCode: "23456789",
    };
    const encoded = encodeOAuthState(payload);
    expect(decodeOAuthState(encoded)).toEqual(payload);
  });

  it("rejects a malformed referral code even if validly signed", () => {
    const encoded = encodeOAuthState({
      nonce: createOAuthNonce(),
      guestParticipantId: "participant-1",
      tosAccepted: true,
    });
    const [, signature] = encoded.split(".");
    const badBody = Buffer.from(
      JSON.stringify({
        nonce: "n",
        guestParticipantId: "participant-1",
        tosAccepted: true,
        referralCode: "not-valid!",
      }),
    ).toString("base64url");

    expect(decodeOAuthState(`${badBody}.${signature}`)).toBeNull();
  });

  it("rejects a payload missing required fields even if validly signed", () => {
    const encoded = encodeOAuthState({
      nonce: "n",
      guestParticipantId: "p",
      tosAccepted: true,
    });
    const [, signature] = encoded.split(".");
    const incompleteBody = Buffer.from(JSON.stringify({ nonce: "n" })).toString("base64url");

    expect(decodeOAuthState(`${incompleteBody}.${signature}`)).toBeNull();
  });
});
