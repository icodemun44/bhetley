import { afterAll, describe, expect, it } from "vitest";
import { ChatMode, CoinGiftStatus, ParticipantKind } from "@nepchat/types";
import { encryptWithKey, hashForLookup } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { createMutualBlock } from "../safety/block.service.js";
import { acceptFollowRequest, sendFollowRequest } from "../social/follow.service.js";
import { claimGift, sendGift } from "./coin-gift.service.js";
import { creditWallet, getBalance } from "./coin-wallet.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const createdSessionIds: string[] = [];

interface UserFixture {
  participantId: string;
  userId: string;
}

async function newUser(): Promise<UserFixture> {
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
  return { participantId: participant.id, userId: user.id };
}

async function connectUsers(userAId: string, userBId: string): Promise<void> {
  await sendFollowRequest(userAId, userBId);
  await acceptFollowRequest(userBId, userAId);
}

async function newGuest(): Promise<string> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);
  return participant.id;
}

async function newChatSession(participantAId: string, participantBId: string): Promise<string> {
  const session = await prisma.chatSession.create({
    data: { mode: ChatMode.Text, participantAId, participantBId },
  });
  createdSessionIds.push(session.id);
  return session.id;
}

async function fund(userId: string, amount: number): Promise<void> {
  await prisma.$transaction((tx) => creditWallet(tx, userId, amount));
}

