import { z } from "zod";
import {
  BADGE_ICON_NAMES,
  BadgeKind,
  BadgeShape,
  PromptCategory,
  QuestCategory,
} from "@bhetly/types";
import { citySchema } from "../matching/schemas.js";

export const cityLeaderboardParamSchema = z.object({
  city: citySchema,
});
export type CityLeaderboardParamInput = z.infer<typeof cityLeaderboardParamSchema>;

export const leaderboardOptInSchema = z.object({
  optIn: z.boolean(),
});
export type LeaderboardOptInInput = z.infer<typeof leaderboardOptInSchema>;

export const equipBadgeSchema = z.object({
  badgeAwardId: z.string().min(1).nullable(),
});
export type EquipBadgeInput = z.infer<typeof equipBadgeSchema>;

const questCategorySchema = z.enum([
  QuestCategory.SessionCount,
  QuestCategory.Duration,
  QuestCategory.DistinctPartners,
  QuestCategory.TextMessage,
  QuestCategory.Social,
]);

const promptCategorySchema = z.enum([
  PromptCategory.Culture,
  PromptCategory.Local,
  PromptCategory.Debate,
  PromptCategory.Icebreaker,
]);

const badgeKindSchema = z.enum([
  BadgeKind.Milestone,
  BadgeKind.Streak,
  BadgeKind.Seasonal,
  BadgeKind.Custom,
]);

const badgeShapeSchema = z.enum([
  BadgeShape.Circle,
  BadgeShape.Hexagon,
  BadgeShape.Shield,
  BadgeShape.Star,
  BadgeShape.RoundedSquare,
]);

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const hexColorSchema = z.string().regex(HEX_COLOR_PATTERN, "must be a 6-digit hex color");

const badgeIconNameSchema = z.enum(BADGE_ICON_NAMES);

const idParamSchema = z.object({ id: z.string().min(1) });

export const createQuestTemplateSchema = z.object({
  category: questCategorySchema,
  titleKey: z.string().min(1).max(200),
  descriptionKey: z.string().min(1).max(200),
  targetCount: z.number().int().positive(),
  xpReward: z.number().int().min(0),
  coinReward: z.number().int().min(0),
  premiumCoinBonus: z.number().int().min(0).default(0),
  seasonId: z.string().min(1).nullable().default(null),
  isActive: z.boolean().default(true),
});
export const updateQuestTemplateSchema = createQuestTemplateSchema.partial();
export const questTemplateIdParamSchema = idParamSchema;
export type CreateQuestTemplateInput = z.infer<typeof createQuestTemplateSchema>;
export type UpdateQuestTemplateInput = z.infer<typeof updateQuestTemplateSchema>;

export const createConversationPromptSchema = z.object({
  category: promptCategorySchema,
  textKey: z.string().min(1).max(200),
  interest: z.string().min(1).max(100).nullable().default(null),
  city: citySchema.nullable().default(null),
  seasonId: z.string().min(1).nullable().default(null),
  isActive: z.boolean().default(true),
});
export const updateConversationPromptSchema = createConversationPromptSchema.partial();
export const conversationPromptIdParamSchema = idParamSchema;
export type CreateConversationPromptInput = z.infer<typeof createConversationPromptSchema>;
export type UpdateConversationPromptInput = z.infer<typeof updateConversationPromptSchema>;

const badgeRequirementSchema = z
  .object({
    type: z.enum(["LEVEL", "STREAK_DAYS"]),
    value: z.number().int().positive(),
  })
  .nullable()
  .default(null);

export const createBadgeDefinitionSchema = z.object({
  kind: badgeKindSchema,
  titleKey: z.string().min(1).max(200),
  descriptionKey: z.string().min(1).max(200),
  iconKey: z.string().min(1).max(200),
  requirement: badgeRequirementSchema,
  seasonId: z.string().min(1).nullable().default(null),
  isActive: z.boolean().default(true),
  shape: badgeShapeSchema.nullable().default(null),
  backgroundColor: hexColorSchema.nullable().default(null),
  borderColor: hexColorSchema.nullable().default(null),
  iconName: badgeIconNameSchema.nullable().default(null),
  imageUrl: z.string().url().nullable().default(null),
  designConfig: z.record(z.string(), z.unknown()).nullable().default(null),
});
export const updateBadgeDefinitionSchema = createBadgeDefinitionSchema.partial();
export const badgeDefinitionIdParamSchema = idParamSchema;
export type CreateBadgeDefinitionInput = z.infer<typeof createBadgeDefinitionSchema>;
export type UpdateBadgeDefinitionInput = z.infer<typeof updateBadgeDefinitionSchema>;

export const createQuestSeasonSchema = z.object({
  titleKey: z.string().min(1).max(200),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isActive: z.boolean().default(true),
});
export const updateQuestSeasonSchema = createQuestSeasonSchema.partial();
export const questSeasonIdParamSchema = idParamSchema;
export type CreateQuestSeasonInput = z.infer<typeof createQuestSeasonSchema>;
export type UpdateQuestSeasonInput = z.infer<typeof updateQuestSeasonSchema>;
