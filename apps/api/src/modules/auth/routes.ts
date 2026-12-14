import { Router, type Response } from "express";
import { OAuthReturnApp, ParticipantKind } from "@bhetly/types";
import { constantTimeEqual } from "@bhetly/utils";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { logger } from "../../shared/logger.js";
import { sendData } from "../../shared/http/respond.js";
import { prisma } from "../../shared/prisma/client.js";
import { resolveRequestCountryCode } from "../../shared/geo/resolve-country.js";
import { requireAuth } from "../../shared/middleware/require-auth.js";
import {
  googleCallbackQuerySchema,
  googleStartQuerySchema,
  sessionExchangeSchema,
  updateProfileSchema,
} from "./schemas.js";
import { createExchangeCode, redeemExchangeCode } from "./session-exchange.js";
import { getGoogleOAuthProvider } from "./google-oauth-provider.js";
import { findOrCreateUserFromGoogle } from "./google-oauth.service.js";
import { updateProfile } from "./profile.service.js";
import { updateProfileLimiter } from "./profile-rate-limits.js";
import { createOAuthNonce, decodeOAuthState, encodeOAuthState } from "./oauth-state.js";
import {
  OAUTH_NONCE_COOKIE_NAME,
  clearedOauthNonceCookieOptions,
  oauthNonceCookieOptions,
} from "./oauth-nonce-cookie.js";
import { GUEST_COOKIE_NAME, clearedGuestCookieOptions } from "./guest-cookie.js";
import { googleOAuthPerIpLimiter } from "./google-oauth-rate-limits.js";
import { sessionActionLimiter } from "./session-rate-limits.js";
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

function destinationAppUrl(returnApp: OAuthReturnApp | undefined): string {
  return returnApp === OAuthReturnApp.Admin ? env.ADMIN_APP_URL : env.WEB_APP_URL;
}

function redirectToLoginWithError(res: Response, returnApp?: OAuthReturnApp): void {
  const path = returnApp === OAuthReturnApp.Admin ? "/?oauthError=1" : "/login?oauthError=1";
  res.redirect(`${destinationAppUrl(returnApp)}${path}`);
}

export function deviceContextFrom(req: {
  ip: string | undefined;
  headers: Record<string, unknown>;
}): DeviceContext {
  const userAgent = req.headers["user-agent"];
  return {
    ip: req.ip ?? "unknown",
    userAgent: typeof userAgent === "string" ? userAgent : null,
  };
}

authRouter.get("/auth/google/start", async (req, res) => {
  let returnApp: OAuthReturnApp | undefined;
  try {
    const ip = req.ip ?? "unknown";
    if (!googleOAuthPerIpLimiter.consume(ip).allowed) {
      redirectToLoginWithError(res, returnApp);
      return;
    }

    const query = googleStartQuerySchema.parse(req.query);
    returnApp = query.returnApp;

    if (!req.actor) {
      redirectToLoginWithError(res, returnApp);
      return;
    }
    if (req.actor.kind !== ParticipantKind.Guest) {
      res.redirect(destinationAppUrl(returnApp));
      return;
    }

    if (!query.tosAccepted) {
      redirectToLoginWithError(res, returnApp);
      return;
    }

    const nonce = createOAuthNonce();
    const state = encodeOAuthState({
      nonce,
      guestParticipantId: req.actor.participantId,
      tosAccepted: query.tosAccepted,
      ...(query.returnTo ? { returnTo: query.returnTo } : {}),
      ...(query.returnApp ? { returnApp: query.returnApp } : {}),
      ...(query.ref ? { referralCode: query.ref } : {}),
    });

    res.cookie(OAUTH_NONCE_COOKIE_NAME, nonce, oauthNonceCookieOptions);

    const authorizationUrl = getGoogleOAuthProvider().getAuthorizationUrl(
      state,
      googleRedirectUri(),
      query.mockEmail,
    );
    res.redirect(authorizationUrl);
  } catch (error) {
    logger.error({ err: error }, "google oauth start failed");
    redirectToLoginWithError(res, returnApp);
  }
});

