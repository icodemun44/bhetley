import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ParticipantKind, SubscriptionPlan, UserRole } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { adminMutationLimiter } from "../admin/rate-limits.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

afterAll(async () => {
  await prisma.subscriptionEvent.deleteMany({
    where: { subscription: { userId: { in: createdUserIds } } },
  });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.adReward.deleteMany({ where: { participantId: { in: createdParticipantIds } } });
  await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUserWithRole(role: (typeof UserRole)[keyof typeof UserRole]): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-grant-${role}-${participant.id}`;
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

const adminGrantPaths = [
  {
    path: "/admin/grants/subscription",
    body: { email: "x@example.com", plan: SubscriptionPlan.PremiumMonthly, durationDays: 30 },
  },
  { path: "/admin/grants/coins", body: { email: "x@example.com", amount: 10 } },
  {
    path: "/admin/grants/bonus-time",
    body: { email: "x@example.com", secondsPerDay: 60, days: 1 },
  },
];

describe("admin grant routes guard", () => {
  it("rejects a plain member on every grant route", async () => {
    const memberId = await newUserWithRole(UserRole.Member);
    const cookie = await cookieFor(memberId);

    for (const { path, body } of adminGrantPaths) {
      const response = await request(app).post(path).set("Cookie", cookie).send(body);
      expect(response.body.error.code).toBe("FORBIDDEN");
    }
  });

  it("rejects an unauthenticated request on every grant route", async () => {
    for (const { path, body } of adminGrantPaths) {
      const response = await request(app).post(path).send(body);
      expect(response.body.error.code).toBe("UNAUTHORIZED");
    }
  });
});

describe("POST /admin/grants/subscription", () => {
  it("grants a subscription by email and writes an audit row", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);
    const email = `grant-sub-${Date.now()}@example.com`;
    const targetId = await newUserWithEmail(email);

    const response = await request(app)
      .post("/admin/grants/subscription")
      .set("Cookie", adminCookie)
      .send({ email, plan: SubscriptionPlan.PremiumMonthly, durationDays: 30 });

    expect(response.status).toBe(201);
    expect(response.body.data.subscription.userId).toBe(targetId);

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "SUBSCRIPTION_GRANTED", targetId },
    });
    expect(auditRow).not.toBeNull();
  });

  it("returns not-found for an unknown email", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);

    const response = await request(app)
      .post("/admin/grants/subscription")
      .set("Cookie", adminCookie)
      .send({
        email: `no-such-user-${Date.now()}@example.com`,
        plan: SubscriptionPlan.PremiumMonthly,
        durationDays: 30,
      });

    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("POST /admin/grants/coins", () => {
  it("grants coins by email and writes an audit row", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);
    const email = `grant-coins-${Date.now()}@example.com`;
    const targetId = await newUserWithEmail(email);

    const response = await request(app)
      .post("/admin/grants/coins")
      .set("Cookie", adminCookie)
      .send({ email, amount: 250 });

    expect(response.status).toBe(201);
    expect(response.body.data.balance).toBe(250);

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "COINS_GRANTED", targetId },
    });
    expect(auditRow).not.toBeNull();
  });
});

describe("POST /admin/grants/bonus-time", () => {
  it("grants bonus time by email and writes an audit row", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);
    const email = `grant-time-${Date.now()}@example.com`;
    const targetId = await newUserWithEmail(email);

    const response = await request(app)
      .post("/admin/grants/bonus-time")
      .set("Cookie", adminCookie)
      .send({ email, secondsPerDay: 900, days: 2 });

    expect(response.status).toBe(201);
    expect(response.body.data.dateKeys).toHaveLength(2);

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "BONUS_TIME_GRANTED", targetId },
    });
    expect(auditRow).not.toBeNull();
  });
});

describe("admin grant mutation rate limiting", () => {
  it("rate-limits rapid grant requests from the same admin", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);
    adminMutationLimiter.reset();

    let lastStatus = 0;
    for (let i = 0; i < 65; i += 1) {
      const response = await request(app)
        .post("/admin/grants/coins")
        .set("Cookie", adminCookie)
        .send({ email: `rl-${i}@example.com`, amount: 1 });
      lastStatus = response.status;
    }
    expect(lastStatus).toBe(429);
  });
});
