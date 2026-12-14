import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind, SubscriptionPlan } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";
import { grantSubscription } from "./subscription-grant.service.js";

const createdUserIds: string[] = [];
const createdParticipantIds: string[] = [];

afterAll(async () => {
  await prisma.subscriptionEvent.deleteMany({
    where: { subscription: { userId: { in: createdUserIds } } },
  });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUser(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);
  const user = await prisma.user.create({ data: { participantId: participant.id } });
  createdUserIds.push(user.id);
  return user.id;
}

describe("grantSubscription", () => {
  it("activates a subscription for a user with none", async () => {
    const userId = await newUser();
    const at = new Date("2026-01-01T00:00:00Z");

    const result = await grantSubscription(userId, SubscriptionPlan.PremiumMonthly, 30, at);

    expect(result.event.type).toBe("ACTIVATED");
    expect(result.subscription.currentPeriodEnd?.toISOString()).toBe(
      new Date("2026-01-31T00:00:00Z").toISOString(),
    );
  });

  it("extends from the later of now or the current period end, not from now", async () => {
    const userId = await newUser();
    const firstGrantAt = new Date("2026-01-01T00:00:00Z");
    await grantSubscription(userId, SubscriptionPlan.PremiumMonthly, 30, firstGrantAt);

    const secondGrantAt = new Date("2026-01-05T00:00:00Z");
    const result = await grantSubscription(
      userId,
      SubscriptionPlan.PremiumMonthly,
      10,
      secondGrantAt,
    );

    expect(result.event.type).toBe("EXTENDED");
    expect(result.subscription.currentPeriodEnd?.toISOString()).toBe(
      new Date("2026-02-10T00:00:00Z").toISOString(),
    );
  });

  it("does not set a paymentAttemptId on the created event", async () => {
    const userId = await newUser();
    const result = await grantSubscription(userId, SubscriptionPlan.PremiumMonthly, 30);
    expect(result.event.paymentAttemptId).toBeNull();
  });
});
