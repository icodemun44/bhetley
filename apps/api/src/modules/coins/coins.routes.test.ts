import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { ChatMode, ParticipantKind } from "@nepchat/types";
import { hashForLookup, signHmacSha256 } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { getEsewaSecretKey } from "../payments/esewa-config.js";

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
        ref_id: "ref-coin-http-000",
      }),
    }),
  );
}

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const createdSessionIds: string[] = [];

interface TestUser {
  id: string;
  participantId: string;
  cookie: string;
}

async function newAuthenticatedUser(label: string): Promise<TestUser> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-coins-${participant.id}`;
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
  return {
    id: user.id,
    participantId: participant.id,
    cookie: `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(async () => {
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinGift.deleteMany({
    where: {
      OR: [{ senderUserId: { in: createdUserIds } }, { recipientUserId: { in: createdUserIds } }],
    },
  });
  await prisma.coinPurchaseAttempt.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.follow.deleteMany({ where: { followerUserId: { in: createdUserIds } } });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("POST /coins/gifts", () => {
  it("rejects an unauthenticated request", async () => {
    const response = await request(app).post("/coins/gifts").send({ amount: 10 });
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a body with both chatSessionId and recipientUserId", async () => {
    const a = await newAuthenticatedUser("both-fields");
    const response = await request(app)
      .post("/coins/gifts")
      .set("Cookie", a.cookie)
      .send({ amount: 10, chatSessionId: "s1", recipientUserId: "u1" });
    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("rejects a body with neither chatSessionId nor recipientUserId", async () => {
    const a = await newAuthenticatedUser("neither-field");
    const response = await request(app)
      .post("/coins/gifts")
      .set("Cookie", a.cookie)
      .send({ amount: 10 });
    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("full round trip: send to a connection, list as received, claim, balances move", async () => {
    const sender = await newAuthenticatedUser("gift-sender");
    const recipient = await newAuthenticatedUser("gift-recipient");

    await request(app).post(`/social/follow/${recipient.id}`).set("Cookie", sender.cookie);
    await request(app).post(`/social/follow/${sender.id}/accept`).set("Cookie", recipient.cookie);

    await prisma.coinWallet.create({ data: { userId: sender.id, balance: 100 } });

    const sendResponse = await request(app)
      .post("/coins/gifts")
      .set("Cookie", sender.cookie)
      .send({ recipientUserId: recipient.id, amount: 30 });
    expect(sendResponse.status).toBe(201);
    expect(sendResponse.body.data.status).toBe("PENDING");

    const receivedList = await request(app)
      .get("/coins/gifts/received")
      .set("Cookie", recipient.cookie);
    expect(receivedList.body.data.items).toHaveLength(1);
    const giftId = receivedList.body.data.items[0].id;

    const claimResponse = await request(app)
      .post(`/coins/gifts/${giftId}/claim`)
      .set("Cookie", recipient.cookie);
    expect(claimResponse.status).toBe(200);
    expect(claimResponse.body.data.status).toBe("CLAIMED");

    const senderWallet = await request(app).get("/coins/wallet").set("Cookie", sender.cookie);
    expect(senderWallet.body.data.balance).toBe(70);

    const recipientWallet = await request(app).get("/coins/wallet").set("Cookie", recipient.cookie);
    expect(recipientWallet.body.data.balance).toBe(30);
  });

  it("sends to the current chat partner by session id", async () => {
    const sender = await newAuthenticatedUser("session-gift-sender");
    const recipient = await newAuthenticatedUser("session-gift-recipient");
    await prisma.coinWallet.create({ data: { userId: sender.id, balance: 100 } });

    const session = await prisma.chatSession.create({
      data: {
        mode: ChatMode.Text,
        participantAId: sender.participantId,
        participantBId: recipient.participantId,
      },
    });
    createdSessionIds.push(session.id);

    const sendResponse = await request(app)
      .post("/coins/gifts")
      .set("Cookie", sender.cookie)
      .send({ chatSessionId: session.id, amount: 15 });
    expect(sendResponse.status).toBe(201);

    const senderWallet = await request(app).get("/coins/wallet").set("Cookie", sender.cookie);
    expect(senderWallet.body.data.balance).toBe(85);
  });
});

describe("POST /coins/purchases/callback", () => {
  it("walks a sandbox purchase through initiate -> callback -> wallet credit, end to end", async () => {
    const user = await newAuthenticatedUser("coin-purchase-flow");

    const initiateResponse = await request(app)
      .post("/coins/purchases/initiate")
      .set("Cookie", user.cookie)
      .send({ coins: 200 });
    expect(initiateResponse.status).toBe(201);
    const { transactionUuid, form } = initiateResponse.body.data;
    expect(form.totalAmount).toBe(200 * env.COIN_TO_NPR_RATE);

    mockEsewaStatusOk("COMPLETE");

    const callbackPayload = realisticCallbackPayload({
      transactionCode: "ref-coin-http-000",
      totalAmount: form.totalAmount,
      transactionUuid,
      productCode: form.productCode,
    });
    const data = Buffer.from(JSON.stringify(callbackPayload)).toString("base64");

    const callbackResponse = await request(app).post("/coins/purchases/callback").send({ data });
    expect(callbackResponse.status).toBe(200);
    expect(callbackResponse.body.data.status).toBe("SUCCESS");

    const wallet = await request(app).get("/coins/wallet").set("Cookie", user.cookie);
    expect(wallet.body.data.balance).toBe(200);
  });

  it("rejects a callback whose amount was tampered with", async () => {
    const user = await newAuthenticatedUser("coin-tamper");

    const initiateResponse = await request(app)
      .post("/coins/purchases/initiate")
      .set("Cookie", user.cookie)
      .send({ coins: 200 });
    const { transactionUuid, form } = initiateResponse.body.data;

    const callbackPayload = realisticCallbackPayload({
      transactionCode: "ref-coin-http-001",
      totalAmount: 1,
      transactionUuid,
      productCode: form.productCode,
    });
    const data = Buffer.from(JSON.stringify(callbackPayload)).toString("base64");

    const response = await request(app).post("/coins/purchases/callback").send({ data });
    expect(response.body.error.code).toBe("VALIDATION_FAILED");

    const wallet = await request(app).get("/coins/wallet").set("Cookie", user.cookie);
    expect(wallet.body.data.balance).toBe(0);
  });
});
