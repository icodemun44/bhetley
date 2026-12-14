import { Prisma } from "@prisma/client";
import { BadgeKind, ServerSocketEvent } from "@bhetly/types";
import { prisma } from "../../shared/prisma/client.js";
import { logger } from "../../shared/logger.js";
import type { AppSocketServer } from "../../shared/socket/types.js";

const UNIQUE_CONSTRAINT_VIOLATION = "P2002";

interface BadgeRequirement {
  type: "LEVEL" | "STREAK_DAYS";
  value: number;
}

function parseRequirement(raw: unknown): BadgeRequirement | null {
  if (!raw || typeof raw !== "object") return null;
  const { type, value } = raw as Record<string, unknown>;
  if ((type === "LEVEL" || type === "STREAK_DAYS") && typeof value === "number") {
    return { type, value };
  }
  return null;
}

export async function awardBadge(userId: string, badgeDefinitionId: string): Promise<boolean> {
  try {
    await prisma.badgeAward.create({ data: { userId, badgeDefinitionId } });
    return true;
  } catch (error) {
    const isAlreadyAwarded =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === UNIQUE_CONSTRAINT_VIOLATION;
    if (!isAlreadyAwarded) throw error;
    return false;
  }
}

export async function setEquippedBadge(userId: string, badgeAwardId: string | null): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.badgeAward.updateMany({
      where: { userId, equippedAt: { not: null } },
      data: { equippedAt: null },
    });
    if (!badgeAwardId) return;

    const result = await tx.badgeAward.updateMany({
      where: { id: badgeAwardId, userId },
      data: { equippedAt: new Date() },
    });
    if (result.count === 0) throw new Error("Badge award not found for this user");
  });
}

export async function evaluateBadges(
  userId: string,
  io: AppSocketServer,
  socketId: string,
): Promise<void> {
  const progress = await prisma.userProgress.findUnique({ where: { userId } });
  if (!progress) return;

  const candidates = await prisma.badgeDefinition.findMany({
    where: {
      isActive: true,
      kind: { in: [BadgeKind.Milestone, BadgeKind.Streak] },
      requirement: { not: Prisma.JsonNull },
    },
  });

  for (const badge of candidates) {
    const requirement = parseRequirement(badge.requirement);
    if (!requirement) continue;

    const satisfied =
      (requirement.type === "LEVEL" && progress.level >= requirement.value) ||
      (requirement.type === "STREAK_DAYS" && progress.currentStreakDays >= requirement.value);
    if (!satisfied) continue;

    try {
      const wasAwarded = await awardBadge(userId, badge.id);
      if (wasAwarded) {
        io.to(socketId).emit(ServerSocketEvent.BadgeAwarded, { badgeDefinitionId: badge.id });
      }
    } catch (error) {
      logger.error({ err: error, badgeId: badge.id }, "quests: failed to award badge");
    }
  }
}
