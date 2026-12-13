import { prisma } from "../../shared/prisma/client.js";

export async function isBlockedPair(
  participantAId: string,
  participantBId: string,
): Promise<boolean> {
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerParticipantId: participantAId, blockedParticipantId: participantBId },
        { blockerParticipantId: participantBId, blockedParticipantId: participantAId },
      ],
    },
    select: { id: true },
  });
  return block !== null;
}

export async function createMutualBlock(
  participantAId: string,
  participantBId: string,
): Promise<void> {
  await prisma.$transaction([
    prisma.block.upsert({
      where: {
        blockerParticipantId_blockedParticipantId: {
          blockerParticipantId: participantAId,
          blockedParticipantId: participantBId,
        },
      },
      create: { blockerParticipantId: participantAId, blockedParticipantId: participantBId },
      update: {},
    }),
    prisma.block.upsert({
      where: {
        blockerParticipantId_blockedParticipantId: {
          blockerParticipantId: participantBId,
          blockedParticipantId: participantAId,
        },
      },
      create: { blockerParticipantId: participantBId, blockedParticipantId: participantAId },
      update: {},
    }),
  ]);
}
