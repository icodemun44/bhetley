import { Router } from "express";
import multer from "multer";
import { AuditAction, AuditTargetType } from "@bhetly/types";
import { AppError } from "../../shared/errors/app-error.js";
import { sendData } from "../../shared/http/respond.js";
import {
  requireAdmin,
  requireAuth,
  type RequestActor,
} from "../../shared/middleware/require-auth.js";
import { storageDriver } from "../../shared/storage/storage-driver.js";
import { adminMutationLimiter } from "../admin/rate-limits.js";
import { writeAuditLog } from "../admin/audit-log.service.js";
import {
  createBadgeDefinition,
  createConversationPrompt,
  createQuestSeason,
  createQuestTemplate,
  listAllBadgeDefinitions,
  listAllConversationPrompts,
  listAllQuestSeasons,
  listAllQuestTemplates,
  updateBadgeDefinition,
  updateConversationPrompt,
  updateQuestSeason,
  updateQuestTemplate,
} from "./admin-content.service.js";
import {
  badgeDefinitionIdParamSchema,
  conversationPromptIdParamSchema,
  createBadgeDefinitionSchema,
  createConversationPromptSchema,
  createQuestSeasonSchema,
  createQuestTemplateSchema,
  questSeasonIdParamSchema,
  questTemplateIdParamSchema,
  updateBadgeDefinitionSchema,
  updateConversationPromptSchema,
  updateQuestSeasonSchema,
  updateQuestTemplateSchema,
} from "./schemas.js";

export const questsAdminRouter: Router = Router();

const MAX_BADGE_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_BADGE_IMAGE_MIME_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const badgeImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BADGE_IMAGE_BYTES },
});

type AuthenticatedActor = RequestActor & { userId: string };

function actorOf(req: { actor?: RequestActor }): AuthenticatedActor {
  if (!req.actor?.userId) throw AppError.unauthorized();
  return req.actor as AuthenticatedActor;
}

questsAdminRouter.get(
  "/admin/quests/templates",
  requireAuth,
  requireAdmin,
  async (_req, res, next) => {
    try {
      sendData(res, await listAllQuestTemplates());
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.post(
  "/admin/quests/templates",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const input = createQuestTemplateSchema.parse(req.body);
      const template = await createQuestTemplate(input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.QuestTemplateUpdated,
        targetType: AuditTargetType.QuestTemplate,
        targetId: template.id,
        metadata: input,
      });

      sendData(res, template, 201);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.patch(
  "/admin/quests/templates/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const { id } = questTemplateIdParamSchema.parse(req.params);
      const input = updateQuestTemplateSchema.parse(req.body);
      const template = await updateQuestTemplate(id, input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.QuestTemplateUpdated,
        targetType: AuditTargetType.QuestTemplate,
        targetId: id,
        metadata: input,
      });

      sendData(res, template);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.get(
  "/admin/quests/prompts",
  requireAuth,
  requireAdmin,
  async (_req, res, next) => {
    try {
      sendData(res, await listAllConversationPrompts());
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.post(
  "/admin/quests/prompts",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const input = createConversationPromptSchema.parse(req.body);
      const prompt = await createConversationPrompt(input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.PromptUpdated,
        targetType: AuditTargetType.Prompt,
        targetId: prompt.id,
        metadata: input,
      });

      sendData(res, prompt, 201);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.patch(
  "/admin/quests/prompts/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const { id } = conversationPromptIdParamSchema.parse(req.params);
      const input = updateConversationPromptSchema.parse(req.body);
      const prompt = await updateConversationPrompt(id, input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.PromptUpdated,
        targetType: AuditTargetType.Prompt,
        targetId: id,
        metadata: input,
      });

      sendData(res, prompt);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.get(
  "/admin/quests/badges",
  requireAuth,
  requireAdmin,
  async (_req, res, next) => {
    try {
      sendData(res, await listAllBadgeDefinitions());
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.post(
  "/admin/quests/badges",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const input = createBadgeDefinitionSchema.parse(req.body);
      const badge = await createBadgeDefinition(input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.BadgeDefinitionUpdated,
        targetType: AuditTargetType.BadgeDefinition,
        targetId: badge.id,
        metadata: input,
      });

      sendData(res, badge, 201);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.patch(
  "/admin/quests/badges/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const { id } = badgeDefinitionIdParamSchema.parse(req.params);
      const input = updateBadgeDefinitionSchema.parse(req.body);
      const badge = await updateBadgeDefinition(id, input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.BadgeDefinitionUpdated,
        targetType: AuditTargetType.BadgeDefinition,
        targetId: id,
        metadata: input,
      });

      sendData(res, badge);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.post(
  "/admin/quests/badges/upload-image",
  requireAuth,
  requireAdmin,
  badgeImageUpload.single("image"),
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const file = req.file;
      if (!file) throw AppError.validation("No image file provided");

      const extension = ALLOWED_BADGE_IMAGE_MIME_TYPES[file.mimetype];
      if (!extension) {
        throw AppError.validation("Image must be PNG, JPEG, or WebP");
      }

      const url = await storageDriver.upload(file.buffer, file.mimetype, extension);
      sendData(res, { url }, 201);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.get(
  "/admin/quests/seasons",
  requireAuth,
  requireAdmin,
  async (_req, res, next) => {
    try {
      sendData(res, await listAllQuestSeasons());
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.post(
  "/admin/quests/seasons",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const input = createQuestSeasonSchema.parse(req.body);
      const season = await createQuestSeason(input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.QuestSeasonUpdated,
        targetType: AuditTargetType.QuestSeason,
        targetId: season.id,
        metadata: {
          ...input,
          startDate: input.startDate.toISOString(),
          endDate: input.endDate.toISOString(),
        },
      });

      sendData(res, season, 201);
    } catch (error) {
      next(error);
    }
  },
);

questsAdminRouter.patch(
  "/admin/quests/seasons/:id",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    try {
      const actor = actorOf(req);
      if (!adminMutationLimiter.consume(actor.userId).allowed) throw AppError.rateLimited();

      const { id } = questSeasonIdParamSchema.parse(req.params);
      const input = updateQuestSeasonSchema.parse(req.body);
      const season = await updateQuestSeason(id, input);

      await writeAuditLog({
        actorUserId: actor.userId,
        action: AuditAction.QuestSeasonUpdated,
        targetType: AuditTargetType.QuestSeason,
        targetId: id,
        metadata: {
          ...input,
          ...(input.startDate ? { startDate: input.startDate.toISOString() } : {}),
          ...(input.endDate ? { endDate: input.endDate.toISOString() } : {}),
        },
      });

      sendData(res, season);
    } catch (error) {
      next(error);
    }
  },
);
