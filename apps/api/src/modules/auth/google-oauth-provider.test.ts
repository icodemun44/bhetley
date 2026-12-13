import { describe, expect, it } from "vitest";
import { buildMockAuthorizationCode, getGoogleOAuthProvider } from "./google-oauth-provider.js";

describe("mock Google OAuth provider", () => {
  it("builds an authorization url that redirects straight to the callback with a mock code", () => {
    const provider = getGoogleOAuthProvider();
    const url = provider.getAuthorizationUrl(
      "some-state",
      "http://localhost:4000/auth/google/callback",
      "someone@example.com",
    );

    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe("http://localhost:4000/auth/google/callback");
    expect(parsed.searchParams.get("state")).toBe("some-state");
    expect(parsed.searchParams.get("code")).toBe(buildMockAuthorizationCode("someone@example.com"));
  });

  it("exchanges a mock code back into a deterministic profile matching the requested email", async () => {
    const provider = getGoogleOAuthProvider();
    const code = buildMockAuthorizationCode("someone@example.com");

    const profile = await provider.exchangeCode(code, "http://localhost:4000/auth/google/callback");

    expect(profile.email).toBe("someone@example.com");
    expect(profile.emailVerified).toBe(true);
    expect(profile.googleId).toMatch(/^mock-[a-f0-9]{24}$/);
  });

  it("produces the same googleId for the same email across separate exchanges", async () => {
    const provider = getGoogleOAuthProvider();
    const first = await provider.exchangeCode(
      buildMockAuthorizationCode("stable@example.com"),
      "http://localhost:4000/auth/google/callback",
    );
    const second = await provider.exchangeCode(
      buildMockAuthorizationCode("stable@example.com"),
      "http://localhost:4000/auth/google/callback",
    );

    expect(first.googleId).toBe(second.googleId);
  });

  it("rejects a code that isn't a mock code", async () => {
    const provider = getGoogleOAuthProvider();
    await expect(
      provider.exchangeCode("not-a-mock-code", "http://localhost:4000/auth/google/callback"),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});
