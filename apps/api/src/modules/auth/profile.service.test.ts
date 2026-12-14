import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind, UserRole } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { updateProfile } from "./profile.service.js";

const createdUserIds: string[] = [];
const createdParticipantIds: string[] = [];

afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUser(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977${Math.floor(9_600_000_000 + Math.random() * 99_999_999)}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
      role: UserRole.Member,
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

describe("updateProfile", () => {
  it("persists a new nickname", async () => {
    const userId = await newUser();
    const updated = await updateProfile(userId, { nickname: "New Name" });
    expect(updated.nickname).toBe("New Name");
  });

  it("persists allowFollow independently of nickname", async () => {
    const userId = await newUser();
    const updated = await updateProfile(userId, { allowFollow: false });
    expect(updated.allowFollow).toBe(false);
    expect(updated.nickname).toBeNull();
  });

  it("updates both fields together", async () => {
    const userId = await newUser();
    const updated = await updateProfile(userId, { nickname: "Both", allowFollow: false });
    expect(updated.nickname).toBe("Both");
    expect(updated.allowFollow).toBe(false);
  });
});
