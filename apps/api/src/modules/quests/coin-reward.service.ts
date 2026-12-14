import type { Prisma } from "@prisma/client";
import { CoinLedgerEntryType } from "@bhetly/types";
import { creditWallet } from "../coins/coin-wallet.service.js";

export async function payoutQuestReward(
  tx: Prisma.TransactionClient,
  userId: string,
  amount: number,
): Promise<void> {
  if (amount <= 0) return;

  await creditWallet(tx, userId, amount);
  await tx.coinLedgerEntry.create({
    data: { userId, type: CoinLedgerEntryType.QuestReward, amount },
  });
}
