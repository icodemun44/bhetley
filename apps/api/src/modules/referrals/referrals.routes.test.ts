import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ParticipantKind } from "@bhetly/types";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

interface TestUser {
  id: string;
  cookie: string;
}

async function newAuthenticatedUser(): Promise<TestUser> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const user = await prisma.user.create({ data: { participantId: participant.id } });
  createdUserIds.push(user.id);

  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  return { id: user.id, cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}` };
}

afterAll(async () => {
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("GET /referrals/me", () => {
  it("rejects an unauthenticated request", async () => {
    const response = await request(app).get("/referrals/me");
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns the signed-in user's referral code and share link", async () => {
    const user = await newAuthenticatedUser();

    const response = await request(app).get("/referrals/me").set("Cookie", user.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.code).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
    expect(response.body.data.shareUrl).toBe(`${env.WEB_APP_URL}/?ref=${response.body.data.code}`);
    expect(response.body.data.referredCount).toBe(0);
    expect(response.body.data.activatedCount).toBe(0);
    expect(response.body.data.coinsEarned).toBe(0);
  });
});
