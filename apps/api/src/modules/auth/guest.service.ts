import { ParticipantKind } from "@nepchat/types";
import { hashForLookup } from "@nepchat/utils";
import { prisma } from "../../shared/prisma/client.js";
import { env } from "../../shared/config/env.js";

export async function createGuestParticipant(ip: string) {
  const fingerprintHash = hashForLookup(ip, env.HASH_SECRET);

  return prisma.participant.create({
    data: {
      kind: ParticipantKind.Guest,
      anonymousIdentity: { create: { fingerprintHash } },
    },
    include: { anonymousIdentity: true },
  });
}
