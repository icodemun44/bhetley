import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../app.js";
import { prisma } from "../../shared/prisma/client.js";
import { hashForLookup, normalizeNepalPhone } from "@nepchat/utils";
import { getLastMockOtpCode } from "./otp-provider.js";
import { decodeGuestCookie, GUEST_COOKIE_NAME } from "./guest-cookie.js";
import { otpSendPerIpLimiter, otpSendPerPhoneLimiter } from "./otp-rate-limits.js";
import { env } from "../../shared/config/env.js";

const app = createApp();

function extractCookieValue(setCookieHeaders: string[] | undefined, name: string): string | null {
  const header = setCookieHeaders?.find((entry) => entry.startsWith(`${name}=`));
  if (!header) return null;
  return header.split(";")[0]?.slice(name.length + 1) ?? null;
}

async function cleanupPhone(phone: string): Promise<void> {
  const phoneHash = hashForLookup(phone, env.HASH_SECRET);
  await prisma.otpAttempt.deleteMany({ where: { phoneHash } });
  const user = await prisma.user.findUnique({ where: { phoneHash } });
  if (user) {
    await prisma.authSession.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.anonymousIdentity.deleteMany({ where: { participantId: user.participantId } });
    await prisma.participant.delete({ where: { id: user.participantId } });
  }
}

beforeEach(() => {
  otpSendPerPhoneLimiter.reset();
  otpSendPerIpLimiter.reset();
});

