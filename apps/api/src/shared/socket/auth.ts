import { parseCookie as parseCookieHeader } from "cookie";
import { ParticipantKind } from "@nepchat/types";
import type { RequestActor } from "../middleware/require-auth.js";
import { verifyAccessToken } from "../../modules/auth/tokens.js";
import { GUEST_COOKIE_NAME, decodeGuestCookie } from "../../modules/auth/guest-cookie.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../../modules/auth/session-cookies.js";

export async function resolveSocketActor(
  cookieHeader: string | undefined,
): Promise<RequestActor | null> {
  const cookies = cookieHeader ? parseCookieHeader(cookieHeader) : {};

  const accessToken = cookies[ACCESS_TOKEN_COOKIE_NAME];
  if (typeof accessToken === "string") {
    const claims = await verifyAccessToken(accessToken);
    if (claims) {
      return {
        participantId: claims.participantId,
        kind: ParticipantKind.User,
        userId: claims.sub,
        role: claims.role,
      };
    }
  }

  const guestCookieValue = cookies[GUEST_COOKIE_NAME];
  const participantId =
    typeof guestCookieValue === "string" ? decodeGuestCookie(guestCookieValue) : null;
  if (participantId) {
    return {
      participantId,
      kind: ParticipantKind.Guest,
      userId: null,
      role: null,
    };
  }

  return null;
}
