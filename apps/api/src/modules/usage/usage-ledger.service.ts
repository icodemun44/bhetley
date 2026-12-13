import { getNepalDateKey } from "@nepchat/utils";
import { prisma } from "../../shared/prisma/client.js";

export async function getSecondsUsedToday(
  participantId: string,
  at: Date = new Date(),
): Promise<number> {
  const dateKey = getNepalDateKey(at);
  const row = await prisma.usageLedger.findUnique({
    where: { participantId_dateKey: { participantId, dateKey } },
  });
  return row?.secondsUsed ?? 0;
}

export async function accrueSeconds(
  participantId: string,
  seconds: number,
  at: Date = new Date(),
): Promise<number> {
  if (seconds <= 0) return getSecondsUsedToday(participantId, at);

  const dateKey = getNepalDateKey(at);
  const row = await prisma.usageLedger.upsert({
    where: { participantId_dateKey: { participantId, dateKey } },
    create: { participantId, dateKey, secondsUsed: seconds },
    update: { secondsUsed: { increment: seconds } },
  });
  return row.secondsUsed;
}
