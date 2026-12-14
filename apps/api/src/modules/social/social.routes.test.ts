import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ChatMode, ParticipantKind } from "@nepchat/types";
import { hashForLookup } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { createMutualBlock } from "../safety/block.service.js";
import { startChatSession } from "../chat-session/service.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

interface TestUser {
  id: string;
  participantId: string;
  cookie: string;
}

async function newAuthenticatedUser(nickname: string): Promise<TestUser> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-social-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: "encrypted",
      nickname,
    },
  });
  createdUserIds.push(user.id);

  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  return {
    id: user.id,
    participantId: participant.id,
    cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`,
  };
}

afterAll(async () => {
  await prisma.message.deleteMany({
    where: { senderParticipantId: { in: createdParticipantIds } },
  });
  await prisma.chatSession.deleteMany({
    where: { participantAId: { in: createdParticipantIds } },
  });
  await prisma.follow.deleteMany({ where: { followerUserId: { in: createdUserIds } } });
  await prisma.block.deleteMany({ where: { blockerParticipantId: { in: createdParticipantIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("POST /social/follow/:userId (send request)", () => {
  it("sends a pending request, the target accepts, and either side can remove it", async () => {
    const a = await newAuthenticatedUser("alice");
    const b = await newAuthenticatedUser("bob");

    const requestResponse = await request(app)
      .post(`/social/follow/${b.id}`)
      .set("Cookie", a.cookie);
    expect(requestResponse.status).toBe(200);
    expect(requestResponse.body.data.status).toBe("pending-outgoing");

    const requestsList = await request(app)
      .get("/social/connections/requests")
      .set("Cookie", b.cookie);
    expect(requestsList.body.data.items.map((item: { userId: string }) => item.userId)).toContain(
      a.id,
    );

    const acceptResponse = await request(app)
      .post(`/social/follow/${a.id}/accept`)
      .set("Cookie", b.cookie);
    expect(acceptResponse.status).toBe(200);
    expect(acceptResponse.body.data.status).toBe("accepted");

    const friendsList = await request(app).get("/social/connections").set("Cookie", a.cookie);
    expect(friendsList.body.data.items.map((item: { userId: string }) => item.userId)).toContain(
      b.id,
    );

    const removeResponse = await request(app)
      .delete(`/social/follow/${b.id}`)
      .set("Cookie", a.cookie);
    expect(removeResponse.status).toBe(200);
    expect(removeResponse.body.data.status).toBe("none");
  });

  it("auto-accepts when both sides request each other", async () => {
    const a = await newAuthenticatedUser("mutual-a");
    const b = await newAuthenticatedUser("mutual-b");

    await request(app).post(`/social/follow/${b.id}`).set("Cookie", a.cookie);
    const response = await request(app).post(`/social/follow/${a.id}`).set("Cookie", b.cookie);

    expect(response.body.data.status).toBe("accepted");
  });

  it("rejects requesting yourself", async () => {
    const a = await newAuthenticatedUser("self-requester");
    const response = await request(app).post(`/social/follow/${a.id}`).set("Cookie", a.cookie);
    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("rejects requesting a blocked participant", async () => {
    const a = await newAuthenticatedUser("blocker");
    const b = await newAuthenticatedUser("blocked");
    await createMutualBlock(a.participantId, b.participantId);

    const response = await request(app).post(`/social/follow/${b.id}`).set("Cookie", a.cookie);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("rejects an unauthenticated request", async () => {
    const b = await newAuthenticatedUser("target-only");
    const response = await request(app).post(`/social/follow/${b.id}`);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects requesting a user who has disabled friend requests", async () => {
    const a = await newAuthenticatedUser("follow-requester");
    const b = await newAuthenticatedUser("follow-disabled");
    await prisma.user.update({ where: { id: b.id }, data: { allowFollow: false } });

    const response = await request(app).post(`/social/follow/${b.id}`).set("Cookie", a.cookie);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("records the origin session when it genuinely pairs the two users", async () => {
    const a = await newAuthenticatedUser("origin-route-a");
    const b = await newAuthenticatedUser("origin-route-b");
    const session = await startChatSession({
      mode: ChatMode.Video,
      participantAId: a.participantId,
      participantBId: b.participantId,
    });

    await request(app)
      .post(`/social/follow/${b.id}`)
      .set("Cookie", a.cookie)
      .send({ chatSessionId: session.id });

    const follow = await prisma.follow.findFirstOrThrow({
      where: { followerUserId: a.id, followingUserId: b.id },
    });
    expect(follow.originChatSessionId).toBe(session.id);
  });

  it("ignores a chatSessionId that doesn't actually pair the two users", async () => {
    const a = await newAuthenticatedUser("spoof-route-a");
    const b = await newAuthenticatedUser("spoof-route-b");
    const stranger = await newAuthenticatedUser("spoof-route-stranger");
    const unrelatedSession = await startChatSession({
      mode: ChatMode.Video,
      participantAId: a.participantId,
      participantBId: stranger.participantId,
    });

    const response = await request(app)
      .post(`/social/follow/${b.id}`)
      .set("Cookie", a.cookie)
      .send({ chatSessionId: unrelatedSession.id });

    expect(response.status).toBe(200);
    const follow = await prisma.follow.findFirstOrThrow({
      where: { followerUserId: a.id, followingUserId: b.id },
    });
    expect(follow.originChatSessionId).toBeNull();
  });
});

describe("POST /social/follow/:userId/accept", () => {
  it("returns not-found when there is no matching pending request", async () => {
    const a = await newAuthenticatedUser("accept-none-a");
    const b = await newAuthenticatedUser("accept-none-b");

    const response = await request(app)
      .post(`/social/follow/${b.id}/accept`)
      .set("Cookie", a.cookie);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("GET /social/follow/:userId/status", () => {
  it("reflects the relationship state through the request/accept lifecycle", async () => {
    const a = await newAuthenticatedUser("status-a");
    const b = await newAuthenticatedUser("status-b");

    const beforeResponse = await request(app)
      .get(`/social/follow/${b.id}/status`)
      .set("Cookie", a.cookie);
    expect(beforeResponse.body.data.status).toBe("none");

    await request(app).post(`/social/follow/${b.id}`).set("Cookie", a.cookie);
    const pendingResponse = await request(app)
      .get(`/social/follow/${b.id}/status`)
      .set("Cookie", a.cookie);
    expect(pendingResponse.body.data.status).toBe("pending-outgoing");

    await request(app).post(`/social/follow/${a.id}/accept`).set("Cookie", b.cookie);
    const afterResponse = await request(app)
      .get(`/social/follow/${b.id}/status`)
      .set("Cookie", a.cookie);
    expect(afterResponse.body.data.status).toBe("accepted");
  });
});

describe("GET /social/session/:sessionId/follow-status", () => {
  it("resolves the peer's userId and relationship status from a chat session", async () => {
    const a = await newAuthenticatedUser("session-status-a");
    const b = await newAuthenticatedUser("session-status-b");
    const session = await startChatSession({
      mode: ChatMode.Text,
      participantAId: a.participantId,
      participantBId: b.participantId,
    });

    const response = await request(app)
      .get(`/social/session/${session.id}/follow-status`)
      .set("Cookie", a.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ userId: b.id, status: "none" });
  });

  it("rejects a requester who wasn't a participant in the session", async () => {
    const a = await newAuthenticatedUser("session-outsider-a");
    const b = await newAuthenticatedUser("session-outsider-b");
    const outsider = await newAuthenticatedUser("session-outsider-c");
    const session = await startChatSession({
      mode: ChatMode.Text,
      participantAId: a.participantId,
      participantBId: b.participantId,
    });

    const response = await request(app)
      .get(`/social/session/${session.id}/follow-status`)
      .set("Cookie", outsider.cookie);

    expect(response.status).toBe(403);
  });
});

describe("direct messages", () => {
  it("rejects a DM to someone who is not a connection", async () => {
    const a = await newAuthenticatedUser("dm-sender");
    const b = await newAuthenticatedUser("dm-stranger");

    const response = await request(app)
      .post(`/social/messages/${b.id}`)
      .set("Cookie", a.cookie)
      .send({ body: "hi" });

    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("allows a DM once a connection is accepted, and lists it back", async () => {
    const a = await newAuthenticatedUser("dm-follower");
    const b = await newAuthenticatedUser("dm-followed");

    await request(app).post(`/social/follow/${b.id}`).set("Cookie", a.cookie);
    await request(app).post(`/social/follow/${a.id}/accept`).set("Cookie", b.cookie);

    const sendResponse = await request(app)
      .post(`/social/messages/${b.id}`)
      .set("Cookie", a.cookie)
      .send({ body: "hello there" });
    expect(sendResponse.status).toBe(201);
    expect(sendResponse.body.data.body).toBe("hello there");

    const threadFromA = await request(app).get(`/social/messages/${b.id}`).set("Cookie", a.cookie);
    expect(threadFromA.body.data.items).toHaveLength(1);
    expect(threadFromA.body.data.items[0].isSelf).toBe(true);

    const threadFromB = await request(app).get(`/social/messages/${a.id}`).set("Cookie", b.cookie);
    expect(threadFromB.body.data.items).toHaveLength(1);
    expect(threadFromB.body.data.items[0].body).toBe("hello there");
    expect(threadFromB.body.data.items[0].isSelf).toBe(false);
  });
});
