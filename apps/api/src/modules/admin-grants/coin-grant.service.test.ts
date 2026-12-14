import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";
import { grantCoins } from "./coin-grant.service.js";

const createdUserIds: string[] = [];
const createdParticipantIds: string[] = [];

afterAll(async () => {
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUser(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);
  const user = await prisma.user.create({ data: { participantId: participant.id } });
  createdUserIds.push(user.id);
  return user.id;
}

describe("grantCoins", () => {
  it("creates a wallet with the granted balance for a user with none", async () => {
    const userId = await newUser();
    const result = await grantCoins(userId, 100);
    expect(result.balance).toBe(100);
  });

  it("increments an existing balance across repeated grants", async () => {
    const userId = await newUser();
    await grantCoins(userId, 100);
    const result = await grantCoins(userId, 50);
    expect(result.balance).toBe(150);
  });

  it("writes an ADMIN_GRANT ledger entry for each grant", async () => {
    const userId = await newUser();
    await grantCoins(userId, 100);

    const entry = await prisma.coinLedgerEntry.findFirst({ where: { userId } });
    expect(entry?.type).toBe("ADMIN_GRANT");
    expect(entry?.amount).toBe(100);
  });
});
