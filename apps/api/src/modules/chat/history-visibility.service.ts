import { prisma } from "../../shared/prisma/client.js";

export async function getHistoryVisibility(userId: string): Promise<boolean> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { hideFromMatchHistory: true },
  });
  return user.hideFromMatchHistory;
}

export async function setHistoryVisibility(userId: string, hidden: boolean): Promise<boolean> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { hideFromMatchHistory: hidden },
    select: { hideFromMatchHistory: true },
  });
  return user.hideFromMatchHistory;
}
