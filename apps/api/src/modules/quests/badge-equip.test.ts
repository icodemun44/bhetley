import { afterAll, describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { BadgeKind, ParticipantKind } from "@bhetly/types";
import { hashForLookup } from "@bhetly/utils";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";
import { setEquippedBadge } from "./badge.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const createdBadgeIds: string[] = [];

afterAll(async () => {
  await prisma.badgeAward.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.badgeDefinition.deleteMany({ where: { id: { in: createdBadgeIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("setEquippedBadge", () => {
  it("equips exactly one badge at a time and can unequip with null", async () => {
    const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
    createdParticipantIds.push(participant.id);
    const phone = `+977-equip-${participant.id}`;
    const user = await prisma.user.create({
      data: {
        participantId: participant.id,
        phoneHash: hashForLookup(phone, env.HASH_SECRET),
        phoneEncrypted: "encrypted",
      },
    });
    createdUserIds.push(user.id);

    const [badgeA, badgeB] = await Promise.all([
      prisma.badgeDefinition.create({
        data: {
          kind: BadgeKind.Custom,
          titleKey: "test.equip.badge-a",
          descriptionKey: "test.equip.badge-a",
          iconKey: "test.equip.badge-a",
          requirement: Prisma.JsonNull,
        },
      }),
      prisma.badgeDefinition.create({
        data: {
          kind: BadgeKind.Custom,
          titleKey: "test.equip.badge-b",
          descriptionKey: "test.equip.badge-b",
          iconKey: "test.equip.badge-b",
          requirement: Prisma.JsonNull,
        },
      }),
    ]);
    createdBadgeIds.push(badgeA.id, badgeB.id);

    const [awardA, awardB] = await Promise.all([
      prisma.badgeAward.create({ data: { userId: user.id, badgeDefinitionId: badgeA.id } }),
      prisma.badgeAward.create({ data: { userId: user.id, badgeDefinitionId: badgeB.id } }),
    ]);

    await setEquippedBadge(user.id, awardA.id);
    let awards = await prisma.badgeAward.findMany({ where: { userId: user.id } });
    expect(awards.find((award) => award.id === awardA.id)?.equippedAt).not.toBeNull();
    expect(awards.find((award) => award.id === awardB.id)?.equippedAt).toBeNull();

    await setEquippedBadge(user.id, awardB.id);
    awards = await prisma.badgeAward.findMany({ where: { userId: user.id } });
    expect(awards.find((award) => award.id === awardA.id)?.equippedAt).toBeNull();
    expect(awards.find((award) => award.id === awardB.id)?.equippedAt).not.toBeNull();

    await setEquippedBadge(user.id, null);
    awards = await prisma.badgeAward.findMany({ where: { userId: user.id } });
    expect(awards.every((award) => award.equippedAt === null)).toBe(true);
  });

  it("rejects equipping a badge award that doesn't belong to this user", async () => {
    const participantA = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
    const participantB = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
    createdParticipantIds.push(participantA.id, participantB.id);

    const [userA, userB] = await Promise.all([
      prisma.user.create({
        data: {
          participantId: participantA.id,
          phoneHash: hashForLookup(`+977-equip-a-${participantA.id}`, env.HASH_SECRET),
          phoneEncrypted: "encrypted",
        },
      }),
      prisma.user.create({
        data: {
          participantId: participantB.id,
          phoneHash: hashForLookup(`+977-equip-b-${participantB.id}`, env.HASH_SECRET),
          phoneEncrypted: "encrypted",
        },
      }),
    ]);
    createdUserIds.push(userA.id, userB.id);

    const badge = await prisma.badgeDefinition.create({
      data: {
        kind: BadgeKind.Custom,
        titleKey: "test.equip.badge-c",
        descriptionKey: "test.equip.badge-c",
        iconKey: "test.equip.badge-c",
        requirement: Prisma.JsonNull,
      },
    });
    createdBadgeIds.push(badge.id);

    const award = await prisma.badgeAward.create({
      data: { userId: userA.id, badgeDefinitionId: badge.id },
    });

    await expect(setEquippedBadge(userB.id, award.id)).rejects.toThrow();
  });
});
