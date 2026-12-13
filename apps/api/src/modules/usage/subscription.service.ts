import { SubscriptionStatus } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

export async function hasActiveSubscription(userId: string | null): Promise<boolean> {
  if (!userId) return false;

  const subscription = await prisma.subscription.findUnique({ where: { userId } });
  if (!subscription || subscription.status !== SubscriptionStatus.Active) return false;
  if (subscription.currentPeriodEnd && subscription.currentPeriodEnd < new Date()) return false;

  return true;
}
