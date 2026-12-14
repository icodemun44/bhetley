import { CoinLedgerEntryType } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";

export interface CoinGrantResult {
  balance: number;
}

export async function grantCoins(targetUserId: string, amount: number): Promise<CoinGrantResult> {
  return prisma.$transaction(async (tx) => {
    const wallet = await tx.coinWallet.upsert({
      where: { userId: targetUserId },
      create: { userId: targetUserId, balance: amount },
      update: { balance: { increment: amount } },
    });

    await tx.coinLedgerEntry.create({
      data: {
        userId: targetUserId,
        type: CoinLedgerEntryType.AdminGrant,
        amount,
      },
    });

    return { balance: wallet.balance };
  });
}
