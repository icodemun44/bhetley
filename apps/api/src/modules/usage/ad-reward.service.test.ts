import { afterAll, describe, expect, it } from "vitest";
import { AdNetwork } from "@nepchat/types";
import { signHmacSha256 } from "@nepchat/utils";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import {
  buildAdRewardSignaturePayload,
  getTodayAdRewardBonusSeconds,
  grantAdReward,
  verifyAdRewardSignature,
  type AdRewardCallbackInput,
} from "./ad-reward.service.js";

const createdParticipantIds: string[] = [];

async function newParticipant(): Promise<string> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);
  return participant.id;
}

function sign(input: Omit<AdRewardCallbackInput, "signature">): string {
  return signHmacSha256(buildAdRewardSignaturePayload(input), env.AD_REWARD_SIGNING_SECRET);
}

afterAll(async () => {
  await prisma.adReward.deleteMany({ where: { participantId: { in: createdParticipantIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("ad reward signature verification", () => {
  it("accepts a correctly signed payload", () => {
    const input = {
      participantId: "participant-a",
      network: AdNetwork.Test,
      externalTransactionId: "txn-1",
      rewardSeconds: 60,
    };
    expect(verifyAdRewardSignature({ ...input, signature: sign(input) })).toBe(true);
  });

  it("rejects a client claim with no valid signature", () => {
    const input = {
      participantId: "participant-a",
      network: AdNetwork.Test,
      externalTransactionId: "txn-1",
      rewardSeconds: 60,
    };
    expect(verifyAdRewardSignature({ ...input, signature: "not-a-real-signature" })).toBe(false);
  });

  it("rejects a signature copied from a different reward amount", () => {
    const input = {
      participantId: "participant-a",
      network: AdNetwork.Test,
      externalTransactionId: "txn-1",
      rewardSeconds: 60,
    };
    const signature = sign(input);
    expect(verifyAdRewardSignature({ ...input, rewardSeconds: 6000, signature })).toBe(false);
  });
});

describe("grantAdReward", () => {
  it("credits the participant's bonus seconds for the day", async () => {
    const participantId = await newParticipant();
    const at = new Date("2026-03-15T10:00:00Z");

    await grantAdReward(
      { participantId, network: AdNetwork.Test, externalTransactionId: "txn-a", rewardSeconds: 60 },
      at,
    );

    expect(await getTodayAdRewardBonusSeconds(participantId, at)).toBe(60);
  });

  it("is idempotent on externalTransactionId - replaying the same callback does not double-grant", async () => {
    const participantId = await newParticipant();
    const at = new Date("2026-03-15T10:00:00Z");
    const input = {
      participantId,
      network: AdNetwork.Test,
      externalTransactionId: "txn-replay",
      rewardSeconds: 60,
    };

    await grantAdReward(input, at);
    await grantAdReward(input, at);

    expect(await getTodayAdRewardBonusSeconds(participantId, at)).toBe(60);
  });
});