authRouter.get("/auth/google/callback", async (req, res) => {
  let returnApp: OAuthReturnApp | undefined;
  try {
    const ip = req.ip ?? "unknown";
    if (!googleOAuthPerIpLimiter.consume(ip).allowed) {
      redirectToLoginWithError(res, returnApp);
      return;
    }

    const query = googleCallbackQuerySchema.parse(req.query);
    const statePayload = decodeOAuthState(query.state);
    if (!statePayload) {
      redirectToLoginWithError(res, returnApp);
      return;
    }
    returnApp = statePayload.returnApp;

    const nonceCookie: unknown = req.cookies?.[OAUTH_NONCE_COOKIE_NAME];
    res.clearCookie(OAUTH_NONCE_COOKIE_NAME, clearedOauthNonceCookieOptions);
    if (typeof nonceCookie !== "string" || !constantTimeEqual(nonceCookie, statePayload.nonce)) {
      redirectToLoginWithError(res, returnApp);
      return;
    }

    if (
      !req.actor ||
      req.actor.kind !== ParticipantKind.Guest ||
      req.actor.participantId !== statePayload.guestParticipantId
    ) {
      redirectToLoginWithError(res, returnApp);
      return;
    }

    if (!statePayload.tosAccepted) {
      redirectToLoginWithError(res, returnApp);
      return;
    }

    const profile = await getGoogleOAuthProvider().exchangeCode(query.code, googleRedirectUri());
    const signupCountryCode = resolveRequestCountryCode(req.headers);
    const user = await findOrCreateUserFromGoogle(
      profile,
      statePayload.guestParticipantId,
      signupCountryCode,
      statePayload.referralCode ?? null,
    );

    const session = await issueSession(user, deviceContextFrom(req));
    res.clearCookie(GUEST_COOKIE_NAME, clearedGuestCookieOptions);

    const returnTo =
      returnApp !== OAuthReturnApp.Admin &&
      statePayload.returnTo &&
      statePayload.returnTo.startsWith("/")
        ? statePayload.returnTo
        : "";

    if (returnApp === OAuthReturnApp.Admin) {
      const exchangeCode = createExchangeCode(session.accessToken, session.refreshToken);
      res.redirect(
        `${destinationAppUrl(returnApp)}${returnTo}?exchange=${encodeURIComponent(exchangeCode)}`,
      );
      return;
    }

    res.cookie(ACCESS_TOKEN_COOKIE_NAME, session.accessToken, accessTokenCookieOptions);
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, session.refreshToken, refreshTokenCookieOptions);
    res.redirect(`${destinationAppUrl(returnApp)}${returnTo}`);
  } catch (error) {
    logger.error({ err: error }, "google oauth callback failed");
    redirectToLoginWithError(res, returnApp);
  }
});

authRouter.post("/auth/session/exchange", async (req, res, next) => {
  try {
    const ip = req.ip ?? "unknown";
    if (!sessionActionLimiter.consume(ip).allowed) throw AppError.rateLimited();

    const body = sessionExchangeSchema.parse(req.body ?? {});
    const redeemed = redeemExchangeCode(body.code);
    if (!redeemed) throw AppError.unauthorized();

    res.cookie(ACCESS_TOKEN_COOKIE_NAME, redeemed.accessToken, accessTokenCookieOptions);
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, redeemed.refreshToken, refreshTokenCookieOptions);
    res.clearCookie(GUEST_COOKIE_NAME, clearedGuestCookieOptions);
    sendData(res, { exchanged: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/auth/session/refresh", async (req, res, next) => {
  try {
    const refreshToken: unknown = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (typeof refreshToken !== "string") throw AppError.unauthorized();

    const ip = req.ip ?? "unknown";
    if (!sessionActionLimiter.consume(ip).allowed) throw AppError.rateLimited();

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
    const ip = req.ip ?? "unknown";
    if (!sessionActionLimiter.consume(ip).allowed) throw AppError.rateLimited();

    const refreshToken: unknown = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    if (typeof refreshToken === "string") await revokeSession(refreshToken);

    res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, clearedAccessTokenCookieOptions);
    res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, clearedRefreshTokenCookieOptions);
    res.clearCookie(GUEST_COOKIE_NAME, clearedGuestCookieOptions);

    sendData(res, { loggedOut: true });
  } catch (error) {
    next(error);
  }
});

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
        allowFollow: user.allowFollow,
      },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.patch("/auth/me", requireAuth, async (req, res, next) => {
  try {
    const userId = req.actor?.userId;
    if (!userId) throw AppError.unauthorized();
    if (!updateProfileLimiter.consume(userId).allowed) throw AppError.rateLimited();

    const input = updateProfileSchema.parse(req.body);
    const user = await updateProfile(userId, input);

    sendData(res, {
      kind: ParticipantKind.User,
      user: {
        id: user.id,
        role: user.role,
        nickname: user.nickname,
        languagePref: user.languagePref,
        allowFollow: user.allowFollow,
      },
    });
  } catch (error) {
    next(error);
  }
});
