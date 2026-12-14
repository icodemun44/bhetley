import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { ParticipantKind } from "@bhetly/types";
import { hashForLookup, signHmacSha256 } from "@bhetly/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { getEsewaSecretKey } from "./esewa-config.js";
import { ESEWA_SIGNED_FIELD_NAMES } from "./esewa-signature.js";

const CALLBACK_SIGNED_FIELD_NAMES =
  "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names";

function realisticCallbackPayload(fields: {
  transactionCode: string;
  totalAmount: number;
  transactionUuid: string;
  productCode: string;
  signature?: string;
}): Record<string, string> {
  const payload: Record<string, string> = {
    transaction_code: fields.transactionCode,
    status: "COMPLETE",
    total_amount: String(fields.totalAmount),
    transaction_uuid: fields.transactionUuid,
    product_code: fields.productCode,
    signed_field_names: CALLBACK_SIGNED_FIELD_NAMES,
  };

  const message = CALLBACK_SIGNED_FIELD_NAMES.split(",")
    .map((field) => `${field}=${payload[field]}`)
    .join(",");

  return {
    ...payload,
    signature: fields.signature ?? signHmacSha256(message, getEsewaSecretKey()),
  };
}

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

interface TestUser {
  id: string;
  cookie: string;
}

async function newAuthenticatedUser(label: string): Promise<TestUser> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-payments-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: "encrypted",
      nickname: label,
    },
  });
  createdUserIds.push(user.id);

  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  return { id: user.id, cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}` };
}

function mockEsewaStatusOk(status: string): void {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        product_code: "EPAYTEST",
        transaction_uuid: "irrelevant",
        total_amount: 0,
        status,
        ref_id: "ref-http-000",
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
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("GET /payments/plans", () => {
  it("lists the purchasable plans with server-computed pricing", async () => {
    const response = await request(app).get("/payments/plans");
    expect(response.status).toBe(200);
    expect(response.body.data.plans).toEqual([
      {
        plan: "PREMIUM_MONTHLY",
        priceNpr: env.SUBSCRIPTION_PREMIUM_MONTHLY_PRICE_NPR,
        periodDays: 30,
      },
    ]);
  });
});

describe("POST /payments/initiate", () => {
  it("rejects an unauthenticated request", async () => {
    const response = await request(app)
      .post("/payments/initiate")
      .send({ plan: "PREMIUM_MONTHLY" });
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("creates a pending attempt with a server-signed form for a signed-in user", async () => {
    const user = await newAuthenticatedUser("initiator");

    const response = await request(app)
      .post("/payments/initiate")
      .set("Cookie", user.cookie)
      .send({ plan: "PREMIUM_MONTHLY" });

    expect(response.status).toBe(201);
    expect(response.body.data.form.totalAmount).toBe(env.SUBSCRIPTION_PREMIUM_MONTHLY_PRICE_NPR);
    expect(response.body.data.form.signedFieldNames).toBe(ESEWA_SIGNED_FIELD_NAMES);
    expect(response.body.data.transactionUuid).toBe(response.body.data.form.transactionUuid);

    const stored = await prisma.paymentAttempt.findUnique({
      where: { transactionUuid: response.body.data.transactionUuid },
    });
    expect(stored?.userId).toBe(user.id);
    expect(stored?.status).toBe("PENDING");
  });
});

describe("POST /payments/callback", () => {
  it("walks a sandbox payment through initiate -> callback -> subscription activation, end to end", async () => {
    const user = await newAuthenticatedUser("full-flow");

    const initiateResponse = await request(app)
      .post("/payments/initiate")
      .set("Cookie", user.cookie)
      .send({ plan: "PREMIUM_MONTHLY" });
    const { transactionUuid, form } = initiateResponse.body.data;

    mockEsewaStatusOk("COMPLETE");

    const callbackPayload = realisticCallbackPayload({
      transactionCode: "ref-http-000",
      totalAmount: form.totalAmount,
      transactionUuid,
      productCode: form.productCode,
    });
    const data = Buffer.from(JSON.stringify(callbackPayload)).toString("base64");

    const callbackResponse = await request(app).post("/payments/callback").send({ data });
    expect(callbackResponse.status).toBe(200);
    expect(callbackResponse.body.data.status).toBe("SUCCESS");

    const subscription = await prisma.subscription.findUnique({ where: { userId: user.id } });
    expect(subscription?.status).toBe("ACTIVE");

    const duplicateCallbackResponse = await request(app).post("/payments/callback").send({ data });
    expect(duplicateCallbackResponse.status).toBe(200);
    expect(duplicateCallbackResponse.body.data.alreadyResolved).toBe(true);

    const eventCount = await prisma.subscriptionEvent.count({
      where: {
        paymentAttemptId: (
          await prisma.paymentAttempt.findUniqueOrThrow({ where: { transactionUuid } })
        ).id,
      },
    });
    expect(eventCount).toBe(1);
  });

  it("rejects a callback with a forged signature over HTTP", async () => {
    const user = await newAuthenticatedUser("forged-http");

    const initiateResponse = await request(app)
      .post("/payments/initiate")
      .set("Cookie", user.cookie)
      .send({ plan: "PREMIUM_MONTHLY" });
    const { transactionUuid, form } = initiateResponse.body.data;

    const callbackPayload = realisticCallbackPayload({
      transactionCode: "ref-http-001",
      totalAmount: form.totalAmount,
      transactionUuid,
      productCode: form.productCode,
      signature: "forged",
    });
    const data = Buffer.from(JSON.stringify(callbackPayload)).toString("base64");

    const response = await request(app).post("/payments/callback").send({ data });
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

describe("GET /payments/subscription", () => {
  it("rejects an unauthenticated request", async () => {
    const response = await request(app).get("/payments/subscription");
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("reports no active subscription for a user who never bought one", async () => {
    const user = await newAuthenticatedUser("no-subscription");

    const response = await request(app).get("/payments/subscription").set("Cookie", user.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      isActive: false,
      plan: null,
      currentPeriodEnd: null,
      targetCity: null,
    });
  });

  it("reports an active subscription once granted", async () => {
    const user = await newAuthenticatedUser("active-subscription");
    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await prisma.subscription.create({
      data: {
        userId: user.id,
        plan: "PREMIUM_MONTHLY",
        status: "ACTIVE",
        currentPeriodEnd: periodEnd,
      },
    });

    const response = await request(app).get("/payments/subscription").set("Cookie", user.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.isActive).toBe(true);
    expect(response.body.data.plan).toBe("PREMIUM_MONTHLY");
    expect(response.body.data.currentPeriodEnd).toBe(periodEnd.toISOString());
  });

  it("reports an expired subscription as not active", async () => {
    const user = await newAuthenticatedUser("expired-subscription");
    await prisma.subscription.create({
      data: {
        userId: user.id,
        plan: "PREMIUM_MONTHLY",
        status: "ACTIVE",
        currentPeriodEnd: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    });

    const response = await request(app).get("/payments/subscription").set("Cookie", user.cookie);

    expect(response.body.data.isActive).toBe(false);
  });
});

describe("PATCH /payments/subscription/target-city", () => {
  it("rejects an unauthenticated request", async () => {
    const response = await request(app)
      .patch("/payments/subscription/target-city")
      .send({ city: "POKHARA" });
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a signed-in user with no active subscription", async () => {
    const user = await newAuthenticatedUser("target-city-non-premium");

    const response = await request(app)
      .patch("/payments/subscription/target-city")
      .set("Cookie", user.cookie)
      .send({ city: "POKHARA" });

    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("persists a premium user's target city and it round-trips through GET /payments/subscription", async () => {
    const user = await newAuthenticatedUser("target-city-premium");
    await prisma.subscription.create({
      data: {
        userId: user.id,
        plan: "PREMIUM_MONTHLY",
        status: "ACTIVE",
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    const patchResponse = await request(app)
      .patch("/payments/subscription/target-city")
      .set("Cookie", user.cookie)
      .send({ city: "POKHARA" });

    expect(patchResponse.status).toBe(200);
    expect(patchResponse.body.data.targetCity).toBe("POKHARA");

    const getResponse = await request(app).get("/payments/subscription").set("Cookie", user.cookie);
    expect(getResponse.body.data.targetCity).toBe("POKHARA");

    const clearResponse = await request(app)
      .patch("/payments/subscription/target-city")
      .set("Cookie", user.cookie)
      .send({ city: null });

    expect(clearResponse.status).toBe(200);
    expect(clearResponse.body.data.targetCity).toBeNull();
  });
});

describe("GET /payments/attempts/:transactionUuid", () => {
  it("only returns an attempt to the user who owns it", async () => {
    const owner = await newAuthenticatedUser("attempt-owner");
    const stranger = await newAuthenticatedUser("attempt-stranger");

    const initiateResponse = await request(app)
      .post("/payments/initiate")
      .set("Cookie", owner.cookie)
      .send({ plan: "PREMIUM_MONTHLY" });
    const { transactionUuid } = initiateResponse.body.data;

    const ownerLookup = await request(app)
      .get(`/payments/attempts/${transactionUuid}`)
      .set("Cookie", owner.cookie);
    expect(ownerLookup.status).toBe(200);
    expect(ownerLookup.body.data.status).toBe("PENDING");

    const strangerLookup = await request(app)
      .get(`/payments/attempts/${transactionUuid}`)
      .set("Cookie", stranger.cookie);
    expect(strangerLookup.body.error.code).toBe("NOT_FOUND");
  });
});