afterAll(async () => {
  await prisma.coinLedgerEntry.deleteMany({
    where: { OR: [{ userId: { in: createdUserIds } }] },
  });
  await prisma.coinGift.deleteMany({
    where: {
      OR: [{ senderUserId: { in: createdUserIds } }, { recipientUserId: { in: createdUserIds } }],
    },
  });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.block.deleteMany({
    where: {
      OR: [
        { blockerParticipantId: { in: createdParticipantIds } },
        { blockedParticipantId: { in: createdParticipantIds } },
      ],
    },
  });
  await prisma.follow.deleteMany({
    where: {
      OR: [{ followerUserId: { in: createdUserIds } }, { followingUserId: { in: createdUserIds } }],
    },
  });
  await prisma.chatSession.deleteMany({ where: { id: { in: createdSessionIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("sendGift — session mode", () => {
  it("resolves the recipient from the session and moves the balance", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 100);
    const sessionId = await newChatSession(sender.participantId, recipient.participantId);

    const gift = await sendGift({
      mode: "session",
      chatSessionId: sessionId,
      senderParticipantId: sender.participantId,
      senderUserId: sender.userId,
      amount: 30,
    });

    expect(gift.recipientUserId).toBe(recipient.userId);
    expect(gift.status).toBe(CoinGiftStatus.Pending);
    expect(await getBalance(sender.userId)).toBe(70);
    expect(await getBalance(recipient.userId)).toBe(0);
  });

  it("refuses to send to a guest partner and leaves the sender's balance untouched", async () => {
    const sender = await newUser();
    const guestPartnerId = await newGuest();
    await fund(sender.userId, 100);
    const sessionId = await newChatSession(sender.participantId, guestPartnerId);

    await expect(
      sendGift({
        mode: "session",
        chatSessionId: sessionId,
        senderParticipantId: sender.participantId,
        senderUserId: sender.userId,
        amount: 30,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    expect(await getBalance(sender.userId)).toBe(100);
  });

  it("refuses to send when the actor isn't actually a participant of the session", async () => {
    const sender = await newUser();
    const a = await newUser();
    const b = await newUser();
    const sessionId = await newChatSession(a.participantId, b.participantId);

    await expect(
      sendGift({
        mode: "session",
        chatSessionId: sessionId,
        senderParticipantId: sender.participantId,
        senderUserId: sender.userId,
        amount: 10,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("sendGift — direct mode", () => {
  it("refuses when there is no follow relation between sender and recipient", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 100);

    await expect(
      sendGift({
        mode: "direct",
        recipientUserId: recipient.userId,
        senderParticipantId: sender.participantId,
        senderUserId: sender.userId,
        amount: 10,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(await getBalance(sender.userId)).toBe(100);
  });

  it("succeeds once a follow relation exists", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 100);
    await connectUsers(sender.userId, recipient.userId);

    const gift = await sendGift({
      mode: "direct",
      recipientUserId: recipient.userId,
      senderParticipantId: sender.participantId,
      senderUserId: sender.userId,
      amount: 10,
    });

    expect(gift.status).toBe(CoinGiftStatus.Pending);
    expect(await getBalance(sender.userId)).toBe(90);
  });

  it("refuses a blocked pair even with a follow relation", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 100);
    await connectUsers(sender.userId, recipient.userId);
    await createMutualBlock(sender.participantId, recipient.participantId);

    await expect(
      sendGift({
        mode: "direct",
        recipientUserId: recipient.userId,
        senderParticipantId: sender.participantId,
        senderUserId: sender.userId,
        amount: 10,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(await getBalance(sender.userId)).toBe(100);
  });

  it("refuses to send coins to yourself", async () => {
    const sender = await newUser();
    await fund(sender.userId, 100);

    await expect(
      sendGift({
        mode: "direct",
        recipientUserId: sender.userId,
        senderParticipantId: sender.participantId,
        senderUserId: sender.userId,
        amount: 10,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("refuses when the sender has insufficient balance, with no partial state", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await connectUsers(sender.userId, recipient.userId);

    await expect(
      sendGift({
        mode: "direct",
        recipientUserId: recipient.userId,
        senderParticipantId: sender.participantId,
        senderUserId: sender.userId,
        amount: 10,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });

    const gifts = await prisma.coinGift.count({ where: { senderUserId: sender.userId } });
    expect(gifts).toBe(0);
  });

  it("allows only one of two concurrent sends to succeed when only one can be afforded", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 50);
    await connectUsers(sender.userId, recipient.userId);

    const attempt = () =>
      sendGift({
        mode: "direct",
        recipientUserId: recipient.userId,
        senderParticipantId: sender.participantId,
        senderUserId: sender.userId,
        amount: 40,
      }).then(
        () => true,
        () => false,
      );

    const [first, second] = await Promise.all([attempt(), attempt()]);

    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(await getBalance(sender.userId)).toBe(10);
  });
});

describe("claimGift", () => {
  it("credits the recipient exactly once on the happy path", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 100);
    await connectUsers(sender.userId, recipient.userId);

    const gift = await sendGift({
      mode: "direct",
      recipientUserId: recipient.userId,
      senderParticipantId: sender.participantId,
      senderUserId: sender.userId,
      amount: 25,
    });

    const claimed = await claimGift(gift.id, recipient.userId);

    expect(claimed.status).toBe(CoinGiftStatus.Claimed);
    expect(await getBalance(recipient.userId)).toBe(25);
  });

  it("rejects a second sequential claim of the same gift", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 100);
    await connectUsers(sender.userId, recipient.userId);

    const gift = await sendGift({
      mode: "direct",
      recipientUserId: recipient.userId,
      senderParticipantId: sender.participantId,
      senderUserId: sender.userId,
      amount: 25,
    });

    await claimGift(gift.id, recipient.userId);

    await expect(claimGift(gift.id, recipient.userId)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await getBalance(recipient.userId)).toBe(25);
  });

  it("credits exactly once when the same gift is claimed concurrently", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    await fund(sender.userId, 100);
    await connectUsers(sender.userId, recipient.userId);

    const gift = await sendGift({
      mode: "direct",
      recipientUserId: recipient.userId,
      senderParticipantId: sender.participantId,
      senderUserId: sender.userId,
      amount: 25,
    });

    const attempt = () =>
      claimGift(gift.id, recipient.userId).then(
        () => true,
        () => false,
      );

    const [first, second] = await Promise.all([attempt(), attempt()]);

    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(await getBalance(recipient.userId)).toBe(25);
  });

  it("does not reveal that a gift exists when claimed by someone else", async () => {
    const sender = await newUser();
    const recipient = await newUser();
    const stranger = await newUser();
    await fund(sender.userId, 100);
    await connectUsers(sender.userId, recipient.userId);

    const gift = await sendGift({
      mode: "direct",
      recipientUserId: recipient.userId,
      senderParticipantId: sender.participantId,
      senderUserId: sender.userId,
      amount: 25,
    });

    await expect(claimGift(gift.id, stranger.userId)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
