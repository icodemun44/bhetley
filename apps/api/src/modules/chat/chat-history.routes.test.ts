import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ChatMode, ParticipantKind, SubscriptionPlan, SubscriptionStatus } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { createSessionMessage } from "./message.service.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const createdSessionIds: string[] = [];

afterAll(async () => {
  await prisma.message.deleteMany({ where: { chatSessionId: { in: createdSessionIds } } });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.follow.deleteMany({ where: { followerUserId: { in: createdUserIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newParticipant(): Promise<string> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);
  return participant.id;
}

async function newChatSession(participantAId: string, participantBId: string): Promise<string> {
  const session = await prisma.chatSession.create({
    data: { mode: ChatMode.Text, participantAId, participantBId },
  });
  createdSessionIds.push(session.id);
  return session.id;
}

interface UserFixture {
  participantId: string;
  userId: string;
  cookie: string;
}

async function newUserFixture(
  isPremium: boolean,
  options: { hideFromMatchHistory?: boolean; nickname?: string } = {},
): Promise<UserFixture> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);
  const phone = `+977-hist-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
      hideFromMatchHistory: options.hideFromMatchHistory ?? false,
      ...(options.nickname ? { nickname: options.nickname } : {}),
    },
  });
  createdUserIds.push(user.id);

  if (isPremium) {
    await prisma.subscription.create({
      data: {
        userId: user.id,
        plan: SubscriptionPlan.PremiumMonthly,
        status: SubscriptionStatus.Active,
        currentPeriodEnd: new Date("2099-01-01T00:00:00Z"),
      },
    });
  }

  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  return {
    participantId: participant.id,
    userId: user.id,
    cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`,
  };
}

describe("GET /chat/history", () => {
  it("rejects a guest with no session", async () => {
    const response = await request(app).get("/chat/history");
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a signed-in user without an active subscription", async () => {
    const free = await newUserFixture(false);
    const response = await request(app).get("/chat/history").set("Cookie", free.cookie);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("lets a premium user list their past sessions", async () => {
    const premium = await newUserFixture(true);
    const partner = await newParticipant();
    const sessionId = await newChatSession(premium.participantId, partner);
    await createSessionMessage(sessionId, premium.participantId, "hello");

    const response = await request(app).get("/chat/history").set("Cookie", premium.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.items.map((item: { id: string }) => item.id)).toContain(sessionId);
  });

  it("reveals a registered partner's profile and follow status", async () => {
    const viewer = await newUserFixture(true);
    const partner = await newUserFixture(false, { nickname: "Sujata" });
    const sessionId = await newChatSession(viewer.participantId, partner.participantId);
    await createSessionMessage(sessionId, viewer.participantId, "hi");

    const beforeFollow = await request(app).get("/chat/history").set("Cookie", viewer.cookie);
    const beforeItem = beforeFollow.body.data.items.find(
      (item: { id: string }) => item.id === sessionId,
    );
    expect(beforeItem.partner).toEqual({
      userId: partner.userId,
      nickname: "Sujata",
      isFollowing: false,
    });

    await request(app).post(`/social/follow/${partner.userId}`).set("Cookie", viewer.cookie);
    await request(app).post(`/social/follow/${viewer.userId}/accept`).set("Cookie", partner.cookie);

    const afterFollow = await request(app).get("/chat/history").set("Cookie", viewer.cookie);
    const afterItem = afterFollow.body.data.items.find(
      (item: { id: string }) => item.id === sessionId,
    );
    expect(afterItem.partner.isFollowing).toBe(true);
  });

  it("hides a partner who is premium and has opted out of being seen", async () => {
    const viewer = await newUserFixture(true);
    const partner = await newUserFixture(true, { hideFromMatchHistory: true });
    const sessionId = await newChatSession(viewer.participantId, partner.participantId);
    await createSessionMessage(sessionId, viewer.participantId, "hi");

    const response = await request(app).get("/chat/history").set("Cookie", viewer.cookie);
    const item = response.body.data.items.find((entry: { id: string }) => entry.id === sessionId);

    expect(item.partner).toBeNull();
  });
});

describe("GET/PATCH /chat/history-visibility", () => {
  it("defaults to visible and rejects a guest with no session", async () => {
    const response = await request(app).get("/chat/history-visibility");
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("lets any signed-in user read their own setting, default false", async () => {
    const free = await newUserFixture(false);
    const response = await request(app).get("/chat/history-visibility").set("Cookie", free.cookie);
    expect(response.status).toBe(200);
    expect(response.body.data.hidden).toBe(false);
  });

  it("rejects a non-premium user trying to turn the toggle on", async () => {
    const free = await newUserFixture(false);
    const response = await request(app)
      .patch("/chat/history-visibility")
      .set("Cookie", free.cookie)
      .send({ hidden: true });
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("lets a premium user turn the toggle on and off", async () => {
    const premium = await newUserFixture(true);

    const enabled = await request(app)
      .patch("/chat/history-visibility")
      .set("Cookie", premium.cookie)
      .send({ hidden: true });
    expect(enabled.status).toBe(200);
    expect(enabled.body.data.hidden).toBe(true);

    const disabled = await request(app)
      .patch("/chat/history-visibility")
      .set("Cookie", premium.cookie)
      .send({ hidden: false });
    expect(disabled.body.data.hidden).toBe(false);
  });
});

describe("GET /chat/history/:sessionId/messages", () => {
  it("lets a premium participant read their own session transcript", async () => {
    const premium = await newUserFixture(true);
    const partner = await newParticipant();
    const sessionId = await newChatSession(premium.participantId, partner);
    await createSessionMessage(sessionId, premium.participantId, "hi from me");
    await createSessionMessage(sessionId, partner, "hi from stranger");

    const response = await request(app)
      .get(`/chat/history/${sessionId}/messages`)
      .set("Cookie", premium.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(2);
    expect(
      response.body.data.items.find((item: { body: string }) => item.body === "hi from me").isSelf,
    ).toBe(true);
    expect(
      response.body.data.items.find((item: { body: string }) => item.body === "hi from stranger")
        .isSelf,
    ).toBe(false);
  });

  it("refuses to let a premium user read a session they weren't part of", async () => {
    const premium = await newUserFixture(true);
    const a = await newParticipant();
    const b = await newParticipant();
    const strangersSessionId = await newChatSession(a, b);
    await createSessionMessage(strangersSessionId, a, "not yours");

    const response = await request(app)
      .get(`/chat/history/${strangersSessionId}/messages`)
      .set("Cookie", premium.cookie);

    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects a non-premium user even for their own session", async () => {
    const free = await newUserFixture(false);
    const partner = await newParticipant();
    const sessionId = await newChatSession(free.participantId, partner);
    await createSessionMessage(sessionId, free.participantId, "upgrade to see me later");

    const response = await request(app)
      .get(`/chat/history/${sessionId}/messages`)
      .set("Cookie", free.cookie);

    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});
