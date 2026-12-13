import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { accrueSeconds, getSecondsUsedToday } from "./usage-ledger.service.js";

const createdParticipantIds: string[] = [];

async function newParticipant(): Promise<string> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);
  return participant.id;
}

afterAll(async () => {
  await prisma.usageLedger.deleteMany({ where: { participantId: { in: createdParticipantIds } } });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

describe("usage ledger accrual", () => {
  it("starts a participant's day at zero seconds used", async () => {
    const participantId = await newParticipant();
    expect(await getSecondsUsedToday(participantId)).toBe(0);
  });

  it("accumulates seconds across repeated accruals within the same day", async () => {
    const participantId = await newParticipant();
    const at = new Date("2026-03-15T10:00:00Z");

    await accrueSeconds(participantId, 20, at);
    const total = await accrueSeconds(participantId, 15, at);

    expect(total).toBe(35);
    expect(await getSecondsUsedToday(participantId, at)).toBe(35);
  });

  it("a new dateKey means a new row: usage does not carry across a Kathmandu-midnight rollover", async () => {
    const participantId = await newParticipant();
    const justBeforeNepalMidnight = new Date("2026-03-15T18:14:00Z");
    const justAfterNepalMidnight = new Date("2026-03-15T18:16:00Z");

    await accrueSeconds(participantId, 100, justBeforeNepalMidnight);
    const dayTwoTotal = await accrueSeconds(participantId, 10, justAfterNepalMidnight);

    expect(dayTwoTotal).toBe(10);
    expect(await getSecondsUsedToday(participantId, justBeforeNepalMidnight)).toBe(100);
    expect(await getSecondsUsedToday(participantId, justAfterNepalMidnight)).toBe(10);

    const rows = await prisma.usageLedger.findMany({ where: { participantId } });
    expect(rows).toHaveLength(2);
  });

  it("ignores a non-positive accrual instead of writing a zero-value row", async () => {
    const participantId = await newParticipant();
    const total = await accrueSeconds(participantId, 0);
    expect(total).toBe(0);

    const rows = await prisma.usageLedger.findMany({ where: { participantId } });
    expect(rows).toHaveLength(0);
  });
});
