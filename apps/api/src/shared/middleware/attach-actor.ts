import type { RequestHandler } from "express";
import { ParticipantKind } from "@nepchat/types";
import { verifyAccessToken } from "../../modules/auth/tokens.js";
import {
  GUEST_COOKIE_NAME,
  decodeGuestCookie,
  encodeGuestCookie,
  guestCookieOptions,
} from "../../modules/auth/guest-cookie.js";
import { createGuestParticipant } from "../../modules/auth/guest.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../../modules/auth/session-cookies.js";
import { guestCreationPerIpLimiter } from "./guest-creation-limiter.js";

export const attachActor: RequestHandler = async (req, res, next) => {
  try {
    const accessToken: unknown = req.cookies?.[ACCESS_TOKEN_COOKIE_NAME];
    if (typeof accessToken === "string") {
      const claims = await verifyAccessToken(accessToken);
      if (claims) {
        req.actor = {
          participantId: claims.participantId,
          kind: ParticipantKind.User,
          userId: claims.sub,
          role: claims.role,
        };
        next();
        return;
      }
    }

    const guestCookieValue: unknown = req.cookies?.[GUEST_COOKIE_NAME];
    const decodedParticipantId =
      typeof guestCookieValue === "string" ? decodeGuestCookie(guestCookieValue) : null;

    if (decodedParticipantId) {
      req.actor = {
        participantId: decodedParticipantId,
        kind: ParticipantKind.Guest,
        userId: null,
        role: null,
      };
      next();
      return;
    }

    const ip = req.ip ?? "unknown";
    if (!guestCreationPerIpLimiter.consume(ip).allowed) {
      next();
      return;
    }

    const participant = await createGuestParticipant(ip);
    res.cookie(GUEST_COOKIE_NAME, encodeGuestCookie(participant.id), guestCookieOptions);
    req.actor = {
      participantId: participant.id,
      kind: ParticipantKind.Guest,
      userId: null,
      role: null,
    };
    next();
  } catch (error) {
    next(error);
  }
};
