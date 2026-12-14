import type { Prisma, Subscription, SubscriptionEvent } from "@prisma/client";
import {
  SubscriptionEventType,
  SubscriptionStatus,
  type NepalCity,
  type SubscriptionPlan,
} from "@bhetly/types";
import { prisma } from "../../shared/prisma/client.js";

export interface SubscriptionStatusResult {
  isActive: boolean;
  plan: SubscriptionPlan | null;
  currentPeriodEnd: Date | null;
  targetCity: NepalCity | null;
}

export async function getSubscriptionStatus(userId: string): Promise<SubscriptionStatusResult> {
  const subscription = await prisma.subscription.findUnique({ where: { userId } });
  return {
    isActive: isSubscriptionActive(subscription),
    plan: subscription?.plan ?? null,
    currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
    targetCity: isSubscriptionActive(subscription) ? (subscription?.targetCity ?? null) : null,
  };
}

export function isSubscriptionActive(
  subscription: Pick<Subscription, "status" | "currentPeriodEnd"> | null,
  now: Date = new Date(),
): boolean {
  if (!subscription || subscription.status !== SubscriptionStatus.Active) return false;
  if (subscription.currentPeriodEnd && subscription.currentPeriodEnd < now) return false;
  return true;
}

export async function hasActiveSubscription(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  const subscription = await prisma.subscription.findUnique({ where: { userId } });
  return isSubscriptionActive(subscription);
}

export async function getTargetCity(userId: string | null): Promise<NepalCity | null> {
  if (!userId) return null;
  const subscription = await prisma.subscription.findUnique({ where: { userId } });
  if (!isSubscriptionActive(subscription)) return null;
  return subscription?.targetCity ?? null;
}

export async function setTargetCity(userId: string, city: NepalCity | null): Promise<void> {
  await prisma.subscription.update({ where: { userId }, data: { targetCity: city } });
}

export function activeSubscriptionUserFilter(now: Date = new Date()): Prisma.UserWhereInput {
  return {
    subscription: {
      status: SubscriptionStatus.Active,
      OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
    },
  };
}

export interface SubscriptionActivationResult {
  subscription: Subscription;
  event: SubscriptionEvent;
}

export async function activateOrExtendSubscriptionFromPayment(
  userId: string,
  plan: SubscriptionPlan,
  periodDays: number,
  paymentAttemptId: string | null,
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
