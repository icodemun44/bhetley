import { randomUUID } from "node:crypto";
import type { CoinPurchaseAttempt } from "@prisma/client";
import { CoinLedgerEntryType, PaymentStatus } from "@nepchat/types";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import { checkEsewaTransactionStatus } from "../payments/esewa-client.js";
import { getEsewaEndpoints, getEsewaProductCode } from "../payments/esewa-config.js";
import {
  ESEWA_COMPLETE_STATUS,
  ESEWA_SIGNED_FIELD_NAMES,
  callbackTotalAmountMatches,
  signEsewaFields,
  verifyEsewaCallbackSignature,
  type EsewaCallbackPayload,
} from "../payments/esewa-signature.js";
import { getCoinPriceNpr } from "./coin-config.js";
import { creditWallet } from "./coin-wallet.service.js";

const RESOLVED_STATUSES: readonly PaymentStatus[] = [
  PaymentStatus.Success,
  PaymentStatus.Failed,
  PaymentStatus.Expired,
];

function isResolvedStatus(status: PaymentStatus): boolean {
  return RESOLVED_STATUSES.includes(status);
}

export interface EsewaFormFields {
  amount: number;
  taxAmount: number;
  totalAmount: number;
  transactionUuid: string;
  productCode: string;
  productServiceCharge: number;
  productDeliveryCharge: number;
  successUrl: string;
  failureUrl: string;
  signedFieldNames: string;
  signature: string;
  formUrl: string;
}

export interface InitiatedCoinPurchase {
  attempt: CoinPurchaseAttempt;
  form: EsewaFormFields;
}

export async function initiateCoinPurchase(
  userId: string,
  coins: number,
): Promise<InitiatedCoinPurchase> {
  const amountNpr = getCoinPriceNpr(coins);
  const productCode = getEsewaProductCode();
  const transactionUuid = randomUUID();
  const expiresAt = new Date(Date.now() + env.PAYMENT_ATTEMPT_EXPIRY_MINUTES * 60_000);

  const attempt = await prisma.coinPurchaseAttempt.create({
    data: {
      userId,
      coins,
      amountNpr,
      productCode,
      transactionUuid,
      status: PaymentStatus.Pending,
      expiresAt,
    },
  });

  const signature = signEsewaFields({ totalAmount: amountNpr, transactionUuid, productCode });
  const { formUrl } = getEsewaEndpoints();

  return {
    attempt,
    form: {
      amount: amountNpr,
      taxAmount: 0,
      totalAmount: amountNpr,
      transactionUuid,
      productCode,
      productServiceCharge: 0,
      productDeliveryCharge: 0,
      successUrl: `${env.WEB_APP_URL}/coins/purchase/success`,
      failureUrl: `${env.WEB_APP_URL}/coins/purchase/failure`,
      signedFieldNames: ESEWA_SIGNED_FIELD_NAMES,
      signature,
      formUrl,
    },
  };
}

async function creditCoinsFromPurchase(
  userId: string,
  coins: number,
  purchaseAttemptId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await creditWallet(tx, userId, coins);
    await tx.coinLedgerEntry.create({
      data: { userId, type: CoinLedgerEntryType.Purchase, amount: coins, purchaseAttemptId },
    });
  });
}

export interface ResolvedCoinPurchase {
  attempt: CoinPurchaseAttempt;
  alreadyResolved: boolean;
}

export async function resolveCoinPurchaseCallback(
  payload: EsewaCallbackPayload,
): Promise<ResolvedCoinPurchase> {
  const attempt = await prisma.coinPurchaseAttempt.findUnique({
    where: { transactionUuid: payload.transaction_uuid },
  });
  if (!attempt) throw AppError.notFound("Coin purchase attempt not found");

  if (isResolvedStatus(attempt.status as PaymentStatus)) {
    return { attempt, alreadyResolved: true };
  }

  if (!verifyEsewaCallbackSignature(payload)) {
    throw AppError.forbidden("Invalid payment signature");
  }

  if (
    !callbackTotalAmountMatches(payload, attempt.amountNpr) ||
    payload.product_code !== attempt.productCode
  ) {
    throw AppError.validation("Payment amount does not match the original attempt");
  }

  const reserved = await prisma.coinPurchaseAttempt.updateMany({
    where: { id: attempt.id, status: PaymentStatus.Pending },
    data: { status: PaymentStatus.Processing },
  });

  if (reserved.count === 0) {
    const current = await prisma.coinPurchaseAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
    });
    return { attempt: current, alreadyResolved: isResolvedStatus(current.status as PaymentStatus) };
  }

  const statusResult = await checkEsewaTransactionStatus(
    payload.transaction_uuid,
    attempt.amountNpr,
  );
  const nextStatus =
    statusResult?.status === ESEWA_COMPLETE_STATUS ? PaymentStatus.Success : PaymentStatus.Failed;

  const settled = await prisma.coinPurchaseAttempt.updateMany({
    where: { id: attempt.id, status: PaymentStatus.Processing },
    data:
      nextStatus === PaymentStatus.Success
        ? {
            status: PaymentStatus.Success,
            refId: statusResult?.refId ?? null,
            resolvedAt: new Date(),
          }
        : { status: PaymentStatus.Failed, resolvedAt: new Date() },
  });

  if (settled.count === 0) {
    const current = await prisma.coinPurchaseAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
    });
    return { attempt: current, alreadyResolved: isResolvedStatus(current.status as PaymentStatus) };
  }

  const resolved = await prisma.coinPurchaseAttempt.findUniqueOrThrow({
    where: { id: attempt.id },
  });

  if (nextStatus === PaymentStatus.Success) {
    await creditCoinsFromPurchase(attempt.userId, attempt.coins, attempt.id);
  }

  return { attempt: resolved, alreadyResolved: false };
}

export async function getCoinPurchaseAttemptForUser(
  userId: string,
  transactionUuid: string,
): Promise<CoinPurchaseAttempt> {
  const attempt = await prisma.coinPurchaseAttempt.findUnique({ where: { transactionUuid } });
  if (!attempt || attempt.userId !== userId) {
    throw AppError.notFound("Coin purchase attempt not found");
  }
  return attempt;
}

export async function reconcileStuckCoinPurchaseAttempts(at: Date = new Date()): Promise<number> {
  const stuck = await prisma.coinPurchaseAttempt.findMany({
    where: {
      status: { in: [PaymentStatus.Pending, PaymentStatus.Processing] },
      expiresAt: { lt: at },
    },
  });

  let resolvedCount = 0;

  for (const attempt of stuck) {
    const statusResult = await checkEsewaTransactionStatus(
      attempt.transactionUuid,
      attempt.amountNpr,
    );

    if (statusResult?.status === ESEWA_COMPLETE_STATUS) {
      const updated = await prisma.coinPurchaseAttempt.updateMany({
        where: {
          id: attempt.id,
          status: { in: [PaymentStatus.Pending, PaymentStatus.Processing] },
        },
        data: { status: PaymentStatus.Success, refId: statusResult.refId, resolvedAt: at },
      });

      if (updated.count > 0) {
        await creditCoinsFromPurchase(attempt.userId, attempt.coins, attempt.id);
        resolvedCount += 1;
      }
      continue;
    }

    const updated = await prisma.coinPurchaseAttempt.updateMany({
      where: { id: attempt.id, status: { in: [PaymentStatus.Pending, PaymentStatus.Processing] } },
      data: { status: PaymentStatus.Expired, resolvedAt: at },
    });
    if (updated.count > 0) resolvedCount += 1;
  }

  return resolvedCount;
}
