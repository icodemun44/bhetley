import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { ParticipantKind, PaymentStatus, SubscriptionPlan } from "@nepchat/types";
import { encryptWithKey, hashForLookup, signHmacSha256 } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { getEsewaSecretKey } from "./esewa-config.js";
import { decodeEsewaCallbackData } from "./esewa-signature.js";
import {
  initiatePayment,
  reconcileStuckPaymentAttempts,
  resolvePaymentCallback,
} from "./payment-attempt.service.js";

const createdUserIds: string[] = [];
const createdParticipantIds: string[] = [];

async function newUser(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977${Math.floor(9_600_000_000 + Math.random() * 99_999_999)}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PHONE_ENCRYPTION_KEY),
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

const CALLBACK_SIGNED_FIELD_NAMES =
  "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names";

function callbackData(fields: {
  totalAmount: number | string;
  transactionUuid: string;
  productCode: string;
  status?: string;
  signedFieldNames?: string;
  signature?: string;
}): string {
  const signedFieldNames = fields.signedFieldNames ?? CALLBACK_SIGNED_FIELD_NAMES;
  const payload: Record<string, string> = {
    transaction_code: "ref-000",
    status: fields.status ?? "COMPLETE",
    total_amount: String(fields.totalAmount),
    transaction_uuid: fields.transactionUuid,
    product_code: fields.productCode,
    signed_field_names: signedFieldNames,
  };

  const message = signedFieldNames
    .split(",")
    .map((field) => `${field}=${payload[field]}`)
    .join(",");
  const signature = fields.signature ?? signHmacSha256(message, getEsewaSecretKey());

  return Buffer.from(JSON.stringify({ ...payload, signature })).toString("base64");
}

function mockEsewaStatus(status: string, refId = "ref-000"): void {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        product_code: env.ESEWA_MODE === "sandbox" ? "EPAYTEST" : env.ESEWA_PRODUCT_CODE,
        transaction_uuid: "irrelevant",
        total_amount: 0,
        status,
        ref_id: refId,
      }),
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(async () => {
  await prisma.subscriptionEvent.deleteMany({
    where: { subscription: { userId: { in: createdUserIds } } },
  });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.paymentAttempt.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("initiatePayment", () => {
  it("server-derives the amount and signs it - never trusts a client-supplied price", async () => {
    const userId = await newUser();
    const { attempt, form } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);

    expect(attempt.amountNpr).toBe(env.SUBSCRIPTION_PREMIUM_MONTHLY_PRICE_NPR);
    expect(form.totalAmount).toBe(env.SUBSCRIPTION_PREMIUM_MONTHLY_PRICE_NPR);
    expect(form.transactionUuid).toBe(attempt.transactionUuid);
    expect(attempt.status).toBe(PaymentStatus.Pending);
  });
});

describe("resolvePaymentCallback", () => {
  it("verifies, confirms, and activates a subscription on a genuine success callback", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);
    mockEsewaStatus("COMPLETE");

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    const result = await resolvePaymentCallback(payload);

    expect(result.attempt.status).toBe(PaymentStatus.Success);
    expect(result.alreadyResolved).toBe(false);

    const subscription = await prisma.subscription.findUnique({ where: { userId } });
    expect(subscription?.status).toBe("ACTIVE");
    expect(subscription?.currentPeriodEnd).not.toBeNull();
  });

  it("does not double-activate when the reconciliation job settles the attempt mid-flight", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => {
        await prisma.paymentAttempt.updateMany({
          where: { id: attempt.id, status: PaymentStatus.Processing },
          data: {
            status: PaymentStatus.Success,
            refId: "reconcile-won-the-race",
            resolvedAt: new Date(),
          },
        });
        const subscription = await prisma.subscription.upsert({
          where: { userId },
          create: {
            userId,
            status: "ACTIVE",
            currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
          },
          update: { status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000) },
        });
        await prisma.subscriptionEvent.create({
          data: {
            subscriptionId: subscription.id,
            paymentAttemptId: attempt.id,
            type: "ACTIVATED",
            newPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
          },
        });

        return {
          ok: true,
          json: async () => ({
            product_code: "EPAYTEST",
            transaction_uuid: attempt.transactionUuid,
            total_amount: attempt.amountNpr,
            status: "COMPLETE",
            ref_id: "callback-lost-the-race",
          }),
        };
      }),
    );

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    const result = await resolvePaymentCallback(payload);

    expect(result.attempt.refId).toBe("reconcile-won-the-race");

    const eventCount = await prisma.subscriptionEvent.count({
      where: { paymentAttemptId: attempt.id },
    });
    expect(eventCount).toBe(1);
  });

  it("a duplicate callback for an already-resolved attempt is a no-op", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);
    mockEsewaStatus("COMPLETE");

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    await resolvePaymentCallback(payload);
    const secondResult = await resolvePaymentCallback(payload);

    expect(secondResult.alreadyResolved).toBe(true);
    expect(secondResult.attempt.status).toBe(PaymentStatus.Success);

    const eventCount = await prisma.subscriptionEvent.count({
      where: { paymentAttemptId: attempt.id },
    });
    expect(eventCount).toBe(1);
  });

  it("rejects a callback whose amount doesn't match the original attempt, even with an internally-consistent signature", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);

    const tamperedAmount = attempt.amountNpr * 100;
    const data = callbackData({
      totalAmount: tamperedAmount,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    await expect(resolvePaymentCallback(payload)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });

    const unchanged = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(unchanged.status).toBe(PaymentStatus.Pending);
  });

  it("rejects a forged signature and leaves the attempt pending", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
      signature: "forged-signature-not-hmac",
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    await expect(resolvePaymentCallback(payload)).rejects.toMatchObject({ code: "FORBIDDEN" });

    const unchanged = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(unchanged.status).toBe(PaymentStatus.Pending);
  });

  it("marks the attempt failed when eSewa's status API does not confirm completion", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);
    mockEsewaStatus("PENDING");

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    const result = await resolvePaymentCallback(payload);
    expect(result.attempt.status).toBe(PaymentStatus.Failed);
  });
});

describe("reconcileStuckPaymentAttempts", () => {
  it("expires a pending attempt that has been stuck past its expiry with no confirmation", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);
    await prisma.paymentAttempt.update({
      where: { id: attempt.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    mockEsewaStatus("NOT_FOUND");

    const resolvedCount = await reconcileStuckPaymentAttempts();
    expect(resolvedCount).toBeGreaterThanOrEqual(1);

    const resolved = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(resolved.status).toBe(PaymentStatus.Expired);
  });

  it("resolves a stuck attempt as success if eSewa confirms completion late", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);
    await prisma.paymentAttempt.update({
      where: { id: attempt.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    mockEsewaStatus("COMPLETE");

    await reconcileStuckPaymentAttempts();

    const resolved = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(resolved.status).toBe(PaymentStatus.Success);

    const subscription = await prisma.subscription.findUnique({ where: { userId } });
    expect(subscription?.status).toBe("ACTIVE");
  });

  it("leaves a still-fresh pending attempt untouched", async () => {
    const userId = await newUser();
    const { attempt } = await initiatePayment(userId, SubscriptionPlan.PremiumMonthly);

    await reconcileStuckPaymentAttempts();

    const unchanged = await prisma.paymentAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(unchanged.status).toBe(PaymentStatus.Pending);
  });
});
