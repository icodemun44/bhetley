import { PrismaClient } from "@prisma/client";
import {
  NEPAL_BADGE_DEFINITIONS,
  NEPAL_CONVERSATION_PROMPTS,
  NEPAL_QUEST_TEMPLATES,
} from "./content/nepal-content-pack.js";

const prisma = new PrismaClient();

async function seedQuestTemplates(): Promise<void> {
  for (const template of NEPAL_QUEST_TEMPLATES) {
    await prisma.questTemplate.upsert({
      where: { id: template.id },
      create: template,
      update: template,
    });
  }
}

async function seedConversationPrompts(): Promise<void> {
  for (const prompt of NEPAL_CONVERSATION_PROMPTS) {
    await prisma.conversationPrompt.upsert({
      where: { id: prompt.id },
      create: prompt,
      update: prompt,
    });
  }
}

async function seedBadgeDefinitions(): Promise<void> {
  for (const badge of NEPAL_BADGE_DEFINITIONS) {
    await prisma.badgeDefinition.upsert({
      where: { id: badge.id },
      create: badge,
      update: badge,
    });
  }
}

async function seed(): Promise<void> {
  await seedQuestTemplates();
  await seedConversationPrompts();
  await seedBadgeDefinitions();
  process.stdout.write(
    `seeded ${NEPAL_QUEST_TEMPLATES.length} quest templates, ${NEPAL_CONVERSATION_PROMPTS.length} conversation prompts, and ${NEPAL_BADGE_DEFINITIONS.length} badge definitions\n`,
  );
}

seed()
  .catch((error: unknown) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
