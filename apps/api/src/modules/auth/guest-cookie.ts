import { hashForLookup } from "@nepchat/utils";
import { timingSafeEqual } from "node:crypto";
import { env, isCrossSiteDeployment } from "../../shared/config/env.js";

export const GUEST_COOKIE_NAME = "nc_gid";
const GUEST_COOKIE_MAX_AGE_MS = 400 * 24 * 60 * 60 * 1000;

function sign(participantId: string): string {
  return hashForLookup(participantId, env.GUEST_COOKIE_SECRET);
}

export function encodeGuestCookie(participantId: string): string {
  return `${participantId}.${sign(participantId)}`;
}

export function decodeGuestCookie(cookieValue: string): string | null {
  const separatorIndex = cookieValue.lastIndexOf(".");
  if (separatorIndex === -1) return null;

  const participantId = cookieValue.slice(0, separatorIndex);
  const providedSignature = cookieValue.slice(separatorIndex + 1);
  const expectedSignature = sign(participantId);

  const expected = Buffer.from(expectedSignature);
  const provided = Buffer.from(providedSignature);
  if (expected.length !== provided.length) return null;
  if (!timingSafeEqual(expected, provided)) return null;

  return participantId;
}

const baseGuestCookieOptions = {
  httpOnly: true,
  secure: isCrossSiteDeployment || env.NODE_ENV === "production",
  sameSite: isCrossSiteDeployment ? ("none" as const) : ("lax" as const),
  path: "/",
};

export const guestCookieOptions = {
  ...baseGuestCookieOptions,
  maxAge: GUEST_COOKIE_MAX_AGE_MS,
};

export const clearedGuestCookieOptions = baseGuestCookieOptions;
