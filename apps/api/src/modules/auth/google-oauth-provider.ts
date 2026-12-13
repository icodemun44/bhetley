import { createHash } from "node:crypto";
import { GoogleOAuthMode, env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { logger } from "../../shared/logger.js";

export interface GoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
}

export interface GoogleOAuthProvider {
  getAuthorizationUrl(state: string, redirectUri: string, mockEmail?: string): string;
  exchangeCode(code: string, redirectUri: string): Promise<GoogleProfile>;
}

const MOCK_CODE_PREFIX = "mock:";
const DEFAULT_MOCK_EMAIL = "mock-google-user@example.com";

export function buildMockAuthorizationCode(email: string): string {
  return `${MOCK_CODE_PREFIX}${email}`;
}

class MockGoogleOAuthProvider implements GoogleOAuthProvider {
  getAuthorizationUrl(state: string, redirectUri: string, mockEmail?: string): string {
    const url = new URL(redirectUri);
    url.searchParams.set("code", buildMockAuthorizationCode(mockEmail || DEFAULT_MOCK_EMAIL));
    url.searchParams.set("state", state);
    return url.toString();
  }

  async exchangeCode(code: string): Promise<GoogleProfile> {
    if (!code.startsWith(MOCK_CODE_PREFIX)) {
      throw AppError.validation("Invalid mock Google authorization code");
    }
    const email = code.slice(MOCK_CODE_PREFIX.length) || DEFAULT_MOCK_EMAIL;
    const googleId = `mock-${createHash("sha256").update(email).digest("hex").slice(0, 24)}`;

    return { googleId, email, emailVerified: true, name: null };
  }
}

const GOOGLE_AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v3/userinfo";
const GOOGLE_OAUTH_SCOPES = "openid email profile";

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

class LiveGoogleOAuthProvider implements GoogleOAuthProvider {
  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}

  getAuthorizationUrl(state: string, redirectUri: string): string {
    const url = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", GOOGLE_OAUTH_SCOPES);
    url.searchParams.set("state", state);
    url.searchParams.set("access_type", "online");
    return url.toString();
  }

  async exchangeCode(code: string, redirectUri: string): Promise<GoogleProfile> {
    const tokenResponse = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      logger.error({ status: tokenResponse.status }, "google oauth token exchange failed");
      throw new AppError(
        "PROVIDER_UNAVAILABLE",
        "Could not complete sign-in with Google. Try again",
      );
    }

    const tokenBody = (await tokenResponse.json()) as GoogleTokenResponse;
    if (!tokenBody.access_token) {
      throw new AppError(
        "PROVIDER_UNAVAILABLE",
        "Could not complete sign-in with Google. Try again",
      );
    }

    const userInfoResponse = await fetch(GOOGLE_USERINFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${tokenBody.access_token}` },
    });

    if (!userInfoResponse.ok) {
      logger.error({ status: userInfoResponse.status }, "google oauth userinfo request failed");
      throw new AppError(
        "PROVIDER_UNAVAILABLE",
        "Could not complete sign-in with Google. Try again",
      );
    }

    const profile = (await userInfoResponse.json()) as GoogleUserInfoResponse;
    if (!profile.sub || !profile.email) {
      throw new AppError(
        "PROVIDER_UNAVAILABLE",
        "Could not complete sign-in with Google. Try again",
      );
    }

    return {
      googleId: profile.sub,
      email: profile.email,
      emailVerified: profile.email_verified ?? false,
      name: profile.name ?? null,
    };
  }
}

let cachedProvider: GoogleOAuthProvider | null = null;

export function getGoogleOAuthProvider(): GoogleOAuthProvider {
  if (cachedProvider) return cachedProvider;

  cachedProvider =
    env.GOOGLE_OAUTH_MODE === GoogleOAuthMode.Live &&
    env.GOOGLE_OAUTH_CLIENT_ID &&
    env.GOOGLE_OAUTH_CLIENT_SECRET
      ? new LiveGoogleOAuthProvider(env.GOOGLE_OAUTH_CLIENT_ID, env.GOOGLE_OAUTH_CLIENT_SECRET)
      : new MockGoogleOAuthProvider();

  return cachedProvider;
}
