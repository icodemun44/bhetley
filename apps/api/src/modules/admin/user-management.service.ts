import type { CursorPage } from "@nepchat/types";
import { AccountStatus, UserRole } from "@nepchat/types";
import { decryptWithKey, hashForLookup, normalizeNepalPhone } from "@nepchat/utils";
import { AppError } from "../../shared/errors/app-error.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";

const USER_SEARCH_PAGE_SIZE = 30;

export interface UserSearchQuery {
  nickname?: string;
  phone?: string;
  email?: string;
  cursor: string | null;
}

export interface AdminUserSummary {
  id: string;
  nickname: string | null;
  phone: string | null;
  email: string | null;
  role: string;
  status: string;
  createdAt: Date;
}

function decryptOrNull(encrypted: string | null): string | null {
  if (!encrypted) return null;
  try {
    return decryptWithKey(encrypted, env.PII_ENCRYPTION_KEY);
  } catch {
    return null;
  }
}

export async function searchUsers(query: UserSearchQuery): Promise<CursorPage<AdminUserSummary>> {
  const where: Record<string, unknown> = {};

  if (query.nickname) {
    where.nickname = { contains: query.nickname, mode: "insensitive" };
  }
  if (query.phone) {
    where.phoneHash = hashForLookup(normalizeNepalPhone(query.phone), env.HASH_SECRET);
  }
  if (query.email) {
    where.emailHash = hashForLookup(query.email.trim().toLowerCase(), env.HASH_SECRET);
  }

  const rows = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: USER_SEARCH_PAGE_SIZE + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > USER_SEARCH_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, USER_SEARCH_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items = page.map((user) => ({
    id: user.id,
    nickname: user.nickname,
    phone: decryptOrNull(user.phoneEncrypted),
    email: decryptOrNull(user.emailEncrypted),
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  }));

  return { items, nextCursor };
}

const MUTABLE_STATUSES: readonly AccountStatus[] = [
  AccountStatus.Active,
  AccountStatus.Suspended,
  AccountStatus.Banned,
];

export async function setUserStatus(
  actingAdminUserId: string,
  actingAdminRole: UserRole,
  targetUserId: string,
  status: AccountStatus,
): Promise<AdminUserSummary> {
  if (!MUTABLE_STATUSES.includes(status)) {
    throw AppError.validation("Unsupported account status");
  }
  if (targetUserId === actingAdminUserId) {
    throw AppError.validation("You cannot change your own account status");
  }

  const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!existing) throw AppError.notFound("User not found");
  if (
    actingAdminRole !== UserRole.SuperAdmin &&
    (existing.role === UserRole.Admin || existing.role === UserRole.SuperAdmin)
  ) {
    throw AppError.forbidden("Only a super admin can change another admin's account status");
  }

  const user = await prisma.user.update({
    where: { id: targetUserId },
    data: { status },
  });

  if (status === AccountStatus.Suspended || status === AccountStatus.Banned) {
    await prisma.authSession.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  return {
    id: user.id,
    nickname: user.nickname,
    phone: decryptOrNull(user.phoneEncrypted),
    email: decryptOrNull(user.emailEncrypted),
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}
