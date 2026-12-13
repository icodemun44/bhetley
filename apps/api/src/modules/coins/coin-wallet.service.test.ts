import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { creditWallet, debitWalletIfSufficient, getBalance } from "./coin-wallet.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

async function newUser(): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977${Math.floor(9_600_000_000 + Math.random() * 99_999_999)}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

afterAll(async () => {
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("getBalance", () => {
  it("returns 0 for a user with no wallet row yet", async () => {
    const userId = await newUser();
    expect(await getBalance(userId)).toBe(0);
  });
});

describe("debitWalletIfSufficient", () => {
  it("returns false and leaves the balance untouched when the balance is insufficient", async () => {
    const userId = await newUser();

    const debited = await prisma.$transaction((tx) => debitWalletIfSufficient(tx, userId, 100));

    expect(debited).toBe(false);
    expect(await getBalance(userId)).toBe(0);
  });

  it("debits exactly the requested amount when sufficient", async () => {
    const userId = await newUser();
    await prisma.$transaction((tx) => creditWallet(tx, userId, 100));

    const debited = await prisma.$transaction((tx) => debitWalletIfSufficient(tx, userId, 40));

    expect(debited).toBe(true);
    expect(await getBalance(userId)).toBe(60);
  });

  it("allows exactly one of two concurrent debits to succeed when only one can be afforded", async () => {
    const userId = await newUser();
    await prisma.$transaction((tx) => creditWallet(tx, userId, 50));

    const [first, second] = await Promise.all([
      prisma.$transaction((tx) => debitWalletIfSufficient(tx, userId, 40)),
      prisma.$transaction((tx) => debitWalletIfSufficient(tx, userId, 40)),
    ]);

    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(await getBalance(userId)).toBe(10);
  });
});

describe("creditWallet", () => {
  it("creates the wallet on first credit and increments on subsequent credits", async () => {
    const userId = await newUser();

    await prisma.$transaction((tx) => creditWallet(tx, userId, 25));
    expect(await getBalance(userId)).toBe(25);

    await prisma.$transaction((tx) => creditWallet(tx, userId, 5));
    expect(await getBalance(userId)).toBe(30);
  });
});
