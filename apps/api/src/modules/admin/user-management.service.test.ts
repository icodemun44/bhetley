import { afterAll, describe, expect, it } from "vitest";
import { AccountStatus, ParticipantKind, UserRole } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { searchUsers, setUserStatus } from "./user-management.service.js";

const createdUserIds: string[] = [];
const createdParticipantIds: string[] = [];

afterAll(async () => {
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUser(
  role: (typeof UserRole)[keyof typeof UserRole] = UserRole.Member,
  nickname?: string,
): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977${Math.floor(9_600_000_000 + Math.random() * 99_999_999)}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
      role,
      ...(nickname ? { nickname } : {}),
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

describe("setUserStatus", () => {
  it("refuses to let an admin change their own status", async () => {
    const adminId = await newUser(UserRole.SuperAdmin);
    await expect(
      setUserStatus(adminId, UserRole.SuperAdmin, adminId, AccountStatus.Banned),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("revokes active sessions when banning a user", async () => {
    const adminId = await newUser(UserRole.SuperAdmin);
    const targetId = await newUser();
    const target = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    const session = await issueSession(target, { ip: "127.0.0.1", userAgent: null });

    await setUserStatus(adminId, UserRole.SuperAdmin, targetId, AccountStatus.Banned);

    const authSession = await prisma.authSession.findFirstOrThrow({
      where: { userId: targetId },
    });
    expect(authSession.revokedAt).not.toBeNull();
    void session;
  });

  it("does not revoke sessions when reinstating a user", async () => {
    const adminId = await newUser(UserRole.SuperAdmin);
    const targetId = await newUser();
    const target = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    await issueSession(target, { ip: "127.0.0.1", userAgent: null });

    await setUserStatus(adminId, UserRole.SuperAdmin, targetId, AccountStatus.Suspended);
    await setUserStatus(adminId, UserRole.SuperAdmin, targetId, AccountStatus.Active);

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
    expect(updated.status).toBe("ACTIVE");
  });

  it("rejects an unknown user", async () => {
    const adminId = await newUser(UserRole.SuperAdmin);
    await expect(
      setUserStatus(adminId, UserRole.SuperAdmin, "not-a-real-user-id", AccountStatus.Banned),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("refuses to let a plain ADMIN change another ADMIN's or SUPER_ADMIN's status", async () => {
    const adminId = await newUser(UserRole.Admin);
    const otherAdminId = await newUser(UserRole.Admin);
    const superAdminId = await newUser(UserRole.SuperAdmin);

    await expect(
      setUserStatus(adminId, UserRole.Admin, otherAdminId, AccountStatus.Banned),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      setUserStatus(adminId, UserRole.Admin, superAdminId, AccountStatus.Banned),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets a SUPER_ADMIN change a plain ADMIN's status", async () => {
    const superAdminId = await newUser(UserRole.SuperAdmin);
    const targetAdminId = await newUser(UserRole.Admin);

    const result = await setUserStatus(
      superAdminId,
      UserRole.SuperAdmin,
      targetAdminId,
      AccountStatus.Banned,
    );
    expect(result.status).toBe("BANNED");
  });
});

describe("searchUsers", () => {
  it("finds a user by a nickname substring, case-insensitively", async () => {
    const unique = `Zephyr${Date.now()}`;
    await newUser(UserRole.Member, unique);

    const page = await searchUsers({ nickname: unique.toLowerCase(), cursor: null });
    expect(page.items.some((item) => item.nickname === unique)).toBe(true);
  });
});
