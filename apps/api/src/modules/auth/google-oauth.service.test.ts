import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind } from "@bhetly/types";
import { encryptWithKey, hashForLookup } from "@bhetly/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "./guest.service.js";
import { findOrCreateUserFromGoogle } from "./google-oauth.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

async function newGuestParticipantId(): Promise<string> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);
  return participant.id;
}

async function newAlreadyUpgradedParticipantId(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-stale-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
    },
  });
  createdUserIds.push(user.id);
  return participant.id;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("findOrCreateUserFromGoogle", () => {
  it("creates a new user from a verified Google profile and upgrades the guest participant", async () => {
    const guestParticipantId = await newGuestParticipantId();

    const user = await findOrCreateUserFromGoogle(
      { googleId: "google-1", email: "new@example.com", emailVerified: true, name: "New Person" },
      guestParticipantId,
      "NP",
    );
    createdUserIds.push(user.id);

    expect(user.participantId).toBe(guestParticipantId);
    expect(user.googleId).toBe("google-1");
    expect(user.nickname).toBe("New Person");
    expect(user.signupCountryCode).toBe("NP");
    expect(user.phoneHash).toBeNull();

    const participant = await prisma.participant.findUniqueOrThrow({
      where: { id: guestParticipantId },
    });
    expect(participant.kind).toBe("USER");
  });

  it("returns the existing user on a repeat sign-in instead of creating a duplicate", async () => {
    const firstGuestParticipantId = await newGuestParticipantId();
    const first = await findOrCreateUserFromGoogle(
      { googleId: "google-2", email: "repeat@example.com", emailVerified: true, name: null },
      firstGuestParticipantId,
      "NP",
    );
    createdUserIds.push(first.id);

    const secondGuestParticipantId = await newGuestParticipantId();
    const second = await findOrCreateUserFromGoogle(
      { googleId: "google-2", email: "repeat@example.com", emailVerified: true, name: null },
      secondGuestParticipantId,
      "NP",
    );

    expect(second.id).toBe(first.id);

    const secondParticipant = await prisma.participant.findUniqueOrThrow({
      where: { id: secondGuestParticipantId },
    });
    expect(secondParticipant.kind).toBe("GUEST");
  });

  it("rejects cleanly, rather than crashing, when the guest cookie is stale and already belongs to a signed-up user", async () => {
    const staleParticipantId = await newAlreadyUpgradedParticipantId();

    await expect(
      findOrCreateUserFromGoogle(
        {
          googleId: "google-stale-cookie",
          email: "someone@example.com",
          emailVerified: true,
          name: null,
        },
        staleParticipantId,
        "NP",
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const googleUser = await prisma.user.findUnique({ where: { googleId: "google-stale-cookie" } });
    expect(googleUser).toBeNull();
  });

  it("rejects a Google profile with an unverified email", async () => {
    const guestParticipantId = await newGuestParticipantId();

    await expect(
      findOrCreateUserFromGoogle(
        { googleId: "google-3", email: "unverified@example.com", emailVerified: false, name: null },
        guestParticipantId,
        "NP",
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("assigns every new user their own unique referral code", async () => {
    const guestParticipantId = await newGuestParticipantId();

    const user = await findOrCreateUserFromGoogle(
      {
        googleId: "google-referral-code",
        email: "coded@example.com",
        emailVerified: true,
        name: null,
      },
      guestParticipantId,
      "NP",
    );
    createdUserIds.push(user.id);

    expect(user.referralCode).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
    expect(user.referredById).toBeNull();
  });

  it("attributes a new user to the referrer who owns the given referral code", async () => {
    const referrerGuestId = await newGuestParticipantId();
    const referrer = await findOrCreateUserFromGoogle(
      {
        googleId: "google-referrer",
        email: "referrer@example.com",
        emailVerified: true,
        name: null,
      },
      referrerGuestId,
      "NP",
    );
    createdUserIds.push(referrer.id);

    const refereeGuestId = await newGuestParticipantId();
    const referee = await findOrCreateUserFromGoogle(
      { googleId: "google-referee", email: "referee@example.com", emailVerified: true, name: null },
      refereeGuestId,
      "NP",
      referrer.referralCode,
    );
    createdUserIds.push(referee.id);

    expect(referee.referredById).toBe(referrer.id);
  });

  it("ignores an unknown referral code instead of failing signup", async () => {
    const guestParticipantId = await newGuestParticipantId();

    const user = await findOrCreateUserFromGoogle(
      {
        googleId: "google-unknown-ref",
        email: "unknownref@example.com",
        emailVerified: true,
        name: null,
      },
      guestParticipantId,
      "NP",
      "NOTAREAL",
    );
    createdUserIds.push(user.id);

    expect(user.referredById).toBeNull();
  });
});
