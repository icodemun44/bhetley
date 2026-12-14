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
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUserWithRole(role: (typeof UserRole)[keyof typeof UserRole]): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-analytics-${role}-${participant.id}`;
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

const ANALYTICS_PATHS = [
  "/admin/analytics/overview",
  "/admin/analytics/trends",
  "/admin/analytics/funnel",
  "/admin/analytics/retention",
];

describe("admin analytics endpoints", () => {
  it("rejects a guest with no session", async () => {
    for (const path of ANALYTICS_PATHS) {
      const response = await request(app).get(path).query({ range: "7d" });
      expect(response.body.error.code).toBe("UNAUTHORIZED");
    }
  });

  it("rejects a plain MEMBER", async () => {
    const memberId = await newUserWithRole(UserRole.Member);
    const cookie = await cookieFor(memberId);

    for (const path of ANALYTICS_PATHS) {
      const response = await request(app).get(path).query({ range: "7d" }).set("Cookie", cookie);
      expect(response.body.error.code).toBe("FORBIDDEN");
    }
  });

  it("allows an ADMIN and a SUPER_ADMIN", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const superAdminId = await newUserWithRole(UserRole.SuperAdmin);

    for (const userId of [adminId, superAdminId]) {
      const cookie = await cookieFor(userId);
      for (const path of ANALYTICS_PATHS) {
        const response = await request(app).get(path).query({ range: "7d" }).set("Cookie", cookie);
        expect(response.status).toBe(200);
      }
    }
  });

  it("requires from and to for a custom range", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const cookie = await cookieFor(adminId);

    const response = await request(app)
      .get("/admin/analytics/overview")
      .query({ range: "custom" })
      .set("Cookie", cookie);

    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });
});
