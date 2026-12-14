import { randomUUID } from "node:crypto";
import { z } from "zod";
import { OAuthReturnApp } from "@bhetly/types";
import { signHmacSha256, verifyHmacSha256 } from "@bhetly/utils";
import { env } from "../../shared/config/env.js";
import { REFERRAL_CODE_PATTERN } from "../referrals/constants.js";

const oauthStatePayloadSchema = z.object({
  nonce: z.string().min(1),
  guestParticipantId: z.string().min(1),
  tosAccepted: z.boolean(),
  returnTo: z.string().optional(),
  returnApp: z.enum([OAuthReturnApp.Web, OAuthReturnApp.Admin]).optional(),
  referralCode: z.string().regex(REFERRAL_CODE_PATTERN).optional(),
});

export type OAuthStatePayload = z.infer<typeof oauthStatePayloadSchema>;

export function createOAuthNonce(): string {
  return randomUUID();
}

export function encodeOAuthState(payload: OAuthStatePayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signHmacSha256(encoded, env.OAUTH_STATE_SIGNING_SECRET);
  return `${encoded}.${signature}`;
}

export function decodeOAuthState(value: string): OAuthStatePayload | null {
  const separatorIndex = value.lastIndexOf(".");
  if (separatorIndex === -1) return null;

  const encoded = value.slice(0, separatorIndex);
  const signature = value.slice(separatorIndex + 1);
  if (!verifyHmacSha256(encoded, signature, env.OAUTH_STATE_SIGNING_SECRET)) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    const result = oauthStatePayloadSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
