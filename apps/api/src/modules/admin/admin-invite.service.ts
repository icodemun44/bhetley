import type { AdminInvite, User } from "@prisma/client";
import type { CursorPage } from "@nepchat/types";
import { UserRole } from "@nepchat/types";
import { decryptWithKey, encryptWithKey, generateOpaqueToken, hashForLookup } from "@nepchat/utils";
import { AppError } from "../../shared/errors/app-error.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";

const ADMIN_INVITE_PAGE_SIZE = 30;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function decryptEmailOrPlaceholder(encrypted: string): string {
  try {
    return decryptWithKey(encrypted, env.PII_ENCRYPTION_KEY);
  } catch {
    return "(unreadable)";
  }
}

export interface SentAdminInvite {
  invite: AdminInvite;
  token: string;
}

export async function sendAdminInvite(
  invitedByUserId: string,
  rawEmail: string,
): Promise<SentAdminInvite> {
  const email = normalizeEmail(rawEmail);
  const emailHash = hashForLookup(email, env.HASH_SECRET);

  const existing = await prisma.adminInvite.findUnique({ where: { emailHash } });
  if (existing?.acceptedAt) {
    throw AppError.conflict("This email address is already an admin");
  }

  const emailEncrypted = encryptWithKey(email, env.PII_ENCRYPTION_KEY);
  const token = generateOpaqueToken();
  const tokenHash = hashForLookup(token, env.HASH_SECRET);
  const expiresAt = new Date(Date.now() + env.ADMIN_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

  const invite = await prisma.adminInvite.upsert({
    where: { emailHash },
    create: { emailHash, emailEncrypted, tokenHash, invitedByUserId, expiresAt },
    update: {
      tokenHash,
      invitedByUserId,
      expiresAt,
      acceptedAt: null,
      acceptedByUserId: null,
      revokedAt: null,
    },
  });

  return { invite, token };
}

export async function revokeAdminInvite(inviteId: string): Promise<void> {
  const reserved = await prisma.adminInvite.updateMany({
    where: { id: inviteId, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (reserved.count === 0) {
    throw AppError.conflict("This invite can no longer be revoked");
  }
}

export interface AcceptedAdminInvite {
  invite: AdminInvite;
  user: User;
}

export async function acceptAdminInvite(
  acceptingUserId: string,
  rawToken: string,
): Promise<AcceptedAdminInvite> {
  const tokenHash = hashForLookup(rawToken, env.HASH_SECRET);
  const invite = await prisma.adminInvite.findUnique({ where: { tokenHash } });

  if (!invite) throw AppError.notFound("This invite link is invalid");
  if (invite.revokedAt) throw AppError.forbidden("This invite has been revoked");
  if (invite.acceptedAt) throw AppError.forbidden("This invite has already been accepted");
  if (invite.expiresAt < new Date()) throw AppError.forbidden("This invite has expired");

  const acceptingUser = await prisma.user.findUnique({
    where: { id: acceptingUserId },
    select: { emailHash: true },
  });
  if (!acceptingUser?.emailHash || acceptingUser.emailHash !== invite.emailHash) {
    throw AppError.forbidden(
      "Sign in with the invited email address (via Google) to accept this invite",
    );
  }

  const reserved = await prisma.adminInvite.updateMany({
    where: { id: invite.id, acceptedAt: null, revokedAt: null },
    data: { acceptedAt: new Date(), acceptedByUserId: acceptingUserId },
  });
  if (reserved.count === 0) {
    throw AppError.conflict("This invite was just used or revoked");
  }

  const user = await prisma.user.update({
    where: { id: acceptingUserId },
    data: { role: UserRole.Admin },
  });

  const resolved = await prisma.adminInvite.findUniqueOrThrow({ where: { id: invite.id } });
  return { invite: resolved, user };
}

export interface AdminInviteSummary {
  id: string;
  email: string;
  invitedByUserId: string;
  invitedByNickname: string | null;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export async function listAdminInvites(
  cursor: string | null,
): Promise<CursorPage<AdminInviteSummary>> {
  const rows = await prisma.adminInvite.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: ADMIN_INVITE_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { invitedByUser: { select: { nickname: true } } },
  });

  const hasMore = rows.length > ADMIN_INVITE_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, ADMIN_INVITE_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items = page.map((row) => ({
    id: row.id,
    email: decryptEmailOrPlaceholder(row.emailEncrypted),
    invitedByUserId: row.invitedByUserId,
    invitedByNickname: row.invitedByUser.nickname,
    expiresAt: row.expiresAt,
    acceptedAt: row.acceptedAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  }));

  return { items, nextCursor };
}
