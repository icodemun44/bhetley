import { Prisma } from "@prisma/client";
import { getNepalDateKey, verifyHmacSha256 } from "@nepchat/utils";
import type { AdNetwork } from "@nepchat/types";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";

const UNIQUE_CONSTRAINT_VIOLATION = "P2002";

export interface AdRewardCallbackInput {
  participantId: string;
  network: AdNetwork;
  externalTransactionId: string;
  rewardSeconds: number;
  signature: string;
}

export function buildAdRewardSignaturePayload(
  input: Omit<AdRewardCallbackInput, "signature">,
): string {
  return [
    input.network,
    input.externalTransactionId,
    input.participantId,
    input.rewardSeconds,
  ].join(":");
}

export function verifyAdRewardSignature(input: AdRewardCallbackInput): boolean {
  const payload = buildAdRewardSignaturePayload(input);
  return verifyHmacSha256(payload, input.signature, env.AD_REWARD_SIGNING_SECRET);
}

export async function grantAdReward(
  input: Omit<AdRewardCallbackInput, "signature">,
  at: Date = new Date(),
): Promise<void> {
  try {
    await prisma.adReward.create({
      data: {
        participantId: input.participantId,
        network: input.network,
        externalTransactionId: input.externalTransactionId,
        rewardSeconds: input.rewardSeconds,
        dateKey: getNepalDateKey(at),
      },
    });
  } catch (error) {
    const isDuplicateCallback =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === UNIQUE_CONSTRAINT_VIOLATION;
    if (!isDuplicateCallback) throw error;
  }
}

export async function getTodayAdRewardBonusSeconds(
  participantId: string,
  at: Date = new Date(),
): Promise<number> {
  const result = await prisma.adReward.aggregate({
    where: { participantId, dateKey: getNepalDateKey(at) },
    _sum: { rewardSeconds: true },
  });
  return result._sum.rewardSeconds ?? 0;
}
