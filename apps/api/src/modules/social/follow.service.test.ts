import { afterAll, describe, expect, it } from "vitest";
import { ChatMode, ParticipantKind } from "@nepchat/types";
import { hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import {
  acceptFollowRequest,
  getRelationshipStatus,
  isConnected,
  listConnectedUserIds,
  listFriends,
  listIncomingRequests,
  removeConnection,
  RelationshipStatus,
  sendFollowRequest,
} from "./follow.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const createdSessionIds: string[] = [];

async function newUser(nickname: string): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-follow-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: "encrypted",
      nickname,
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

async function newSessionBetween(userAId: string, userBId: string): Promise<string> {
  const [participantA, participantB] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userAId }, select: { participantId: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: userBId }, select: { participantId: true } }),
  ]);
  const session = await prisma.chatSession.create({
    data: {
      mode: ChatMode.Video,
      participantAId: participantA.participantId,
      participantBId: participantB.participantId,
    },
  });
  createdSessionIds.push(session.id);
  return session.id;
}

afterAll(async () => {
  await prisma.follow.deleteMany({ where: { followerUserId: { in: createdUserIds } } });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("sendFollowRequest", () => {
  it("creates a pending outgoing request when none exists", async () => {
    const a = await newUser("a");
    const b = await newUser("b");

    const status = await sendFollowRequest(a, b);

    expect(status).toBe(RelationshipStatus.PendingOutgoing);
    expect(await getRelationshipStatus(a, b)).toBe(RelationshipStatus.PendingOutgoing);
    expect(await getRelationshipStatus(b, a)).toBe(RelationshipStatus.PendingIncoming);
    expect(await isConnected(a, b)).toBe(false);
  });

  it("is idempotent when requesting the same person twice", async () => {
    const a = await newUser("a2");
    const b = await newUser("b2");

    await sendFollowRequest(a, b);
    await sendFollowRequest(a, b);

    const count = await prisma.follow.count({ where: { followerUserId: a, followingUserId: b } });
    expect(count).toBe(1);
  });

  it("auto-accepts when the target already sent a pending request", async () => {
    const a = await newUser("a3");
    const b = await newUser("b3");

    await sendFollowRequest(b, a);
    const status = await sendFollowRequest(a, b);

    expect(status).toBe(RelationshipStatus.Accepted);
    expect(await isConnected(a, b)).toBe(true);
    expect(await isConnected(b, a)).toBe(true);
  });

  it("no-ops when already connected", async () => {
    const a = await newUser("a4");
    const b = await newUser("b4");
    await sendFollowRequest(a, b);
    await acceptFollowRequest(b, a);

    const status = await sendFollowRequest(a, b);
    expect(status).toBe(RelationshipStatus.Accepted);
  });
});

describe("sendFollowRequest - origin session", () => {
  it("records the originating chat session on the created follow", async () => {
    const a = await newUser("origin-a");
    const b = await newUser("origin-b");
    const sessionId = await newSessionBetween(a, b);

    await sendFollowRequest(a, b, sessionId);

    const follow = await prisma.follow.findFirstOrThrow({
      where: { followerUserId: a, followingUserId: b },
    });
    expect(follow.originChatSessionId).toBe(sessionId);
  });

  it("leaves the origin unset when none is provided", async () => {
    const a = await newUser("origin-c");
    const b = await newUser("origin-d");

    await sendFollowRequest(a, b);

    const follow = await prisma.follow.findFirstOrThrow({
      where: { followerUserId: a, followingUserId: b },
    });
    expect(follow.originChatSessionId).toBeNull();
  });
});

describe("acceptFollowRequest", () => {
  it("accepts a pending incoming request", async () => {
    const a = await newUser("a5");
    const b = await newUser("b5");
    await sendFollowRequest(a, b);

    const accepted = await acceptFollowRequest(b, a);

    expect(accepted).toBe(true);
    expect(await isConnected(a, b)).toBe(true);
  });

  it("returns false when there is no matching pending request", async () => {
    const a = await newUser("a6");
    const b = await newUser("b6");

    expect(await acceptFollowRequest(b, a)).toBe(false);
  });
});

describe("removeConnection", () => {
  it("removes an accepted connection in either direction", async () => {
    const a = await newUser("a7");
    const b = await newUser("b7");
    await sendFollowRequest(a, b);
    await acceptFollowRequest(b, a);

    await removeConnection(b, a);

    expect(await getRelationshipStatus(a, b)).toBe(RelationshipStatus.None);
  });

  it("is idempotent when there is nothing to remove", async () => {
    const a = await newUser("a8");
    const b = await newUser("b8");
    await removeConnection(a, b);
    expect(await getRelationshipStatus(a, b)).toBe(RelationshipStatus.None);
  });
});

describe("listConnectedUserIds", () => {
  it("returns only accepted connections among the candidates", async () => {
    const viewer = await newUser("a9");
    const connected = await newUser("b9");
    const pendingOnly = await newUser("c9");
    const unrelated = await newUser("d9");

    await sendFollowRequest(viewer, connected);
    await acceptFollowRequest(connected, viewer);
    await sendFollowRequest(viewer, pendingOnly);

    const result = await listConnectedUserIds(viewer, [connected, pendingOnly, unrelated]);

    expect(result).toEqual(new Set([connected]));
  });

  it("returns an empty set for an empty candidate list", async () => {
    const viewer = await newUser("a10");
    expect(await listConnectedUserIds(viewer, [])).toEqual(new Set());
  });
});

describe("cursor-paginated connections", () => {
  it("paginates a large friends list with a stable cursor and no duplicates or gaps", async () => {
    const viewer = await newUser("friends-viewer");
    const targetIds: string[] = [];
    for (let i = 0; i < 45; i += 1) {
      const target = await newUser(`friend-target-${i}`);
      targetIds.push(target);
      await sendFollowRequest(viewer, target);
      await acceptFollowRequest(target, viewer);
    }

    const seenUserIds = new Set<string>();
    let cursor: string | null = null;
    let pageCount = 0;

    for (;;) {
      const page = await listFriends(viewer, cursor);
      for (const item of page.items) seenUserIds.add(item.userId);
      pageCount += 1;
      if (page.nextCursor === null) break;
      cursor = page.nextCursor;
      expect(pageCount).toBeLessThan(10);
    }

    expect(pageCount).toBe(2);
    expect(seenUserIds.size).toBe(45);
    for (const targetId of targetIds) expect(seenUserIds.has(targetId)).toBe(true);
  }, 20_000);

  it("listIncomingRequests returns only pending requests addressed to the viewer", async () => {
    const viewer = await newUser("requests-viewer");
    const requester = await newUser("requester");
    await sendFollowRequest(requester, viewer);

    const page = await listIncomingRequests(viewer, null);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.userId).toBe(requester);
  });
});
