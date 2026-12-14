import { afterAll, afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { ParticipantKind, SponsorBannerSlot, UserRole } from "@nepchat/types";
import { hashForLookup, signHmacSha256 } from "@nepchat/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "../auth/guest-cookie.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { buildAdRewardSignaturePayload } from "./ad-reward.service.js";
import { updateFreeDailySeconds } from "./platform-config.service.js";
import { updateSponsorBanner } from "./sponsor-banner.service.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

afterEach(async () => {
  await updateFreeDailySeconds(env.FREE_DAILY_SECONDS);
});

afterAll(async () => {
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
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

async function createAdminCookie(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);
  const phone = `+977-admin-${participant.id}`;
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
  return `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`;
}

describe("GET/PATCH /admin/sponsor-banners/:slot and GET /platform-config/public", () => {
  afterEach(async () => {
    await updateSponsorBanner(SponsorBannerSlot.Lobby, {
      enabled: false,
      text: null,
      linkUrl: null,
    });
    await updateSponsorBanner(SponsorBannerSlot.Chat, {
      enabled: false,
      text: null,
      linkUrl: null,
    });
  });

  it("rejects a non-admin from updating a banner slot", async () => {
    const response = await request(app)
      .patch(`/admin/sponsor-banners/${SponsorBannerSlot.Lobby}`)
      .send({ enabled: true, text: "Sponsored by Acme", linkUrl: "https://acme.example" });
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("lets an admin set the lobby banner, and it's visible on the public endpoint", async () => {
    const cookie = await createAdminCookie();

    const patchResponse = await request(app)
      .patch(`/admin/sponsor-banners/${SponsorBannerSlot.Lobby}`)
      .set("Cookie", cookie)
      .send({ enabled: true, text: "Sponsored by Acme", linkUrl: "https://acme.example" });
    expect(patchResponse.status).toBe(200);
    expect(patchResponse.body.data.enabled).toBe(true);

    const publicResponse = await request(app).get("/platform-config/public");
    expect(publicResponse.body.data.sponsorBanners[SponsorBannerSlot.Lobby]).toEqual({
      enabled: true,
      text: "Sponsored by Acme",
      linkUrl: "https://acme.example",
    });

    const auditRow = await prisma.auditLog.findFirst({
      where: { action: "PLATFORM_CONFIG_UPDATED" },
      orderBy: { createdAt: "desc" },
    });
    expect(auditRow).not.toBeNull();
  });

  it("keeps the lobby and chat slots independent of each other", async () => {
    const cookie = await createAdminCookie();

    await request(app)
      .patch(`/admin/sponsor-banners/${SponsorBannerSlot.Lobby}`)
      .set("Cookie", cookie)
      .send({ enabled: true, text: "Lobby sponsor", linkUrl: "https://lobby.example" });

    const publicResponse = await request(app).get("/platform-config/public");
    expect(publicResponse.body.data.sponsorBanners[SponsorBannerSlot.Lobby].text).toBe(
      "Lobby sponsor",
    );
    expect(publicResponse.body.data.sponsorBanners[SponsorBannerSlot.Chat]).toEqual({
      enabled: false,
      text: null,
      linkUrl: null,
    });
  });

  it("rejects a javascript: link URL instead of storing it", async () => {
    const cookie = await createAdminCookie();

    const response = await request(app)
      .patch(`/admin/sponsor-banners/${SponsorBannerSlot.Lobby}`)
      .set("Cookie", cookie)
      .send({
        enabled: true,
        text: "Sponsored by Acme",
        linkUrl: "javascript:alert(document.cookie)",
      });
    expect(response.body.error.code).toBe("VALIDATION_FAILED");

    const publicResponse = await request(app).get("/platform-config/public");
    expect(publicResponse.body.data.sponsorBanners[SponsorBannerSlot.Lobby].linkUrl).toBeNull();
  });

  it("hides the banner on the public endpoint once disabled", async () => {
    const cookie = await createAdminCookie();
    await request(app)
      .patch(`/admin/sponsor-banners/${SponsorBannerSlot.Lobby}`)
      .set("Cookie", cookie)
      .send({ enabled: true, text: "Sponsored by Acme", linkUrl: "https://acme.example" });
    await request(app)
      .patch(`/admin/sponsor-banners/${SponsorBannerSlot.Lobby}`)
      .set("Cookie", cookie)
      .send({ enabled: false, text: null, linkUrl: null });

    const publicResponse = await request(app).get("/platform-config/public");
    expect(publicResponse.body.data.sponsorBanners[SponsorBannerSlot.Lobby].enabled).toBe(false);
  });
});

describe("POST /usage/ad-reward/watch", () => {
  it("grants a reward to a guest and reports updated usage", async () => {
    const participant = await createGuestParticipant("127.0.0.1");
    createdParticipantIds.push(participant.id);
    const cookie = `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participant.id)}`;

    const response = await request(app).post("/usage/ad-reward/watch").set("Cookie", cookie).send();

    expect(response.status).toBe(200);
    expect(response.body.data.granted).toBe(true);
    expect(response.body.data.rewardSeconds).toBe(env.AD_REWARD_SECONDS);
    expect(response.body.data.effectiveDailySeconds).toBeGreaterThanOrEqual(env.AD_REWARD_SECONDS);
  });

  it("returns granted:false once the daily cap is reached", async () => {
    const participant = await createGuestParticipant("127.0.0.1");
    createdParticipantIds.push(participant.id);
    const cookie = `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participant.id)}`;

    for (let i = 0; i < env.AD_REWARD_MAX_PER_DAY; i += 1) {
      const response = await request(app)
        .post("/usage/ad-reward/watch")
        .set("Cookie", cookie)
        .send();
      expect(response.body.data.granted).toBe(true);
    }

    const overCap = await request(app).post("/usage/ad-reward/watch").set("Cookie", cookie).send();
    expect(overCap.body.data.granted).toBe(false);
    expect(overCap.body.data.rewardSeconds).toBe(0);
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
