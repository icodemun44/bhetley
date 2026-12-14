import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind } from "@nepchat/types";
import { hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import {
  followUser,
  hasAnyFollowRelation,
  isFollowing,
  listFollowedUserIds,
  listFollowers,
  listFollowing,
  unfollowUser,
} from "./follow.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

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

afterAll(async () => {
  await prisma.follow.deleteMany({ where: { followerUserId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("follow/unfollow", () => {
  it("is idempotent to follow the same user twice", async () => {
    const a = await newUser("a");
    const b = await newUser("b");

    await followUser(a, b);
    await followUser(a, b);

    expect(await isFollowing(a, b)).toBe(true);
    const count = await prisma.follow.count({ where: { followerUserId: a, followingUserId: b } });
    expect(count).toBe(1);
  });

  it("is idempotent to unfollow a user that was never followed", async () => {
    const a = await newUser("a2");
    const b = await newUser("b2");

    await unfollowUser(a, b);
    expect(await isFollowing(a, b)).toBe(false);
  });

  it("following is not symmetric", async () => {
    const a = await newUser("a3");
    const b = await newUser("b3");

    await followUser(a, b);

    expect(await isFollowing(a, b)).toBe(true);
    expect(await isFollowing(b, a)).toBe(false);
  });

  it("hasAnyFollowRelation is true if either side follows the other", async () => {
    const a = await newUser("a4");
    const b = await newUser("b4");

    expect(await hasAnyFollowRelation(a, b)).toBe(false);
    await followUser(b, a);
    expect(await hasAnyFollowRelation(a, b)).toBe(true);
  });

  it("listFollowedUserIds returns only the candidates the follower actually follows", async () => {
    const follower = await newUser("a5");
    const followed = await newUser("b5");
    const notFollowed = await newUser("c5");
    await followUser(follower, followed);

    const result = await listFollowedUserIds(follower, [followed, notFollowed, "unrelated-id"]);

    expect(result).toEqual(new Set([followed]));
  });

  it("listFollowedUserIds returns an empty set for an empty candidate list", async () => {
    const follower = await newUser("a6");
    expect(await listFollowedUserIds(follower, [])).toEqual(new Set());
  });
});

describe("cursor-paginated connections", () => {
  it("paginates a large following list with a stable cursor and no duplicates or gaps", async () => {
    const follower = await newUser("follower");
    const targetIds: string[] = [];
    for (let i = 0; i < 45; i += 1) {
      const target = await newUser(`target-${i}`);
      targetIds.push(target);
      await followUser(follower, target);
    }

    const seenUserIds = new Set<string>();
    let cursor: string | null = null;
    let pageCount = 0;

    for (;;) {
      const page = await listFollowing(follower, cursor);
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

  it("listFollowers returns the inverse relationship", async () => {
    const popular = await newUser("popular");
    const follower = await newUser("a-follower");
    await followUser(follower, popular);

    const page = await listFollowers(popular, null);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.userId).toBe(follower);
  });
});
