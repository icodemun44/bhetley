import type { User } from "@prisma/client";
import { hashForLookup } from "@nepchat/utils";
import { AppError } from "../../shared/errors/app-error.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { hashRefreshToken, issueRefreshToken, signAccessToken } from "./tokens.js";

export interface IssuedSession {
  user: User;
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

export interface DeviceContext {
  ip: string;
  userAgent: string | null;
}

export async function issueSession(user: User, device: DeviceContext): Promise<IssuedSession> {
  const accessToken = await signAccessToken({
    sub: user.id,
    participantId: user.participantId,
    role: user.role,
  });
  const refresh = issueRefreshToken();

  await prisma.authSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: refresh.tokenHash,
      userAgent: device.userAgent,
      ipHash: hashForLookup(device.ip, env.HASH_SECRET),
      expiresAt: refresh.expiresAt,
    },
  });

  return {
    user,
    accessToken,
    refreshToken: refresh.token,
    refreshTokenExpiresAt: refresh.expiresAt,
  };
}

export async function refreshSession(
  refreshToken: string,
  device: DeviceContext,
): Promise<IssuedSession> {
  const tokenHash = hashRefreshToken(refreshToken);
  const session = await prisma.authSession.findUnique({
    where: { refreshTokenHash: tokenHash },
    include: { user: true },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    throw AppError.unauthorized("Your session has expired. Sign in again");
  }

  await prisma.authSession.update({
    where: { id: session.id },
    data: { revokedAt: new Date() },
  });

  return issueSession(session.user, device);
}

export async function revokeSession(refreshToken: string): Promise<void> {
  const tokenHash = hashRefreshToken(refreshToken);
  await prisma.authSession.updateMany({
    where: { refreshTokenHash: tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
