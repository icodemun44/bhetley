import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@nepchat/types";
import { generateOpaqueToken, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { parseDurationToMs } from "../../shared/time/duration.js";

const JWT_ALGORITHM = "HS256";
const JWT_SECRET_KEY = new TextEncoder().encode(env.JWT_SECRET);

export interface AccessTokenClaims {
  sub: string;
  participantId: string;
  role: UserRole;
}

export async function signAccessToken(claims: AccessTokenClaims): Promise<string> {
  return new SignJWT({ participantId: claims.participantId, role: claims.role })
    .setProtectedHeader({ alg: JWT_ALGORITHM })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(env.ACCESS_TOKEN_TTL)
    .sign(JWT_SECRET_KEY);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET_KEY, { algorithms: [JWT_ALGORITHM] });
    if (typeof payload.sub !== "string") return null;
    if (typeof payload.participantId !== "string") return null;
    if (typeof payload.role !== "string") return null;

    return {
      sub: payload.sub,
      participantId: payload.participantId,
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

export interface IssuedRefreshToken {
  token: string;
  tokenHash: string;
  expiresAt: Date;
}

export function issueRefreshToken(): IssuedRefreshToken {
  const token = generateOpaqueToken();
  const tokenHash = hashForLookup(token, env.HASH_SECRET);
  const expiresAt = new Date(Date.now() + parseDurationToMs(env.REFRESH_TOKEN_TTL));

  return { token, tokenHash, expiresAt };
}

export function hashRefreshToken(token: string): string {
  return hashForLookup(token, env.HASH_SECRET);
}
