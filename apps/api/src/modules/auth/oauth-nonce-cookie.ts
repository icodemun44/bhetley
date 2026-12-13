import { env } from "../../shared/config/env.js";

export const OAUTH_NONCE_COOKIE_NAME = "nc_oauth_nonce";
const OAUTH_NONCE_MAX_AGE_MS = 10 * 60 * 1000;

const baseOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/auth/google",
};

export const oauthNonceCookieOptions = {
  ...baseOptions,
  maxAge: OAUTH_NONCE_MAX_AGE_MS,
};

export const clearedOauthNonceCookieOptions = baseOptions;
