import type { CoinGift } from "@prisma/client";
import type { CursorPage } from "@nepchat/types";
import { CoinGiftStatus, CoinLedgerEntryType } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import { isBlockedPair } from "../safety/block.service.js";
import { hasAnyFollowRelation } from "../social/follow.service.js";
import { resolveOtherParticipantUser } from "../chat-session/service.js";
import { creditWallet, debitWalletIfSufficient } from "./coin-wallet.service.js";

export type SendGiftInput =
  | {
      mode: "session";
      chatSessionId: string;
      senderParticipantId: string;
      senderUserId: string;
      amount: number;
    }
  | {
      mode: "direct";
      recipientUserId: string;
      senderParticipantId: string;
      senderUserId: string;
      amount: number;
    };

interface ResolvedRecipient {
  userId: string;
  participantId: string;
}

async function resolveRecipient(input: SendGiftInput): Promise<ResolvedRecipient> {
  if (input.mode === "direct") {
    const user = await prisma.user.findUnique({
      where: { id: input.recipientUserId },
      select: { id: true, participantId: true },
    });
    if (!user) throw AppError.notFound("User not found");
    return { userId: user.id, participantId: user.participantId };
  }

  const result = await resolveOtherParticipantUser(input.chatSessionId, input.senderParticipantId);
  if (result.status === "not-participant") throw AppError.forbidden();
  if (result.status === "guest") {
    throw AppError.validation("Your chat partner isn't signed in and can't receive coins");
  }
  return { userId: result.recipientUserId, participantId: result.recipientParticipantId };
}

export async function sendGift(input: SendGiftInput): Promise<CoinGift> {
  const recipient = await resolveRecipient(input);

  if (recipient.userId === input.senderUserId) {
    throw AppError.validation("You can't send coins to yourself");
  }
  if (await isBlockedPair(input.senderParticipantId, recipient.participantId)) {
    throw AppError.forbidden();
  }
  if (
    input.mode === "direct" &&
    !(await hasAnyFollowRelation(input.senderUserId, recipient.userId))
  ) {
    throw AppError.forbidden("You can only send coins to a connection");
  }

  return prisma.$transaction(async (tx) => {
    const debited = await debitWalletIfSufficient(tx, input.senderUserId, input.amount);
    if (!debited) throw AppError.validation("Not enough coins");

    const gift = await tx.coinGift.create({
      data: {
        senderUserId: input.senderUserId,
        recipientUserId: recipient.userId,
        chatSessionId: input.mode === "session" ? input.chatSessionId : null,
        amount: input.amount,
        status: CoinGiftStatus.Pending,
      },
    });

    await tx.coinLedgerEntry.create({
      data: {
        userId: input.senderUserId,
        type: CoinLedgerEntryType.GiftSent,
        amount: -input.amount,
        coinGiftId: gift.id,
      },
    });

    return gift;
  });
}

export async function claimGift(giftId: string, claimingUserId: string): Promise<CoinGift> {
  const gift = await prisma.coinGift.findUnique({ where: { id: giftId } });
  if (!gift || gift.recipientUserId !== claimingUserId) {
    throw AppError.notFound("Gift not found");
  }

  const reserved = await prisma.coinGift.updateMany({
    where: { id: giftId, recipientUserId: claimingUserId, status: CoinGiftStatus.Pending },
    data: { status: CoinGiftStatus.Claimed, claimedAt: new Date() },
  });

  if (reserved.count === 0) {
    throw AppError.conflict("This gift has already been claimed");
  }

  await prisma.$transaction(async (tx) => {
    await creditWallet(tx, claimingUserId, gift.amount);
    await tx.coinLedgerEntry.create({
      data: {
        userId: claimingUserId,
        type: CoinLedgerEntryType.GiftReceived,
        amount: gift.amount,
        coinGiftId: gift.id,
      },
    });
  });

  return prisma.coinGift.findUniqueOrThrow({ where: { id: giftId } });
}

const GIFTS_PAGE_SIZE = 30;

export interface CoinGiftListItem {
  id: string;
  amount: number;
  status: CoinGiftStatus;
  createdAt: Date;
  claimedAt: Date | null;
  counterpartyUserId: string;
  counterpartyNickname: string | null;
}

interface GiftRow {
  id: string;
  amount: number;
  status: CoinGiftStatus;
  createdAt: Date;
  claimedAt: Date | null;
}

function toGiftsPage<TRow extends GiftRow>(
  rows: TRow[],
  pickCounterparty: (row: TRow) => { id: string; nickname: string | null },
): CursorPage<CoinGiftListItem> {
  const hasMore = rows.length > GIFTS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, GIFTS_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items = page.map((row) => {
    const counterparty = pickCounterparty(row);
    return {
      id: row.id,
      amount: row.amount,
      status: row.status,
      createdAt: row.createdAt,
      claimedAt: row.claimedAt,
      counterpartyUserId: counterparty.id,
      counterpartyNickname: counterparty.nickname,
    };
  });

  return { items, nextCursor };
}

export async function listReceivedGifts(
  userId: string,
  cursor: string | null,
): Promise<CursorPage<CoinGiftListItem>> {
  const rows = await prisma.coinGift.findMany({
    where: { recipientUserId: userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: GIFTS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { senderUser: { select: { id: true, nickname: true } } },
  });

  return toGiftsPage(
    rows.map((row) => ({ ...row, status: row.status as CoinGiftStatus })),
    (row) => row.senderUser,
  );
}

export async function listSentGifts(
  userId: string,
  cursor: string | null,
): Promise<CursorPage<CoinGiftListItem>> {
  const rows = await prisma.coinGift.findMany({
    where: { senderUserId: userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: GIFTS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: { recipientUser: { select: { id: true, nickname: true } } },
  });

  return toGiftsPage(
    rows.map((row) => ({ ...row, status: row.status as CoinGiftStatus })),
    (row) => row.recipientUser,
  );
}

export async function countClaimableGifts(userId: string): Promise<number> {
  return prisma.coinGift.count({
    where: { recipientUserId: userId, status: CoinGiftStatus.Pending },
  });
}
