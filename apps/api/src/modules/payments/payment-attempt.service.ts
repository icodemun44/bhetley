import { randomUUID } from "node:crypto";
import type { PaymentAttempt } from "@prisma/client";
import type { CursorPage } from "@nepchat/types";
import { PaymentStatus, type SubscriptionPlan } from "@nepchat/types";
import { env } from "../../shared/config/env.js";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import { activateOrExtendSubscriptionFromPayment } from "../usage/subscription.service.js";
import { checkEsewaTransactionStatus } from "./esewa-client.js";
import { getEsewaEndpoints, getEsewaProductCode } from "./esewa-config.js";
import {
  ESEWA_COMPLETE_STATUS,
  ESEWA_SIGNED_FIELD_NAMES,
  callbackTotalAmountMatches,
  signEsewaFields,
  verifyEsewaCallbackSignature,
  type EsewaCallbackPayload,
} from "./esewa-signature.js";
import {
  getPlanPeriodDays,
  getPlanPriceNpr,
  type PurchasableSubscriptionPlan,
} from "./plan-config.js";

const RESOLVED_STATUSES: readonly PaymentStatus[] = [
  PaymentStatus.Success,
  PaymentStatus.Failed,
  PaymentStatus.Expired,
];

function isResolvedStatus(status: PaymentStatus): boolean {
  return RESOLVED_STATUSES.includes(status);
}

function asPlan(plan: SubscriptionPlan): PurchasableSubscriptionPlan {
  return plan as PurchasableSubscriptionPlan;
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

export interface InitiatedPayment {
  attempt: PaymentAttempt;
  form: EsewaFormFields;
}

export async function initiatePayment(
  userId: string,
  plan: PurchasableSubscriptionPlan,
): Promise<InitiatedPayment> {
  const amountNpr = getPlanPriceNpr(plan);
  const productCode = getEsewaProductCode();
  const transactionUuid = randomUUID();
  const expiresAt = new Date(Date.now() + env.PAYMENT_ATTEMPT_EXPIRY_MINUTES * 60_000);

  const attempt = await prisma.paymentAttempt.create({
    data: {
      userId,
      plan,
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
      successUrl: `${env.WEB_APP_URL}/payments/success`,
      failureUrl: `${env.WEB_APP_URL}/payments/failure`,
      signedFieldNames: ESEWA_SIGNED_FIELD_NAMES,
      signature,
      formUrl,
    },
  };
}

export interface ResolvedPayment {
  attempt: PaymentAttempt;
  alreadyResolved: boolean;
}

export async function resolvePaymentCallback(
  payload: EsewaCallbackPayload,
): Promise<ResolvedPayment> {
  const attempt = await prisma.paymentAttempt.findUnique({
    where: { transactionUuid: payload.transaction_uuid },
  });
  if (!attempt) throw AppError.notFound("Payment attempt not found");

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

  const reserved = await prisma.paymentAttempt.updateMany({
    where: { id: attempt.id, status: PaymentStatus.Pending },
    data: { status: PaymentStatus.Processing },
  });

  if (reserved.count === 0) {
    const current = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    return { attempt: current, alreadyResolved: isResolvedStatus(current.status as PaymentStatus) };
  }

  const statusResult = await checkEsewaTransactionStatus(
    payload.transaction_uuid,
    attempt.amountNpr,
  );
  const nextStatus =
    statusResult?.status === ESEWA_COMPLETE_STATUS ? PaymentStatus.Success : PaymentStatus.Failed;

  const settled = await prisma.paymentAttempt.updateMany({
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
    const current = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    return { attempt: current, alreadyResolved: isResolvedStatus(current.status as PaymentStatus) };
  }

  const resolved = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });

  if (nextStatus === PaymentStatus.Success) {
    await activateOrExtendSubscriptionFromPayment(
      attempt.userId,
      asPlan(attempt.plan),
      getPlanPeriodDays(asPlan(attempt.plan)),
      attempt.id,
    );
  }

  return { attempt: resolved, alreadyResolved: false };
}

export async function getPaymentAttemptForUser(
  userId: string,
  transactionUuid: string,
): Promise<PaymentAttempt> {
  const attempt = await prisma.paymentAttempt.findUnique({ where: { transactionUuid } });
  if (!attempt || attempt.userId !== userId) throw AppError.notFound("Payment attempt not found");
  return attempt;
}

const ADMIN_PAYMENT_LOOKUP_PAGE_SIZE = 30;

export interface AdminPaymentLookupQuery {
  userId?: string;
  transactionUuid?: string;
  cursor: string | null;
}

export async function findPaymentAttemptsForAdmin(
  query: AdminPaymentLookupQuery,
): Promise<CursorPage<PaymentAttempt>> {
  const where: Record<string, unknown> = {};
  if (query.userId) where.userId = query.userId;
  if (query.transactionUuid) where.transactionUuid = query.transactionUuid;

  const rows = await prisma.paymentAttempt.findMany({
    where,
    orderBy: [{ initiatedAt: "desc" }, { id: "desc" }],
    take: ADMIN_PAYMENT_LOOKUP_PAGE_SIZE + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > ADMIN_PAYMENT_LOOKUP_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, ADMIN_PAYMENT_LOOKUP_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  return { items: page, nextCursor };
}

export async function reconcileStuckPaymentAttempts(at: Date = new Date()): Promise<number> {
  const stuck = await prisma.paymentAttempt.findMany({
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
      const updated = await prisma.paymentAttempt.updateMany({
        where: {
          id: attempt.id,
          status: { in: [PaymentStatus.Pending, PaymentStatus.Processing] },
        },
        data: { status: PaymentStatus.Success, refId: statusResult.refId, resolvedAt: at },
      });

      if (updated.count > 0) {
        await activateOrExtendSubscriptionFromPayment(
          attempt.userId,
          asPlan(attempt.plan),
          getPlanPeriodDays(asPlan(attempt.plan)),
          attempt.id,
          at,
        );
        resolvedCount += 1;
      }
      continue;
    }

    const updated = await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, status: { in: [PaymentStatus.Pending, PaymentStatus.Processing] } },
      data: { status: PaymentStatus.Expired, resolvedAt: at },
    });
    if (updated.count > 0) resolvedCount += 1;
  }

  return resolvedCount;
}
