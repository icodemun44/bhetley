import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import {
  acceptAdminInvite,
  listAdminInvites,
  revokeAdminInvite,
  sendAdminInvite,
} from "./admin-invite.service.js";

const createdUserIds: string[] = [];
const createdParticipantIds: string[] = [];
const createdInviteIds: string[] = [];

afterAll(async () => {
  await prisma.adminInvite.deleteMany({ where: { id: { in: createdInviteIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUser(email?: string): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      ...(email
        ? {
            emailHash: hashForLookup(email, env.HASH_SECRET),
            emailEncrypted: encryptWithKey(email, env.PII_ENCRYPTION_KEY),
          }
        : {}),
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

describe("sendAdminInvite / acceptAdminInvite", () => {
  it("lets the invited email accept and grants ADMIN", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}@example.com`;
    const { invite, token } = await sendAdminInvite(superAdminId, email.toUpperCase());
    createdInviteIds.push(invite.id);

    const inviteeId = await newUser(email);
    const result = await acceptAdminInvite(inviteeId, token);
    expect(result.invite.acceptedByUserId).toBe(inviteeId);

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: inviteeId } });
    expect(updated.role).toBe("ADMIN");
  });

  it("rejects acceptance from a user whose email does not match the invite", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}-a@example.com`;
    const { invite, token } = await sendAdminInvite(superAdminId, email);
    createdInviteIds.push(invite.id);

    const wrongUserId = await newUser(`other-${Date.now()}@example.com`);
    await expect(acceptAdminInvite(wrongUserId, token)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects a user with no email at all", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}-b@example.com`;
    const { invite, token } = await sendAdminInvite(superAdminId, email);
    createdInviteIds.push(invite.id);

    const phoneOnlyUserId = await newUser();
    await expect(acceptAdminInvite(phoneOnlyUserId, token)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects an unknown token", async () => {
    const inviteeId = await newUser(`nope-${Date.now()}@example.com`);
    await expect(acceptAdminInvite(inviteeId, "not-a-real-token")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("rejects double acceptance of the same invite", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}-c@example.com`;
    const { invite, token } = await sendAdminInvite(superAdminId, email);
    createdInviteIds.push(invite.id);

    const inviteeId = await newUser(email);
    await acceptAdminInvite(inviteeId, token);

    await expect(acceptAdminInvite(inviteeId, token)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("rejects a revoked invite", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}-d@example.com`;
    const { invite, token } = await sendAdminInvite(superAdminId, email);
    createdInviteIds.push(invite.id);
    await revokeAdminInvite(invite.id);

    const inviteeId = await newUser(email);
    await expect(acceptAdminInvite(inviteeId, token)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("re-inviting the same email reissues a fresh token instead of colliding on the unique constraint", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}-e@example.com`;
    const first = await sendAdminInvite(superAdminId, email);
    createdInviteIds.push(first.invite.id);
    const second = await sendAdminInvite(superAdminId, email);

    expect(second.invite.id).toBe(first.invite.id);
    expect(second.token).not.toBe(first.token);

    const inviteeId = await newUser(email);
    await expect(acceptAdminInvite(inviteeId, first.token)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await acceptAdminInvite(inviteeId, second.token);
  });

  it("refuses to re-invite an email that already accepted", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}-f@example.com`;
    const { invite, token } = await sendAdminInvite(superAdminId, email);
    createdInviteIds.push(invite.id);

    const inviteeId = await newUser(email);
    await acceptAdminInvite(inviteeId, token);

    await expect(sendAdminInvite(superAdminId, email)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("lists invites with decrypted emails", async () => {
    const superAdminId = await newUser();
    const email = `invitee-${Date.now()}-g@example.com`;
    const { invite } = await sendAdminInvite(superAdminId, email);
    createdInviteIds.push(invite.id);

    const page = await listAdminInvites(null);
    const found = page.items.find((item) => item.id === invite.id);
    expect(found?.email).toBe(email);
  });
});
