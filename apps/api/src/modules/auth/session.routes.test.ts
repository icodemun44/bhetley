import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../app.js";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";
import { hashForLookup } from "@nepchat/utils";
import { googleOAuthPerIpLimiter } from "./google-oauth-rate-limits.js";
import { sessionActionLimiter } from "./session-rate-limits.js";
import { guestCreationPerIpLimiter } from "../../shared/middleware/guest-creation-limiter.js";

beforeEach(() => {
  googleOAuthPerIpLimiter.reset();
  sessionActionLimiter.reset();
  guestCreationPerIpLimiter.reset();
});

const app = createApp();
const testEmails: string[] = [];

function trackEmail(email: string): string {
  testEmails.push(email);
  return email;
}

afterAll(async () => {
  const emailHashes = testEmails.map((email) => hashForLookup(email, env.HASH_SECRET));
  const users = await prisma.user.findMany({ where: { emailHash: { in: emailHashes } } });
  const userIds = users.map((user) => user.id);
  const participantIds = users.map((user) => user.participantId);

  await prisma.authSession.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.anonymousIdentity.deleteMany({ where: { participantId: { in: participantIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: participantIds } } });
});

function callbackPathFromRedirect(location: string | undefined): string {
  if (!location) throw new Error("expected a redirect Location header");
  const url = new URL(location);
  return `${url.pathname}${url.search}`;
}

function extractCookieValue(setCookieHeader: string | string[] | undefined, name: string): string {
  const headers = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const header = headers.find((entry) => entry.startsWith(`${name}=`));
  if (!header) throw new Error(`expected a ${name} cookie in Set-Cookie headers`);
  const match = /^([^=]+)=([^;]+)/.exec(header);
  const value = match?.[2];
  if (value === undefined) throw new Error(`could not parse ${name} cookie value`);
  return value;
}

async function signedInAgent(
  email: string,
): Promise<{ agent: ReturnType<typeof request.agent>; refreshToken: string }> {
  const agent = request.agent(app);
  const startResponse = await agent
    .get("/auth/google/start")
    .query({ tosAccepted: "true", mockEmail: email });
  const callbackResponse = await agent.get(
    callbackPathFromRedirect(startResponse.headers.location),
  );
  const refreshToken = extractCookieValue(callbackResponse.headers["set-cookie"], "nc_rt");
  return { agent, refreshToken };
}

describe("POST /auth/session/refresh", () => {
  it("rejects a request with no refresh token cookie", async () => {
    const response = await request(app).post("/auth/session/refresh");
    expect(response.status).toBe(401);
  });

  it("does not spend rate-limit budget on requests with no refresh token cookie", async () => {
    for (let i = 0; i < 25; i += 1) {
      const response = await request(app).post("/auth/session/refresh");
      expect(response.status).toBe(401);
    }

    guestCreationPerIpLimiter.reset();
    const { agent } = await signedInAgent(trackEmail("refresh-budget@example.com"));
    const response = await agent.post("/auth/session/refresh");
    expect(response.status).toBe(200);
    expect(response.body.data.refreshed).toBe(true);
  });

  it("rotates the refresh token and reissues the access token for an active session", async () => {
    const { agent } = await signedInAgent(trackEmail("refresh-active@example.com"));
    const meBefore = await agent.get("/auth/me");

    const response = await agent.post("/auth/session/refresh");
    expect(response.status).toBe(200);
    expect(extractCookieValue(response.headers["set-cookie"], "nc_at")).toBeTruthy();
    expect(extractCookieValue(response.headers["set-cookie"], "nc_rt")).toBeTruthy();

    const meAfter = await agent.get("/auth/me");
    expect(meAfter.body.data.user.id).toBe(meBefore.body.data.user.id);
    expect(meAfter.body.data.kind).toBe("USER");
  });

  it("rejects reuse of an already-rotated refresh token", async () => {
    const { agent, refreshToken } = await signedInAgent(trackEmail("refresh-reuse@example.com"));

    const first = await agent.post("/auth/session/refresh");
    expect(first.status).toBe(200);

    const replay = await request(app)
      .post("/auth/session/refresh")
      .set("Cookie", `nc_rt=${refreshToken}`);
    expect(replay.status).toBe(401);
  });
});
