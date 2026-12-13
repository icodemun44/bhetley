import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { ParticipantKind, PaymentStatus } from "@nepchat/types";
import { encryptWithKey, hashForLookup, signHmacSha256 } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { getEsewaSecretKey } from "../payments/esewa-config.js";
import { decodeEsewaCallbackData } from "../payments/esewa-signature.js";
import {
  initiateCoinPurchase,
  reconcileStuckCoinPurchaseAttempts,
  resolveCoinPurchaseCallback,
} from "./coin-purchase.service.js";
import { getBalance } from "./coin-wallet.service.js";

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
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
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
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinPurchaseAttempt.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("initiateCoinPurchase", () => {
  it("server-derives the amount from the coin count and rate - never trusts a client-supplied price", async () => {
    const userId = await newUser();
    const { attempt, form } = await initiateCoinPurchase(userId, 250);

    expect(attempt.coins).toBe(250);
    expect(attempt.amountNpr).toBe(250 * env.COIN_TO_NPR_RATE);
    expect(form.totalAmount).toBe(250 * env.COIN_TO_NPR_RATE);
    expect(attempt.status).toBe(PaymentStatus.Pending);
  });
});

describe("resolveCoinPurchaseCallback", () => {
  it("verifies, confirms, and credits the wallet on a genuine success callback", async () => {
    const userId = await newUser();
    const { attempt } = await initiateCoinPurchase(userId, 100);
    mockEsewaStatus("COMPLETE");

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    const result = await resolveCoinPurchaseCallback(payload);

    expect(result.attempt.status).toBe(PaymentStatus.Success);
    expect(result.alreadyResolved).toBe(false);
    expect(await getBalance(userId)).toBe(100);
  });

  it("does not double-credit when the reconciliation job settles the attempt mid-flight", async () => {
    const userId = await newUser();
    const { attempt } = await initiateCoinPurchase(userId, 100);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => {
        await prisma.coinPurchaseAttempt.updateMany({
          where: { id: attempt.id, status: PaymentStatus.Processing },
          data: {
            status: PaymentStatus.Success,
            refId: "reconcile-won-the-race",
            resolvedAt: new Date(),
          },
        });
        await prisma.$transaction(async (tx) => {
          await tx.coinWallet.upsert({
            where: { userId },
            create: { userId, balance: attempt.coins },
            update: { balance: { increment: attempt.coins } },
          });
          await tx.coinLedgerEntry.create({
            data: {
              userId,
              type: "PURCHASE",
              amount: attempt.coins,
              purchaseAttemptId: attempt.id,
            },
          });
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

    const result = await resolveCoinPurchaseCallback(payload);

    expect(result.attempt.refId).toBe("reconcile-won-the-race");
    expect(await getBalance(userId)).toBe(attempt.coins);

    const entryCount = await prisma.coinLedgerEntry.count({
      where: { purchaseAttemptId: attempt.id },
    });
    expect(entryCount).toBe(1);
  });

  it("a duplicate callback for an already-resolved attempt is a no-op", async () => {
    const userId = await newUser();
    const { attempt } = await initiateCoinPurchase(userId, 100);
    mockEsewaStatus("COMPLETE");

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    await resolveCoinPurchaseCallback(payload);
    const secondResult = await resolveCoinPurchaseCallback(payload);

    expect(secondResult.alreadyResolved).toBe(true);
    expect(await getBalance(userId)).toBe(100);
  });

  it("rejects a callback whose amount doesn't match the original attempt", async () => {
    const userId = await newUser();
    const { attempt } = await initiateCoinPurchase(userId, 100);

    const tamperedAmount = attempt.amountNpr * 100;
    const data = callbackData({
      totalAmount: tamperedAmount,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    await expect(resolveCoinPurchaseCallback(payload)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    expect(await getBalance(userId)).toBe(0);
  });

  it("rejects a forged signature and leaves the attempt pending", async () => {
    const userId = await newUser();
    const { attempt } = await initiateCoinPurchase(userId, 100);

    const data = callbackData({
      totalAmount: attempt.amountNpr,
      transactionUuid: attempt.transactionUuid,
      productCode: attempt.productCode,
      signature: "forged-signature-not-hmac",
    });
    const payload = decodeEsewaCallbackData(data);
    if (!payload) throw new Error("expected a decodable payload");

    await expect(resolveCoinPurchaseCallback(payload)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(await getBalance(userId)).toBe(0);
  });
});

describe("reconcileStuckCoinPurchaseAttempts", () => {
  it("expires a pending attempt stuck past its expiry with no confirmation", async () => {
    const userId = await newUser();
    const { attempt } = await initiateCoinPurchase(userId, 100);
    await prisma.coinPurchaseAttempt.update({
      where: { id: attempt.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    mockEsewaStatus("NOT_FOUND");

    const resolvedCount = await reconcileStuckCoinPurchaseAttempts();
    expect(resolvedCount).toBeGreaterThanOrEqual(1);

    const resolved = await prisma.coinPurchaseAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
    });
    expect(resolved.status).toBe(PaymentStatus.Expired);
  });

  it("credits the wallet exactly once when eSewa confirms completion late", async () => {
    const userId = await newUser();
    const { attempt } = await initiateCoinPurchase(userId, 100);
    await prisma.coinPurchaseAttempt.update({
      where: { id: attempt.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    mockEsewaStatus("COMPLETE");

    await reconcileStuckCoinPurchaseAttempts();

    const resolved = await prisma.coinPurchaseAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
    });
    expect(resolved.status).toBe(PaymentStatus.Success);
    expect(await getBalance(userId)).toBe(100);
  });
});
