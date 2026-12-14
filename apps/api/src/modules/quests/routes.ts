import { Router } from "express";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import { requireAuth, type RequestActor } from "../../shared/middleware/require-auth.js";
import { prisma } from "../../shared/prisma/client.js";
import { getNepalDateKey } from "@bhetly/utils";
import { assignDailyDeck } from "./deck.service.js";
import {
  getCityAggregate,
  getFriendLeaderboard,
  setLeaderboardOptIn,
} from "./leaderboard.service.js";
import { setEquippedBadge } from "./badge.service.js";
import { cityLeaderboardParamSchema, equipBadgeSchema, leaderboardOptInSchema } from "./schemas.js";

export const questsRouter: Router = Router();

questsRouter.get("/quests/today", requireAuth, async (req, res, next) => {
  try {
    const actor = req.actor as RequestActor & { userId: string };
    if (!actor.userId) throw AppError.unauthorized();

    const dateKey = getNepalDateKey();
    const [assignments, userProgress, badgeAwards] = await Promise.all([
      assignDailyDeck(actor.userId, dateKey),
      prisma.userProgress.findUnique({ where: { userId: actor.userId } }),
      prisma.badgeAward.findMany({
        where: { userId: actor.userId },
        include: { badgeDefinition: true },
      }),
    ]);

    const templates = await prisma.questTemplate.findMany({
      where: { id: { in: assignments.map((assignment) => assignment.templateId) } },
    });
    const templateById = new Map(templates.map((template) => [template.id, template]));

    sendData(res, {
      dateKey,
      quests: assignments.map((assignment) => {
        const template = templateById.get(assignment.templateId);
        return {
          id: assignment.id,
          templateId: assignment.templateId,
          titleKey: template?.titleKey ?? null,
          descriptionKey: template?.descriptionKey ?? null,
          progressCount: assignment.progressCount,
          targetCount: template?.targetCount ?? 0,
          completedAt: assignment.completedAt,
        };
      }),
      level: userProgress?.level ?? 1,
      totalXp: userProgress?.totalXp ?? 0,
      currentStreakDays: userProgress?.currentStreakDays ?? 0,
      longestStreakDays: userProgress?.longestStreakDays ?? 0,
      streakFreezesAvailable: userProgress?.streakFreezesAvailable ?? 0,
      badges: badgeAwards.map((award) => ({
        id: award.id,
        badgeDefinitionId: award.badgeDefinitionId,
        titleKey: award.badgeDefinition.titleKey,
        iconKey: award.badgeDefinition.iconKey,
        shape: award.badgeDefinition.shape,
        backgroundColor: award.badgeDefinition.backgroundColor,
        borderColor: award.badgeDefinition.borderColor,
        iconName: award.badgeDefinition.iconName,
        imageUrl: award.badgeDefinition.imageUrl,
        awardedAt: award.awardedAt,
        equippedAt: award.equippedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

questsRouter.get("/quests/leaderboard/friends", requireAuth, async (req, res, next) => {
  try {
    const actor = req.actor as RequestActor & { userId: string };
    const entries = await getFriendLeaderboard(actor.userId);
    sendData(res, { entries });
  } catch (error) {
    next(error);
  }
});

questsRouter.get("/quests/leaderboard/city/:city", requireAuth, async (req, res, next) => {
  try {
    const { city } = cityLeaderboardParamSchema.parse(req.params);
    const aggregate = await getCityAggregate(city);
    sendData(res, aggregate);
  } catch (error) {
    next(error);
  }
});

questsRouter.patch("/quests/leaderboard/opt-in", requireAuth, async (req, res, next) => {
  try {
    const actor = req.actor as RequestActor & { userId: string };
    const { optIn } = leaderboardOptInSchema.parse(req.body);
    await setLeaderboardOptIn(actor.userId, optIn);
    sendData(res, { optIn });
  } catch (error) {
    next(error);
  }
});

questsRouter.patch("/quests/badges/equip", requireAuth, async (req, res, next) => {
  try {
    const actor = req.actor as RequestActor & { userId: string };
    const { badgeAwardId } = equipBadgeSchema.parse(req.body);
    await setEquippedBadge(actor.userId, badgeAwardId);
    sendData(res, { badgeAwardId });
  } catch (error) {
    next(error);
  }
});
