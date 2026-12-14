import type { Prisma } from "@prisma/client";
import { CoinLedgerEntryType, type SessionEndReason } from "@bhetly/types";
import { env } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";
import { prisma } from "../../shared/prisma/client.js";
import { creditWallet } from "../coins/coin-wallet.service.js";
import {
  MIN_SESSION_DURATION_FOR_REFERRAL_SECONDS,
  REFEREE_REWARD_COINS,
  REFERRAL_EXCLUDED_END_REASONS,
  REFERRER_REWARD_COINS,
} from "./constants.js";
import { generateUniqueReferralCode } from "./referral-code.js";

export async function resolveReferrer(
  tx: Prisma.TransactionClient,
  referralCode: string | null,
): Promise<string | null> {
  if (!referralCode) return null;
  const referrer = await tx.user.findUnique({
    where: { referralCode },
    select: { id: true },
  });
  return referrer?.id ?? null;
}

export async function createReferralCode(tx: Prisma.TransactionClient): Promise<string> {
  return generateUniqueReferralCode(tx);
}

async function activateReferralIfEligible(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { referredById: true, referralActivatedAt: true },
  });
  if (!user?.referredById || user.referralActivatedAt) return;
  const referrerId = user.referredById;

  await prisma.$transaction(async (tx) => {
    const activated = await tx.user.updateMany({
      where: { id: userId, referralActivatedAt: null },
      data: { referralActivatedAt: new Date() },
    });
    if (activated.count === 0) return;

    await creditWallet(tx, userId, REFEREE_REWARD_COINS);
    await tx.coinLedgerEntry.create({
      data: { userId, type: CoinLedgerEntryType.ReferralReward, amount: REFEREE_REWARD_COINS },
    });

    await creditWallet(tx, referrerId, REFERRER_REWARD_COINS);
    await tx.coinLedgerEntry.create({
      data: {
        userId: referrerId,
        type: CoinLedgerEntryType.ReferralReward,
        amount: REFERRER_REWARD_COINS,
      },
    });
  });
}

export interface SessionReferralEventInput {
  reason: SessionEndReason;
  connectedAt: Date | null;
  endedAt: Date;
  userIdA: string | null;
  userIdB: string | null;
}

export async function recordSessionReferralEvent(input: SessionReferralEventInput): Promise<void> {
  try {
    if (!input.connectedAt) return;
    if (REFERRAL_EXCLUDED_END_REASONS.has(input.reason)) return;

    const durationSeconds = Math.floor(
      (input.endedAt.getTime() - input.connectedAt.getTime()) / 1000,
    );
    if (durationSeconds < MIN_SESSION_DURATION_FOR_REFERRAL_SECONDS) return;

    if (input.userIdA) await activateReferralIfEligible(input.userIdA);
    if (input.userIdB) await activateReferralIfEligible(input.userIdB);
  } catch (error) {
    logger.error({ err: error }, "referrals: failed to record session event");
  }
}

export interface ReferralSummary {
  code: string;
  shareUrl: string;
  referredCount: number;
  activatedCount: number;
  coinsEarned: number;
}

async function ensureReferralCode(userId: string, existingCode: string | null): Promise<string> {
  if (existingCode) return existingCode;

  return prisma.$transaction(async (tx) => {
    const code = await generateUniqueReferralCode(tx);
    await tx.user.update({ where: { id: userId }, data: { referralCode: code } });
    return code;
  });
}

export async function getReferralSummary(userId: string): Promise<ReferralSummary> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { referralCode: true },
  });

  const code = await ensureReferralCode(userId, user.referralCode);

  const [referredCount, activatedCount, earnedAggregate] = await Promise.all([
    prisma.user.count({ where: { referredById: userId } }),
    prisma.user.count({ where: { referredById: userId, referralActivatedAt: { not: null } } }),
    prisma.coinLedgerEntry.aggregate({
      where: { userId, type: CoinLedgerEntryType.ReferralReward },
      _sum: { amount: true },
    }),
  ]);

  return {
    code,
    shareUrl: `${env.WEB_APP_URL}/?ref=${code}`,
    referredCount,
    activatedCount,
    coinsEarned: earnedAggregate._sum.amount ?? 0,
  };
}
