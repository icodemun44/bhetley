import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ParticipantKind } from "@nepchat/types";
import { hashForLookup } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { createMutualBlock } from "../safety/block.service.js";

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
  await prisma.follow.deleteMany({ where: { followerUserId: { in: createdUserIds } } });
  await prisma.block.deleteMany({ where: { blockerParticipantId: { in: createdParticipantIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("POST/DELETE /social/follow/:userId", () => {
  it("follows and then unfollows a user", async () => {
    const a = await newAuthenticatedUser("alice");
    const b = await newAuthenticatedUser("bob");

    const followResponse = await request(app)
      .post(`/social/follow/${b.id}`)
      .set("Cookie", a.cookie);
    expect(followResponse.status).toBe(200);
    expect(followResponse.body.data.following).toBe(true);

    const followingList = await request(app).get("/social/following").set("Cookie", a.cookie);
    expect(followingList.body.data.items.map((item: { userId: string }) => item.userId)).toContain(
      b.id,
    );

    const unfollowResponse = await request(app)
      .delete(`/social/follow/${b.id}`)
      .set("Cookie", a.cookie);
    expect(unfollowResponse.status).toBe(200);
    expect(unfollowResponse.body.data.following).toBe(false);
  });

  it("rejects following yourself", async () => {
    const a = await newAuthenticatedUser("self-follower");
    const response = await request(app).post(`/social/follow/${a.id}`).set("Cookie", a.cookie);
    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("rejects following a blocked participant", async () => {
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

  it("allows a DM once a follow relationship exists, and lists it back", async () => {
    const a = await newAuthenticatedUser("dm-follower");
    const b = await newAuthenticatedUser("dm-followed");

    await request(app).post(`/social/follow/${b.id}`).set("Cookie", a.cookie);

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
