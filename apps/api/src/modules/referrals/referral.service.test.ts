import { afterAll, describe, expect, it } from "vitest";
import { ParticipantKind, SessionEndReason } from "@bhetly/types";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { getBalance } from "../coins/coin-wallet.service.js";
import { generateUniqueReferralCode } from "./referral-code.js";
import { getReferralSummary, recordSessionReferralEvent } from "./referral.service.js";

const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

interface UserFixture {
  participantId: string;
  userId: string;
}

async function newUser(options?: { referredById?: string }): Promise<UserFixture> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const referralCode = await prisma.$transaction((tx) => generateUniqueReferralCode(tx));
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      referralCode,
      ...(options?.referredById ? { referredById: options.referredById } : {}),
    },
  });
  createdUserIds.push(user.id);
  return { participantId: participant.id, userId: user.id };
}

afterAll(async () => {
  await prisma.coinLedgerEntry.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.coinWallet.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.updateMany({
    where: { id: { in: createdUserIds } },
    data: { referredById: null },
  });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

const REAL_SESSION_START = new Date(Date.now() - 60_000);
const REAL_SESSION_END = new Date();

describe("recordSessionReferralEvent", () => {
  it("credits both sides once the referee has a qualifying real session", async () => {
    const referrer = await newUser();
    const referee = await newUser({ referredById: referrer.userId });

    await recordSessionReferralEvent({
      reason: SessionEndReason.Skipped,
      connectedAt: REAL_SESSION_START,
      endedAt: REAL_SESSION_END,
      userIdA: referee.userId,
      userIdB: null,
    });

    expect(await getBalance(referee.userId)).toBe(25);
    expect(await getBalance(referrer.userId)).toBe(50);

    const referee2 = await prisma.user.findUniqueOrThrow({ where: { id: referee.userId } });
    expect(referee2.referralActivatedAt).not.toBeNull();
  });

  it("does not activate twice across repeated qualifying sessions", async () => {
    const referrer = await newUser();
    const referee = await newUser({ referredById: referrer.userId });

    await recordSessionReferralEvent({
      reason: SessionEndReason.Skipped,
      connectedAt: REAL_SESSION_START,
      endedAt: REAL_SESSION_END,
      userIdA: referee.userId,
      userIdB: null,
    });
    await recordSessionReferralEvent({
      reason: SessionEndReason.Skipped,
      connectedAt: REAL_SESSION_START,
      endedAt: REAL_SESSION_END,
      userIdA: referee.userId,
      userIdB: null,
    });

    expect(await getBalance(referee.userId)).toBe(25);
    expect(await getBalance(referrer.userId)).toBe(50);
  });

  it("does not activate on a session too short to count", async () => {
    const referrer = await newUser();
    const referee = await newUser({ referredById: referrer.userId });

    await recordSessionReferralEvent({
      reason: SessionEndReason.Skipped,
      connectedAt: new Date(Date.now() - 5_000),
      endedAt: REAL_SESSION_END,
      userIdA: referee.userId,
      userIdB: null,
    });

    expect(await getBalance(referee.userId)).toBe(0);
    expect(await getBalance(referrer.userId)).toBe(0);
  });

  it("does not activate a session that ended via a report", async () => {
    const referrer = await newUser();
    const referee = await newUser({ referredById: referrer.userId });

    await recordSessionReferralEvent({
      reason: SessionEndReason.Reported,
      connectedAt: REAL_SESSION_START,
      endedAt: REAL_SESSION_END,
      userIdA: referee.userId,
      userIdB: null,
    });

    expect(await getBalance(referee.userId)).toBe(0);
    expect(await getBalance(referrer.userId)).toBe(0);
  });

  it("does nothing for a user with no referrer", async () => {
    const standalone = await newUser();

    await recordSessionReferralEvent({
      reason: SessionEndReason.Skipped,
      connectedAt: REAL_SESSION_START,
      endedAt: REAL_SESSION_END,
      userIdA: standalone.userId,
      userIdB: null,
    });

    expect(await getBalance(standalone.userId)).toBe(0);
  });
});

describe("getReferralSummary", () => {
  it("lazily assigns a referral code to a user who does not have one yet", async () => {
    const participant = await prisma.participant.create({
      data: { kind: ParticipantKind.User },
    });
    createdParticipantIds.push(participant.id);
    const user = await prisma.user.create({ data: { participantId: participant.id } });
    createdUserIds.push(user.id);

    const summary = await getReferralSummary(user.id);

    expect(summary.code).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
    expect(summary.shareUrl).toBe(`${env.WEB_APP_URL}/?ref=${summary.code}`);

    const summaryAgain = await getReferralSummary(user.id);
    expect(summaryAgain.code).toBe(summary.code);
  });

  it("reports referred and activated counts plus coins earned", async () => {
    const referrer = await newUser();
    const referee = await newUser({ referredById: referrer.userId });
    await newUser({ referredById: referrer.userId });

    await recordSessionReferralEvent({
      reason: SessionEndReason.Skipped,
      connectedAt: REAL_SESSION_START,
      endedAt: REAL_SESSION_END,
      userIdA: referee.userId,
      userIdB: null,
    });

    const summary = await getReferralSummary(referrer.userId);

    expect(summary.referredCount).toBe(2);
    expect(summary.activatedCount).toBe(1);
    expect(summary.coinsEarned).toBe(50);
  });
});
