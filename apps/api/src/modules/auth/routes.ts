import { Router } from "express";
import { z } from "zod";
import { ParticipantKind } from "@nepchat/types";
import { normalizeNepalPhone } from "@nepchat/utils";
import { OtpProvider, env, isProduction } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { prisma } from "../../shared/prisma/client.js";
import { verifyTurnstileToken } from "./turnstile.js";
import { sendOtpSchema, verifyOtpSchema } from "./schemas.js";
import { sendOtp, verifyOtp } from "./otp.service.js";
import { getLastMockOtpCode } from "./otp-provider.js";
import {
  issueSession,
  refreshSession,
  revokeSession,
  type DeviceContext,
} from "./session.service.js";
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
  accessTokenCookieOptions,
  clearedAccessTokenCookieOptions,
  clearedRefreshTokenCookieOptions,
  refreshTokenCookieOptions,
} from "./session-cookies.js";

export const authRouter: Router = Router();

function deviceContextFrom(req: {
  ip: string | undefined;
  headers: Record<string, unknown>;
}): DeviceContext {
  const userAgent = req.headers["user-agent"];
  return {
    ip: req.ip ?? "unknown",
    userAgent: typeof userAgent === "string" ? userAgent : null,
  };
}

authRouter.post("/auth/otp/send", async (req, res, next) => {
  try {
    const input = sendOtpSchema.parse(req.body);
    const ip = req.ip ?? "unknown";

    const turnstileOk = await verifyTurnstileToken(input.turnstileToken, ip);
    if (!turnstileOk) throw AppError.validation("Verification challenge failed. Try again");

    await sendOtp(input.phone, ip);
    sendData(res, { sent: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/auth/otp/verify", async (req, res, next) => {
  try {
    if (!req.actor) {
      throw AppError.rateLimited("Too many requests from this network. Try again later");
    }
    if (req.actor.kind !== ParticipantKind.Guest) {
      throw AppError.validation("You're already signed in");
    }

    const input = verifyOtpSchema.parse(req.body);
    const user = await verifyOtp({
      phone: input.phone,
      code: input.code,
      guestParticipantId: req.actor.participantId,
      ...(input.tosAccepted !== undefined ? { tosAccepted: input.tosAccepted } : {}),
      ...(input.ageAttested !== undefined ? { ageAttested: input.ageAttested } : {}),
    });

    const session = await issueSession(user, deviceContextFrom(req));

    res.cookie(ACCESS_TOKEN_COOKIE_NAME, session.accessToken, accessTokenCookieOptions);
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, session.refreshToken, refreshTokenCookieOptions);

    sendData(res, {
      user: {
        id: user.id,
        role: user.role,
        nickname: user.nickname,
        languagePref: user.languagePref,
      },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/auth/session/refresh", async (req, res, next) => {
  try {
    const refreshToken: unknown = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (typeof refreshToken !== "string") throw AppError.unauthorized();

    const session = await refreshSession(refreshToken, deviceContextFrom(req));

    res.cookie(ACCESS_TOKEN_COOKIE_NAME, session.accessToken, accessTokenCookieOptions);
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, session.refreshToken, refreshTokenCookieOptions);

    sendData(res, { refreshed: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/auth/session/logout", async (req, res, next) => {
  try {
    const refreshToken: unknown = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (typeof refreshToken === "string") await revokeSession(refreshToken);

    res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, clearedAccessTokenCookieOptions);
    res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, clearedRefreshTokenCookieOptions);

    sendData(res, { loggedOut: true });
  } catch (error) {
    next(error);
  }
});

if (!isProduction && env.OTP_PROVIDER === OtpProvider.Mock) {
  authRouter.get("/auth/otp/debug-code", (req, res, next) => {
    try {
      const phone = z.string().parse(req.query.phone);
      const code = getLastMockOtpCode(normalizeNepalPhone(phone)) ?? null;
      sendData(res, { code });
    } catch (error) {
      next(error);
    }
  });
}

authRouter.get("/auth/me", async (req, res, next) => {
  try {
    if (req.actor?.kind !== ParticipantKind.User || !req.actor.userId) {
      sendData(res, { kind: ParticipantKind.Guest, user: null });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: req.actor.userId } });
    if (!user) {
      sendData(res, { kind: ParticipantKind.Guest, user: null });
      return;
    }

    sendData(res, {
      kind: ParticipantKind.User,
      user: {
        id: user.id,
        role: user.role,
        nickname: user.nickname,
        languagePref: user.languagePref,
      },
    });
  } catch (error) {
    next(error);
  }
});
