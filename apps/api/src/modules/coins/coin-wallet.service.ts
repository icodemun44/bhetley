import type { Prisma } from "@prisma/client";
import { prisma } from "../../shared/prisma/client.js";

export async function getBalance(userId: string): Promise<number> {
  const wallet = await prisma.coinWallet.findUnique({
    where: { userId },
    select: { balance: true },
  });
  return wallet?.balance ?? 0;
}

export async function debitWalletIfSufficient(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
): Promise<boolean> {
  await tx.coinWallet.upsert({
    where: { userId },
    create: { userId, balance: 0 },
    update: {},
  });

  const result = await tx.coinWallet.updateMany({
    where: { userId, balance: { gte: amount } },
    data: { balance: { decrement: amount } },
  });

  return result.count > 0;
}

export async function creditWallet(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
): Promise<void> {
  await tx.coinWallet.upsert({
    where: { userId },
    create: { userId, balance: amount },
    update: { balance: { increment: amount } },
  });
}
