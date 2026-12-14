import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../app.js";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";
import { hashForLookup } from "@nepchat/utils";
import { googleOAuthPerIpLimiter } from "./google-oauth-rate-limits.js";
import { updateProfileLimiter } from "./profile-rate-limits.js";

beforeEach(() => {
  googleOAuthPerIpLimiter.reset();
  updateProfileLimiter.reset();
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

async function signedInAgent(email: string): Promise<ReturnType<typeof request.agent>> {
  const agent = request.agent(app);
  const startResponse = await agent
    .get("/auth/google/start")
    .query({ tosAccepted: "true", mockEmail: email });
  await agent.get(callbackPathFromRedirect(startResponse.headers.location));
  return agent;
}

describe("PATCH /auth/me", () => {
  it("rejects a guest", async () => {
    const response = await request(app).patch("/auth/me").send({ nickname: "New Name" });
    expect(response.status).toBe(401);
  });

  it("rejects an invalid nickname", async () => {
    const agent = await signedInAgent(trackEmail("profile-invalid@example.com"));
    const response = await agent.patch("/auth/me").send({ nickname: "a" });
    expect(response.status).toBe(400);
  });

  it("updates the nickname and returns the updated shape", async () => {
    const agent = await signedInAgent(trackEmail("profile-update@example.com"));
    const response = await agent.patch("/auth/me").send({ nickname: "Updated Name" });
    expect(response.status).toBe(200);
    expect(response.body.data.user.nickname).toBe("Updated Name");
  });

  it("updates allowFollow", async () => {
    const agent = await signedInAgent(trackEmail("profile-follow@example.com"));
    const response = await agent.patch("/auth/me").send({ allowFollow: false });
    expect(response.status).toBe(200);
    expect(response.body.data.user.allowFollow).toBe(false);
  });

  it("rate-limits rapid updates", async () => {
    const agent = await signedInAgent(trackEmail("profile-rate-limit@example.com"));
    let lastStatus = 200;
    for (let i = 0; i < 10; i += 1) {
      const response = await agent.patch("/auth/me").send({ nickname: `Name ${i}` });
      lastStatus = response.status;
    }
    expect(lastStatus).toBe(429);
  });
});
