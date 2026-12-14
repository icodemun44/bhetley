import { randomUUID } from "node:crypto";
import { AdNetwork } from "@nepchat/types";
import { getNepalDateKey } from "@nepchat/utils";
import { prisma } from "../../shared/prisma/client.js";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface BonusTimeGrantResult {
  dateKeys: string[];
}

export async function grantBonusTime(
  participantId: string,
  secondsPerDay: number,
  days: number,
  at: Date = new Date(),
): Promise<BonusTimeGrantResult> {
  const dateKeys = Array.from({ length: days }, (_, index) =>
    getNepalDateKey(new Date(at.getTime() + index * MILLISECONDS_PER_DAY)),
  );

  await prisma.$transaction(
    dateKeys.map((dateKey) =>
      prisma.adReward.create({
        data: {
          participantId,
          network: AdNetwork.AdminGrant,
          externalTransactionId: `admin-grant:${randomUUID()}:${dateKey}`,
          rewardSeconds: secondsPerDay,
          dateKey,
        },
      }),
    ),
  );

  return { dateKeys };
}
