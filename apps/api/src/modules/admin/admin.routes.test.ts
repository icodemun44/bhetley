import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ParticipantKind, UserRole } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

afterAll(async () => {
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
  await prisma.adminInvite.deleteMany({ where: { invitedByUserId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUserWithRole(role: (typeof UserRole)[keyof typeof UserRole]): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-${role}-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
      role,
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

async function cookieFor(userId: string): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  return `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`;
}

async function newUserWithEmail(email: string): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      emailHash: hashForLookup(email, env.HASH_SECRET),
      emailEncrypted: encryptWithKey(email, env.PII_ENCRYPTION_KEY),
      role: UserRole.Member,
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

describe("POST /admin/invites", () => {
  it("rejects a plain ADMIN (invite-sending is superadmin-only)", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const cookie = await cookieFor(adminId);

    const response = await request(app)
      .post("/admin/invites")
      .set("Cookie", cookie)
      .send({ email: "teammate@example.com" });

    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("lets a SUPER_ADMIN send an invite and writes an audit row", async () => {
    const superAdminId = await newUserWithRole(UserRole.SuperAdmin);
    const cookie = await cookieFor(superAdminId);

    const response = await request(app)
      .post("/admin/invites")
      .set("Cookie", cookie)
      .send({ email: `teammate-${Date.now()}@example.com` });

    expect(response.status).toBe(201);
    expect(response.body.data.inviteUrl).toContain("/admin-invite?token=");

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: superAdminId, action: "ADMIN_INVITE_SENT" },
    });
    expect(auditRow).not.toBeNull();
  });
});

describe("POST /admin/invites/accept", () => {
  it("reissues the session so the promoted admin can immediately use admin routes, not just after the old token expires", async () => {
    const superAdminId = await newUserWithRole(UserRole.SuperAdmin);
    const superAdminCookie = await cookieFor(superAdminId);

    const email = `promoted-${Date.now()}@example.com`;
    const sendResponse = await request(app)
      .post("/admin/invites")
      .set("Cookie", superAdminCookie)
      .send({ email });
    const token = new URL(sendResponse.body.data.inviteUrl).searchParams.get("token");

    const inviteeId = await newUserWithEmail(email);
    const inviteeCookie = await cookieFor(inviteeId);

    const preAcceptResponse = await request(app).get("/admin/users").set("Cookie", inviteeCookie);
    expect(preAcceptResponse.body.error.code).toBe("FORBIDDEN");

    const acceptResponse = await request(app)
      .post("/admin/invites/accept")
      .set("Cookie", inviteeCookie)
      .send({ token });
    expect(acceptResponse.status).toBe(200);

    const setCookieHeader = acceptResponse.headers["set-cookie"];
    const newAccessTokenCookie = (
      Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader]
    ).find((value) => value.startsWith(`${ACCESS_TOKEN_COOKIE_NAME}=`));
    expect(newAccessTokenCookie).toBeDefined();

    const postAcceptResponse = await request(app)
      .get("/admin/users")
      .set("Cookie", newAccessTokenCookie ?? "");
    expect(postAcceptResponse.status).toBe(200);
  });
});

describe("admin read endpoints", () => {
  it("rejects a member on /admin/reports, /admin/users, /admin/payments, /admin/audit-log", async () => {
    const memberId = await newUserWithRole(UserRole.Member);
    const cookie = await cookieFor(memberId);

    for (const path of [
      "/admin/reports",
      "/admin/users",
      "/admin/payments",
      "/admin/audit-log",
      "/admin/moderation-events",
    ]) {
      const response = await request(app).get(path).set("Cookie", cookie);
      expect(response.body.error.code).toBe("FORBIDDEN");
    }
  });

  it("allows a plain ADMIN to read reports, users, payments, the audit log, and moderation events", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const cookie = await cookieFor(adminId);

    for (const path of [
      "/admin/reports",
      "/admin/users",
      "/admin/payments",
      "/admin/audit-log",
      "/admin/moderation-events",
    ]) {
      const response = await request(app).get(path).set("Cookie", cookie);
      expect(response.status).toBe(200);
    }
  });
});

describe("PATCH /admin/users/:userId/status", () => {
  it("refuses to let an admin ban themselves", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const cookie = await cookieFor(adminId);

    const response = await request(app)
      .patch(`/admin/users/${adminId}/status`)
      .set("Cookie", cookie)
      .send({ status: "BANNED" });

    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("bans another user and writes an audit row", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const targetId = await newUserWithRole(UserRole.Member);
    const cookie = await cookieFor(adminId);

    const response = await request(app)
      .patch(`/admin/users/${targetId}/status`)
      .set("Cookie", cookie)
      .send({ status: "BANNED" });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("BANNED");

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "USER_BANNED", targetId },
    });
    expect(auditRow).not.toBeNull();
  });

  it("refuses to let a plain ADMIN ban another ADMIN or a SUPER_ADMIN", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const otherAdminId = await newUserWithRole(UserRole.Admin);
    const superAdminId = await newUserWithRole(UserRole.SuperAdmin);
    const cookie = await cookieFor(adminId);

    const againstAdmin = await request(app)
      .patch(`/admin/users/${otherAdminId}/status`)
      .set("Cookie", cookie)
      .send({ status: "BANNED" });
    expect(againstAdmin.body.error.code).toBe("FORBIDDEN");

    const againstSuperAdmin = await request(app)
      .patch(`/admin/users/${superAdminId}/status`)
      .set("Cookie", cookie)
      .send({ status: "BANNED" });
    expect(againstSuperAdmin.body.error.code).toBe("FORBIDDEN");

    const stillActive = await prisma.user.findUniqueOrThrow({ where: { id: superAdminId } });
    expect(stillActive.status).toBe("ACTIVE");
  });

  it("lets a SUPER_ADMIN ban a plain ADMIN", async () => {
    const superAdminId = await newUserWithRole(UserRole.SuperAdmin);
    const targetAdminId = await newUserWithRole(UserRole.Admin);
    const cookie = await cookieFor(superAdminId);

    const response = await request(app)
      .patch(`/admin/users/${targetAdminId}/status`)
      .set("Cookie", cookie)
      .send({ status: "BANNED" });

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("BANNED");
  });
});
