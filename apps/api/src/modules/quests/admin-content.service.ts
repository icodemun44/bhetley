import {
  Prisma,
  type BadgeDefinition,
  type ConversationPrompt,
  type QuestSeason,
  type QuestTemplate,
} from "@prisma/client";
import { invalidateQuestContentCache } from "./quest-template.service.js";
import type {
  CreateBadgeDefinitionInput,
  CreateConversationPromptInput,
  CreateQuestSeasonInput,
  CreateQuestTemplateInput,
  UpdateBadgeDefinitionInput,
  UpdateConversationPromptInput,
  UpdateQuestSeasonInput,
  UpdateQuestTemplateInput,
} from "./schemas.js";
import { prisma } from "../../shared/prisma/client.js";

function stripUndefined<T extends Record<string, unknown>>(
  input: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) result[key] = value;
  }
  return result as { [K in keyof T]?: Exclude<T[K], undefined> };
}

export function listAllQuestTemplates(): Promise<QuestTemplate[]> {
  return prisma.questTemplate.findMany({ orderBy: { createdAt: "desc" } });
}

export async function createQuestTemplate(input: CreateQuestTemplateInput): Promise<QuestTemplate> {
  const template = await prisma.questTemplate.create({ data: input });
  invalidateQuestContentCache();
  return template;
}

export async function updateQuestTemplate(
  id: string,
  input: UpdateQuestTemplateInput,
): Promise<QuestTemplate> {
  const template = await prisma.questTemplate.update({
    where: { id },
    data: stripUndefined(input),
  });
  invalidateQuestContentCache();
  return template;
}

export function listAllConversationPrompts(): Promise<ConversationPrompt[]> {
  return prisma.conversationPrompt.findMany({ orderBy: { createdAt: "desc" } });
}

export async function createConversationPrompt(
  input: CreateConversationPromptInput,
): Promise<ConversationPrompt> {
  const prompt = await prisma.conversationPrompt.create({ data: input });
  invalidateQuestContentCache();
  return prompt;
}

export async function updateConversationPrompt(
  id: string,
  input: UpdateConversationPromptInput,
): Promise<ConversationPrompt> {
  const prompt = await prisma.conversationPrompt.update({
    where: { id },
    data: stripUndefined(input),
  });
  invalidateQuestContentCache();
  return prompt;
}

function toRequirementJson(
  requirement: CreateBadgeDefinitionInput["requirement"],
): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return requirement === null ? Prisma.JsonNull : requirement;
}

function toDesignConfigJson(
  designConfig: CreateBadgeDefinitionInput["designConfig"],
): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return designConfig === null ? Prisma.JsonNull : (designConfig as Prisma.InputJsonValue);
}

export function listAllBadgeDefinitions(): Promise<BadgeDefinition[]> {
  return prisma.badgeDefinition.findMany({ orderBy: { createdAt: "desc" } });
}

export function createBadgeDefinition(input: CreateBadgeDefinitionInput): Promise<BadgeDefinition> {
  return prisma.badgeDefinition.create({
    data: {
      ...input,
      requirement: toRequirementJson(input.requirement),
      designConfig: toDesignConfigJson(input.designConfig),
    },
  });
}

export function updateBadgeDefinition(
  id: string,
  input: UpdateBadgeDefinitionInput,
): Promise<BadgeDefinition> {
  const { requirement, designConfig, ...rest } = input;
  return prisma.badgeDefinition.update({
    where: { id },
    data: {
      ...stripUndefined(rest),
      ...(requirement !== undefined ? { requirement: toRequirementJson(requirement) } : {}),
      ...(designConfig !== undefined ? { designConfig: toDesignConfigJson(designConfig) } : {}),
    },
  });
}

export function listAllQuestSeasons(): Promise<QuestSeason[]> {
  return prisma.questSeason.findMany({ orderBy: { startDate: "desc" } });
}

export function createQuestSeason(input: CreateQuestSeasonInput): Promise<QuestSeason> {
  return prisma.questSeason.create({ data: input });
}

export function updateQuestSeason(id: string, input: UpdateQuestSeasonInput): Promise<QuestSeason> {
  return prisma.questSeason.update({ where: { id }, data: stripUndefined(input) });
}
