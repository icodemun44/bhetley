import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import { awardBadge } from "../quests/badge.service.js";

export interface BadgeGrantResult {
  badgeDefinitionId: string;
  alreadyAwarded: boolean;
}

export async function grantBadge(
  targetUserId: string,
  badgeDefinitionId: string,
): Promise<BadgeGrantResult> {
  const badge = await prisma.badgeDefinition.findUnique({ where: { id: badgeDefinitionId } });
  if (!badge) throw AppError.notFound("Badge definition not found");

  const wasAwarded = await awardBadge(targetUserId, badgeDefinitionId);
  return { badgeDefinitionId, alreadyAwarded: !wasAwarded };
}