describe("phone OTP auth flow", () => {
  it("takes a guest through send -> verify -> me -> refresh -> logout", async () => {
    const phone = "9811100001";
    const normalized = normalizeNepalPhone(phone);
    await cleanupPhone(normalized);

    const agent = request.agent(app);

    const sendResponse = await agent
      .post("/auth/otp/send")
      .send({ phone, turnstileToken: "test-token" });
    expect(sendResponse.status).toBe(200);
    expect(sendResponse.body.data.sent).toBe(true);

    const guestCookie = extractCookieValue(
      sendResponse.headers["set-cookie"] as string[] | undefined,
      GUEST_COOKIE_NAME,
    );
    expect(guestCookie).not.toBeNull();
    const guestParticipantId = decodeGuestCookie(guestCookie as string);
    expect(guestParticipantId).not.toBeNull();

    const code = getLastMockOtpCode(normalized);
    expect(code).toMatch(/^\d{6}$/);

    const verifyResponse = await agent
      .post("/auth/otp/verify")
      .send({ phone, code, tosAccepted: true, ageAttested: true });
    expect(verifyResponse.status).toBe(200);
    expect(verifyResponse.body.data.user.role).toBe("MEMBER");

    const user = await prisma.user.findUnique({ where: { id: verifyResponse.body.data.user.id } });
    expect(user?.participantId).toBe(guestParticipantId);

    const meAsUser = await agent.get("/auth/me");
    expect(meAsUser.body.data.kind).toBe("USER");
    expect(meAsUser.body.data.user.id).toBe(verifyResponse.body.data.user.id);

    const refreshResponse = await agent.post("/auth/session/refresh");
    expect(refreshResponse.status).toBe(200);
    expect(refreshResponse.body.data.refreshed).toBe(true);

    const logoutResponse = await agent.post("/auth/session/logout");
    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.body.data.loggedOut).toBe(true);

    const meAfterLogout = await agent.get("/auth/me");
    expect(meAfterLogout.body.data.kind).toBe("GUEST");

    await cleanupPhone(normalized);
  });

  it("rejects a wrong code and locks out after the attempt limit", async () => {
    const phone = "9811100002";
    const normalized = normalizeNepalPhone(phone);
    await cleanupPhone(normalized);

    const agent = request.agent(app);
    await agent.post("/auth/otp/send").send({ phone, turnstileToken: "test-token" });

    let lastResponse;
    for (let i = 0; i < env.OTP_MAX_ATTEMPTS; i += 1) {
      lastResponse = await agent
        .post("/auth/otp/verify")
        .send({ phone, code: "000000", tosAccepted: true, ageAttested: true });
      expect(lastResponse.body.error.code).toBe("OTP_INVALID");
    }

    const afterLimit = await agent
      .post("/auth/otp/verify")
      .send({ phone, code: "000000", tosAccepted: true, ageAttested: true });
    expect(afterLimit.body.error.code).toBe("OTP_ATTEMPTS_EXHAUSTED");

    await cleanupPhone(normalized);
  });

  it("rejects a duplicate replay of an already-consumed code", async () => {
    const phone = "9811100003";
    const normalized = normalizeNepalPhone(phone);
    await cleanupPhone(normalized);

    const agent = request.agent(app);
    await agent.post("/auth/otp/send").send({ phone, turnstileToken: "test-token" });
    const code = getLastMockOtpCode(normalized);

    const first = await agent
      .post("/auth/otp/verify")
      .send({ phone, code, tosAccepted: true, ageAttested: true });
    expect(first.status).toBe(200);

    const attacker = request.agent(app);
    const second = await attacker
      .post("/auth/otp/verify")
      .send({ phone, code, tosAccepted: true, ageAttested: true });
    expect(second.body.error.code).toBe("OTP_INVALID");

    await cleanupPhone(normalized);
  });

  it("enforces the per-phone send rate limit", async () => {
    const phone = "9811100004";
    const normalized = normalizeNepalPhone(phone);
    await cleanupPhone(normalized);

    const agent = request.agent(app);
    for (let i = 0; i < env.OTP_SEND_MAX_PER_PHONE_PER_HOUR; i += 1) {
      const response = await agent
        .post("/auth/otp/send")
        .send({ phone, turnstileToken: "test-token" });
      expect(response.status).toBe(200);
    }

    const limited = await agent
      .post("/auth/otp/send")
      .send({ phone, turnstileToken: "test-token" });
    expect(limited.body.error.code).toBe("RATE_LIMITED");

    await cleanupPhone(normalized);
  });

  it("caps successful attempt-consumption at OTP_MAX_ATTEMPTS under concurrent guesses", async () => {
    const phone = "9811100006";
    const normalized = normalizeNepalPhone(phone);
    await cleanupPhone(normalized);

    const agent = request.agent(app);
    await agent.post("/auth/otp/send").send({ phone, turnstileToken: "test-token" });

    const concurrentGuesses = env.OTP_MAX_ATTEMPTS * 3;
    const responses = await Promise.all(
      Array.from({ length: concurrentGuesses }, () =>
        agent
          .post("/auth/otp/verify")
          .send({ phone, code: "000000", tosAccepted: true, ageAttested: true }),
      ),
    );

    const invalidCount = responses.filter((r) => r.body.error?.code === "OTP_INVALID").length;
    const exhaustedCount = responses.filter(
      (r) => r.body.error?.code === "OTP_ATTEMPTS_EXHAUSTED",
    ).length;

    expect(invalidCount).toBe(env.OTP_MAX_ATTEMPTS);
    expect(exhaustedCount).toBe(concurrentGuesses - env.OTP_MAX_ATTEMPTS);

    const attempt = await prisma.otpAttempt.findFirst({
      where: { phoneHash: hashForLookup(normalized, env.HASH_SECRET) },
      orderBy: { createdAt: "desc" },
    });
    expect(attempt?.attempts).toBe(env.OTP_MAX_ATTEMPTS);

    await cleanupPhone(normalized);
  });

  it("requires ToS and age attestation only for a brand-new account", async () => {
    const phone = "9811100005";
    const normalized = normalizeNepalPhone(phone);
    await cleanupPhone(normalized);

    const agent = request.agent(app);
    await agent.post("/auth/otp/send").send({ phone, turnstileToken: "test-token" });
    const code = getLastMockOtpCode(normalized);

    const missingAttestation = await agent.post("/auth/otp/verify").send({ phone, code });
    expect(missingAttestation.body.error.code).toBe("VALIDATION_FAILED");

    await cleanupPhone(normalized);
  });
});
