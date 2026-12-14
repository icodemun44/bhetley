import { env } from "../../shared/config/env.js";
import { parseDurationToMs } from "../../shared/time/duration.js";

export const ACCESS_TOKEN_COOKIE_NAME = "nc_at";
export const REFRESH_TOKEN_COOKIE_NAME = "nc_rt";
export const REFRESH_TOKEN_COOKIE_PATH = "/auth/session";

const baseCookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_CROSS_SITE || env.NODE_ENV === "production",
  sameSite: env.COOKIE_CROSS_SITE ? ("none" as const) : ("lax" as const),
};

export const accessTokenCookieOptions = {
  ...baseCookieOptions,
  maxAge: parseDurationToMs(env.ACCESS_TOKEN_TTL),
  path: "/",
};

export const refreshTokenCookieOptions = {
  ...baseCookieOptions,
  maxAge: parseDurationToMs(env.REFRESH_TOKEN_TTL),
  path: REFRESH_TOKEN_COOKIE_PATH,
};

export const clearedRefreshTokenCookieOptions = {
  ...baseCookieOptions,
  path: REFRESH_TOKEN_COOKIE_PATH,
};

export const clearedAccessTokenCookieOptions = {
  ...baseCookieOptions,
  path: "/",
};
