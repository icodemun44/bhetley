import type { Subscription, SubscriptionEvent } from "@prisma/client";
import { SubscriptionEventType, SubscriptionStatus, type SubscriptionPlan } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

export async function hasActiveSubscription(userId: string | null): Promise<boolean> {
  if (!userId) return false;

  const subscription = await prisma.subscription.findUnique({ where: { userId } });
  if (!subscription || subscription.status !== SubscriptionStatus.Active) return false;
  if (subscription.currentPeriodEnd && subscription.currentPeriodEnd < new Date()) return false;

  return true;
}

export interface SubscriptionActivationResult {
  subscription: Subscription;
  event: SubscriptionEvent;
}

export async function activateOrExtendSubscriptionFromPayment(
  userId: string,
  plan: SubscriptionPlan,
  periodDays: number,
  paymentAttemptId: string,
  at: Date = new Date(),
): Promise<SubscriptionActivationResult> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.subscription.findUnique({ where: { userId } });
    const isCurrentlyActive =
      existing?.status === SubscriptionStatus.Active &&
      existing.currentPeriodEnd !== null &&
      existing.currentPeriodEnd > at;
    const periodStart =
      isCurrentlyActive && existing?.currentPeriodEnd ? existing.currentPeriodEnd : at;
    const newPeriodEnd = new Date(periodStart.getTime() + periodDays * 24 * 60 * 60 * 1000);

    const subscription = await tx.subscription.upsert({
      where: { userId },
      create: { userId, plan, status: SubscriptionStatus.Active, currentPeriodEnd: newPeriodEnd },
      update: { plan, status: SubscriptionStatus.Active, currentPeriodEnd: newPeriodEnd },
    });

    const event = await tx.subscriptionEvent.create({
      data: {
        subscriptionId: subscription.id,
        paymentAttemptId,
        type: existing ? SubscriptionEventType.Extended : SubscriptionEventType.Activated,
        previousPeriodEnd: existing?.currentPeriodEnd ?? null,
        newPeriodEnd,
      },
    });

    return { subscription, event };
  });
}
