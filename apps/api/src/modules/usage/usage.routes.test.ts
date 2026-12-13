import { afterAll, afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { ParticipantKind, UserRole } from "@nepchat/types";
import { hashForLookup, signHmacSha256 } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { buildAdRewardSignaturePayload } from "./ad-reward.service.js";
import { updateFreeDailySeconds } from "./platform-config.service.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

afterEach(async () => {
  await updateFreeDailySeconds(env.FREE_DAILY_SECONDS);
});

afterAll(async () => {
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.adReward.deleteMany({ where: { participantId: { in: createdParticipantIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("GET/PATCH /admin/platform-config", () => {
  it("rejects a guest with no session", async () => {
    const response = await request(app).get("/admin/platform-config");
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a signed-in member who is not an admin", async () => {
    const participant = await createGuestParticipant("127.0.0.1");
    createdParticipantIds.push(participant.id);
    const phone = `+977-member-${participant.id}`;
    const user = await prisma.user.create({
      data: {
        participantId: participant.id,
        phoneHash: hashForLookup(phone, env.HASH_SECRET),
        phoneEncrypted: "encrypted",
        role: UserRole.Member,
      },
    });
    createdUserIds.push(user.id);

    const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
    const response = await request(app)
      .get("/admin/platform-config")
      .set("Cookie", `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`);

    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("lets an admin read and update the free daily seconds without a redeploy", async () => {
    const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
    createdParticipantIds.push(participant.id);
    const phone = `+977-admin2-${participant.id}`;
    const user = await prisma.user.create({
      data: {
        participantId: participant.id,
        phoneHash: hashForLookup(phone, env.HASH_SECRET),
        phoneEncrypted: "encrypted",
        role: UserRole.Admin,
      },
    });
    createdUserIds.push(user.id);
    const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
    const cookie = `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`;

    const patchResponse = await request(app)
      .patch("/admin/platform-config")
      .set("Cookie", cookie)
      .send({ freeDailySeconds: 3600 });
    expect(patchResponse.status).toBe(200);
    expect(patchResponse.body.data.freeDailySeconds).toBe(3600);

    const getResponse = await request(app).get("/admin/platform-config").set("Cookie", cookie);
    expect(getResponse.body.data.freeDailySeconds).toBe(3600);
  });
});

describe("POST /usage/ad-reward/callback", () => {
  it("rejects a callback with an invalid signature", async () => {
    const participant = await createGuestParticipant("127.0.0.1");
    createdParticipantIds.push(participant.id);

    const response = await request(app).post("/usage/ad-reward/callback").send({
      participantId: participant.id,
      network: "TEST",
      externalTransactionId: "route-test-bad-sig",
      rewardSeconds: 60,
      signature: "forged",
    });

    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("grants the reward when the signature is valid", async () => {
    const participant = await createGuestParticipant("127.0.0.1");
    createdParticipantIds.push(participant.id);

    const body = {
      participantId: participant.id,
      network: "TEST" as const,
      externalTransactionId: "route-test-good-sig",
      rewardSeconds: 60,
    };
    const signature = signHmacSha256(
      buildAdRewardSignaturePayload(body),
      env.AD_REWARD_SIGNING_SECRET,
    );

    const response = await request(app)
      .post("/usage/ad-reward/callback")
      .send({ ...body, signature });

    expect(response.status).toBe(200);
    expect(response.body.data.granted).toBe(true);
  });
});
