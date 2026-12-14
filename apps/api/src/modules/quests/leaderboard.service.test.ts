import { afterAll, describe, expect, it } from "vitest";
import { NepalCity, ParticipantKind } from "@bhetly/types";
import { hashForLookup } from "@bhetly/utils";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";
import { sendFollowRequest, acceptFollowRequest } from "../social/follow.service.js";
import { leaderboardStore } from "./leaderboard.store.js";
import {
  getCityAggregate,
  getFriendLeaderboard,
  setHomeCityIfUnset,
  setLeaderboardOptIn,
} from "./leaderboard.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const leaderboardScoresToClear: { userId: string; city: NepalCity }[] = [];

afterAll(async () => {
  await Promise.all(
    leaderboardScoresToClear.map(({ userId, city }) => leaderboardStore.removeScore(userId, city)),
  );
  await prisma.follow.deleteMany({ where: { followerUserId: { in: createdUserIds } } });
  await prisma.userProgress.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function createTestUser(label: string): Promise<{ userId: string; participantId: string }> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-leaderboard-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: "encrypted",
      nickname: label,
    },
  });
  createdUserIds.push(user.id);

  return { userId: user.id, participantId: participant.id };
}

describe("getFriendLeaderboard", () => {
  it("ranks the requesting user plus accepted connections, excluding unconnected users", async () => {
    const a = await createTestUser("leaderboard-a");
    const b = await createTestUser("leaderboard-b");
    const c = await createTestUser("leaderboard-c");

    await prisma.userProgress.create({ data: { userId: a.userId, totalXp: 50, level: 1 } });
    await prisma.userProgress.create({ data: { userId: b.userId, totalXp: 200, level: 2 } });
    await prisma.userProgress.create({ data: { userId: c.userId, totalXp: 999, level: 5 } });

    await sendFollowRequest(a.userId, b.userId);
    await acceptFollowRequest(b.userId, a.userId);

    const leaderboard = await getFriendLeaderboard(a.userId);

    expect(leaderboard.map((entry) => entry.userId)).toEqual([b.userId, a.userId]);
    expect(leaderboard.map((entry) => entry.userId)).not.toContain(c.userId);
    expect(leaderboard[0]?.rank).toBe(1);
    expect(leaderboard[1]?.rank).toBe(2);
    expect(leaderboard.find((entry) => entry.userId === a.userId)?.isSelf).toBe(true);
    expect(leaderboard.find((entry) => entry.userId === b.userId)?.isSelf).toBe(false);
  });

  it("defaults to level 1 / totalXp 0 for a connection with no UserProgress row yet", async () => {
    const a = await createTestUser("leaderboard-d");
    const b = await createTestUser("leaderboard-e");

    await sendFollowRequest(a.userId, b.userId);
    await acceptFollowRequest(b.userId, a.userId);

    const leaderboard = await getFriendLeaderboard(a.userId);
    const bEntry = leaderboard.find((entry) => entry.userId === b.userId);
    expect(bEntry?.level).toBe(1);
    expect(bEntry?.totalXp).toBe(0);
  });
});

describe("setHomeCityIfUnset", () => {
  it("sets the city on first write and never overwrites it afterward", async () => {
    const user = await createTestUser("leaderboard-city");

    await setHomeCityIfUnset(user.userId, NepalCity.Pokhara);
    let row = await prisma.user.findUniqueOrThrow({ where: { id: user.userId } });
    expect(row.homeCity).toBe(NepalCity.Pokhara);

    await setHomeCityIfUnset(user.userId, NepalCity.Kathmandu);
    row = await prisma.user.findUniqueOrThrow({ where: { id: user.userId } });
    expect(row.homeCity).toBe(NepalCity.Pokhara);
  });
});

describe("city leaderboard opt-in and aggregate", () => {
  it("only aggregates opted-in users with a matching home city", async () => {
    const optedIn = await createTestUser("leaderboard-optedin");
    const optedOut = await createTestUser("leaderboard-optedout");

    await setHomeCityIfUnset(optedIn.userId, NepalCity.Biratnagar);
    await setHomeCityIfUnset(optedOut.userId, NepalCity.Biratnagar);
    leaderboardScoresToClear.push(
      { userId: optedIn.userId, city: NepalCity.Biratnagar },
      { userId: optedOut.userId, city: NepalCity.Biratnagar },
    );

    await prisma.userProgress.create({
      data: { userId: optedIn.userId, totalXp: 300, level: 2 },
    });
    await prisma.userProgress.create({
      data: { userId: optedOut.userId, totalXp: 999, level: 5 },
    });

    await setLeaderboardOptIn(optedIn.userId, true);
    await setLeaderboardOptIn(optedOut.userId, false);

    const aggregate = await getCityAggregate(NepalCity.Biratnagar);
    expect(aggregate.activeQuesterCount).toBe(1);
    expect(aggregate.totalXp).toBe(300);
  });

  it("returns zeroed-out fields for a city with no opted-in questers", async () => {
    const aggregate = await getCityAggregate(NepalCity.Ilam);
    expect(aggregate.activeQuesterCount).toBe(0);
    expect(aggregate.totalXp).toBe(0);
    expect(aggregate.averageLevel).toBe(0);
  });
});
