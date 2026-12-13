import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../app.js";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";
import { hashForLookup } from "@nepchat/utils";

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

describe("Google OAuth sign-in (mock provider)", () => {
  it("takes a guest through start -> callback -> an authenticated session", async () => {
    const email = trackEmail("agent-e2e-1@example.com");
    const agent = request.agent(app);

    const startResponse = await agent
      .get("/auth/google/start")
      .query({ tosAccepted: "true", ageAttested: "true", mockEmail: email });
    expect(startResponse.status).toBe(302);

    const callbackResponse = await agent.get(
      callbackPathFromRedirect(startResponse.headers.location),
    );
    expect(callbackResponse.status).toBe(302);
    expect(callbackResponse.headers.location).toBe(env.WEB_APP_URL);

    const me = await agent.get("/auth/me");
    expect(me.body.data.kind).toBe("USER");

    const user = await prisma.user.findUnique({
      where: { emailHash: hashForLookup(email, env.HASH_SECRET) },
    });
    expect(user).not.toBeNull();
    expect(user?.googleId).not.toBeNull();
  });

  it("logs an existing Google user back in instead of creating a duplicate account", async () => {
    const email = trackEmail("agent-e2e-repeat@example.com");

    const firstAgent = request.agent(app);
    const firstStart = await firstAgent
      .get("/auth/google/start")
      .query({ tosAccepted: "true", ageAttested: "true", mockEmail: email });
    await firstAgent.get(callbackPathFromRedirect(firstStart.headers.location));
    const firstMe = await firstAgent.get("/auth/me");
    const firstUserId = firstMe.body.data.user.id;

    const secondAgent = request.agent(app);
    const secondStart = await secondAgent
      .get("/auth/google/start")
      .query({ tosAccepted: "true", ageAttested: "true", mockEmail: email });
    await secondAgent.get(callbackPathFromRedirect(secondStart.headers.location));
    const secondMe = await secondAgent.get("/auth/me");

    expect(secondMe.body.data.user.id).toBe(firstUserId);
  });

  it("redirects back to the requested returnTo path after a successful sign-in", async () => {
    const email = trackEmail("agent-e2e-returnto@example.com");
    const agent = request.agent(app);

    const startResponse = await agent.get("/auth/google/start").query({
      tosAccepted: "true",
      ageAttested: "true",
      mockEmail: email,
      returnTo: "/admin-invite?token=abc123",
    });

    const callbackResponse = await agent.get(
      callbackPathFromRedirect(startResponse.headers.location),
    );
    expect(callbackResponse.headers.location).toBe(`${env.WEB_APP_URL}/admin-invite?token=abc123`);
  });

  it("ignores a returnTo that is not a local path", async () => {
    const agent = request.agent(app);
    const response = await agent.get("/auth/google/start").query({
      tosAccepted: "true",
      ageAttested: "true",
      returnTo: "https://evil.example.com",
    });

    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("rejects starting the flow without accepting the ToS and age attestation", async () => {
    const agent = request.agent(app);
    const response = await agent
      .get("/auth/google/start")
      .query({ tosAccepted: "false", ageAttested: "true" });

    expect(response.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("refuses to re-login a banned account, redirecting to the login error page", async () => {
    const email = trackEmail("agent-e2e-banned@example.com");

    const signupAgent = request.agent(app);
    const signupStart = await signupAgent
      .get("/auth/google/start")
      .query({ tosAccepted: "true", ageAttested: "true", mockEmail: email });
    await signupAgent.get(callbackPathFromRedirect(signupStart.headers.location));
    const signupMe = await signupAgent.get("/auth/me");

    await prisma.user.update({
      where: { id: signupMe.body.data.user.id },
      data: { status: "BANNED" },
    });

    const attacker = request.agent(app);
    const attackerStart = await attacker
      .get("/auth/google/start")
      .query({ tosAccepted: "true", ageAttested: "true", mockEmail: email });
    const attackerCallback = await attacker.get(
      callbackPathFromRedirect(attackerStart.headers.location),
    );

    expect(attackerCallback.status).toBe(302);
    expect(attackerCallback.headers.location).toBe(`${env.WEB_APP_URL}/login?oauthError=1`);

    const attackerMe = await attacker.get("/auth/me");
    expect(attackerMe.body.data.kind).toBe("GUEST");
  });

  it("redirects to a login error page on a forged state, rather than exposing a raw error", async () => {
    const agent = request.agent(app);
    const response = await agent
      .get("/auth/google/callback")
      .query({ code: "irrelevant", state: "forged.state" });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(`${env.WEB_APP_URL}/login?oauthError=1`);
  });

  it("redirects to a login error page when the nonce cookie doesn't match the state", async () => {
    const agent = request.agent(app);
    const startResponse = await agent.get("/auth/google/start").query({
      tosAccepted: "true",
      ageAttested: "true",
      mockEmail: trackEmail("agent-e2e-csrf@example.com"),
    });

    const noCookieResponse = await request(app).get(
      callbackPathFromRedirect(startResponse.headers.location),
    );

    expect(noCookieResponse.status).toBe(302);
    expect(noCookieResponse.headers.location).toBe(`${env.WEB_APP_URL}/login?oauthError=1`);
  });
});
