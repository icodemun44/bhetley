import { afterAll, describe, expect, it } from "vitest";
import {
  ParticipantKind,
  QuestCategory,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@bhetly/types";
import { hashForLookup } from "@bhetly/utils";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { recordDurationEvent } from "./progress.service.js";
import { questCacheStore } from "./quest-cache.store.js";

const TEMPLATE_ID = "test-premium-reward-duration";
const DURATION_TARGET_SECONDS = 30;
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

const mockIo = { to: () => ({ emit: () => undefined }) } as unknown as AppSocketServer;

afterAll(async () => {
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.questAssignment.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.userProgress.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.questTemplate.deleteMany({ where: { id: TEMPLATE_ID } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function createTestUser(label: string): Promise<{ userId: string; participantId: string }> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-premium-reward-${participant.id}`;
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

describe("premium coin bonus on quest completion", () => {
  it("pays the base reward to a free user and base+bonus to a premium subscriber", async () => {
    await prisma.questTemplate.create({
      data: {
        id: TEMPLATE_ID,
        category: QuestCategory.Duration,
        titleKey: "test.premium-reward.title",
        descriptionKey: "test.premium-reward.description",
        targetCount: DURATION_TARGET_SECONDS,
        xpReward: 10,
        coinReward: 10,
        premiumCoinBonus: 5,
      },
    });
    await questCacheStore.reset();

    const freeUser = await createTestUser("premium-reward-free");
    const premiumUser = await createTestUser("premium-reward-premium");
    await prisma.subscription.create({
      data: {
        userId: premiumUser.userId,
        plan: SubscriptionPlan.PremiumMonthly,
        status: SubscriptionStatus.Active,
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    await recordDurationEvent(freeUser.userId, DURATION_TARGET_SECONDS, "socket-free", mockIo);
    await recordDurationEvent(
      premiumUser.userId,
      DURATION_TARGET_SECONDS,
      "socket-premium",
      mockIo,
    );

    const [freeWallet, premiumWallet] = await Promise.all([
      prisma.coinWallet.findUniqueOrThrow({ where: { userId: freeUser.userId } }),
      prisma.coinWallet.findUniqueOrThrow({ where: { userId: premiumUser.userId } }),
    ]);

    expect(freeWallet.balance).toBe(10);
    expect(premiumWallet.balance).toBe(15);
  });
});
