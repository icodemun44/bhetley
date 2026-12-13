import { Router, type Response } from "express";
import { z } from "zod";
import { ParticipantKind } from "@nepchat/types";
import { constantTimeEqual, normalizeNepalPhone } from "@nepchat/utils";
import { OtpProvider, env, isProduction } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { logger } from "../../shared/logger.js";
import { sendData } from "../../shared/http/respond.js";
import { prisma } from "../../shared/prisma/client.js";
import { resolveRequestCountryCode } from "../../shared/geo/resolve-country.js";
import { verifyTurnstileToken } from "./turnstile.js";
import {
  googleCallbackQuerySchema,
  googleStartQuerySchema,
  sendOtpSchema,
  verifyOtpSchema,
} from "./schemas.js";
import { sendOtp, verifyOtp } from "./otp.service.js";
import { getLastMockOtpCode } from "./otp-provider.js";
import { getGoogleOAuthProvider } from "./google-oauth-provider.js";
import { findOrCreateUserFromGoogle } from "./google-oauth.service.js";
import { createOAuthNonce, decodeOAuthState, encodeOAuthState } from "./oauth-state.js";
import {
  OAUTH_NONCE_COOKIE_NAME,
  clearedOauthNonceCookieOptions,
  oauthNonceCookieOptions,
} from "./oauth-nonce-cookie.js";
import { googleOAuthPerIpLimiter } from "./google-oauth-rate-limits.js";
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

function googleRedirectUri(): string {
  return `${env.API_BASE_URL}/auth/google/callback`;
}

function redirectToLoginWithError(res: Response): void {
  res.redirect(`${env.WEB_APP_URL}/login?oauthError=1`);
}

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
      signupCountryCode: resolveRequestCountryCode(req.headers),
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

authRouter.get("/auth/google/start", async (req, res, next) => {
  try {
    const ip = req.ip ?? "unknown";
    if (!googleOAuthPerIpLimiter.consume(ip).allowed) {
      throw AppError.rateLimited("Too many sign-in attempts from this network. Try again later");
    }

    if (!req.actor) {
      throw AppError.rateLimited("Too many requests from this network. Try again later");
    }
    if (req.actor.kind !== ParticipantKind.Guest) {
      throw AppError.validation("You're already signed in");
    }

    const query = googleStartQuerySchema.parse(req.query);
    if (!query.tosAccepted || !query.ageAttested) {
      throw AppError.validation("Accept the Terms of Service and confirm your age to continue");
    }

    const nonce = createOAuthNonce();
    const state = encodeOAuthState({
      nonce,
      guestParticipantId: req.actor.participantId,
      tosAccepted: query.tosAccepted,
      ageAttested: query.ageAttested,
    });

    res.cookie(OAUTH_NONCE_COOKIE_NAME, nonce, oauthNonceCookieOptions);

    const authorizationUrl = getGoogleOAuthProvider().getAuthorizationUrl(
      state,
      googleRedirectUri(),
      query.mockEmail,
    );
    res.redirect(authorizationUrl);
  } catch (error) {
    next(error);
  }
});

authRouter.get("/auth/google/callback", async (req, res) => {
  try {
    const ip = req.ip ?? "unknown";
    if (!googleOAuthPerIpLimiter.consume(ip).allowed) {
      redirectToLoginWithError(res);
      return;
    }

    const query = googleCallbackQuerySchema.parse(req.query);
    const statePayload = decodeOAuthState(query.state);
    if (!statePayload) {
      redirectToLoginWithError(res);
      return;
    }

    const nonceCookie: unknown = req.cookies?.[OAUTH_NONCE_COOKIE_NAME];
    res.clearCookie(OAUTH_NONCE_COOKIE_NAME, clearedOauthNonceCookieOptions);
    if (typeof nonceCookie !== "string" || !constantTimeEqual(nonceCookie, statePayload.nonce)) {
      redirectToLoginWithError(res);
      return;
    }

    if (
      !req.actor ||
      req.actor.kind !== ParticipantKind.Guest ||
      req.actor.participantId !== statePayload.guestParticipantId
    ) {
      redirectToLoginWithError(res);
      return;
    }

    if (!statePayload.tosAccepted || !statePayload.ageAttested) {
      redirectToLoginWithError(res);
      return;
    }

    const profile = await getGoogleOAuthProvider().exchangeCode(query.code, googleRedirectUri());
    const signupCountryCode = resolveRequestCountryCode(req.headers);
    const user = await findOrCreateUserFromGoogle(
      profile,
      statePayload.guestParticipantId,
      signupCountryCode,
    );

    const session = await issueSession(user, deviceContextFrom(req));
    res.cookie(ACCESS_TOKEN_COOKIE_NAME, session.accessToken, accessTokenCookieOptions);
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, session.refreshToken, refreshTokenCookieOptions);

    res.redirect(env.WEB_APP_URL);
  } catch (error) {
    logger.error({ err: error }, "google oauth callback failed");
    redirectToLoginWithError(res);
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
