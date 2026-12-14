import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind } from "@nepchat/types";
import { getNepalDateKey } from "@nepchat/utils";
import { prisma } from "../../shared/prisma/client.js";
import { grantBonusTime } from "./time-grant.service.js";

const createdUserIds: string[] = [];
const createdParticipantIds: string[] = [];

afterAll(async () => {
  await prisma.adReward.deleteMany({ where: { participantId: { in: createdParticipantIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newParticipant(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);
  const user = await prisma.user.create({ data: { participantId: participant.id } });
  createdUserIds.push(user.id);
  return participant.id;
}

describe("grantBonusTime", () => {
  it("creates one AdReward row for a single-day grant", async () => {
    const participantId = await newParticipant();
    const at = new Date();

    const result = await grantBonusTime(participantId, 600, 1, at);

    expect(result.dateKeys).toEqual([getNepalDateKey(at)]);
    const rows = await prisma.adReward.findMany({ where: { participantId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.rewardSeconds).toBe(600);
    expect(rows[0]?.network).toBe("ADMIN_GRANT");
  });

  it("creates one row per day for a multi-day grant, on consecutive date keys", async () => {
    const participantId = await newParticipant();
    const at = new Date();

    const result = await grantBonusTime(participantId, 300, 3, at);

    expect(result.dateKeys).toHaveLength(3);
    expect(new Set(result.dateKeys).size).toBe(3);

    const rows = await prisma.adReward.findMany({ where: { participantId } });
    expect(rows).toHaveLength(3);
  });

  it("is additive with an existing ad-watch reward on the same day", async () => {
    const participantId = await newParticipant();
    const at = new Date();
    const dateKey = getNepalDateKey(at);

    await prisma.adReward.create({
      data: {
        participantId,
        network: "TEST",
        externalTransactionId: `existing:${participantId}`,
        rewardSeconds: 60,
        dateKey,
      },
    });

    await grantBonusTime(participantId, 600, 1, at);

    const sum = await prisma.adReward.aggregate({
      where: { participantId, dateKey },
      _sum: { rewardSeconds: true },
    });
    expect(sum._sum.rewardSeconds).toBe(660);
  });
});
