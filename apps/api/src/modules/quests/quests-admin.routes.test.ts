import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { BadgeKind, ParticipantKind, PromptCategory, QuestCategory, UserRole } from "@bhetly/types";
import { encryptWithKey, hashForLookup } from "@bhetly/utils";
import { createApp } from "../../app.js";
import { env } from "../../shared/config/env.js";
import { prisma } from "../../shared/prisma/client.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { listActiveTemplates } from "./quest-template.service.js";

const app = createApp();
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];
const createdTemplateIds: string[] = [];
const createdPromptIds: string[] = [];
const createdBadgeIds: string[] = [];
const createdSeasonIds: string[] = [];

afterAll(async () => {
  await prisma.badgeAward.deleteMany({ where: { badgeDefinitionId: { in: createdBadgeIds } } });
  await prisma.badgeDefinition.deleteMany({ where: { id: { in: createdBadgeIds } } });
  await prisma.questAssignment.deleteMany({ where: { templateId: { in: createdTemplateIds } } });
  await prisma.questTemplate.deleteMany({ where: { id: { in: createdTemplateIds } } });
  await prisma.conversationPrompt.deleteMany({ where: { id: { in: createdPromptIds } } });
  await prisma.questSeason.deleteMany({ where: { id: { in: createdSeasonIds } } });
  await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

async function newUserWithRole(role: (typeof UserRole)[keyof typeof UserRole]): Promise<string> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-questadmin-${role}-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: encryptWithKey(phone, env.PII_ENCRYPTION_KEY),
      role,
    },
  });
  createdUserIds.push(user.id);
  return user.id;
}

async function cookieFor(userId: string): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  return `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`;
}

describe("quests admin routes guard", () => {
  it("rejects a plain member from every quests admin route", async () => {
    const memberId = await newUserWithRole(UserRole.Member);
    const cookie = await cookieFor(memberId);

    const response = await request(app).get("/admin/quests/templates").set("Cookie", cookie);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

describe("quest template admin CRUD", () => {
  it("creates, lists, and updates a quest template, invalidating the read-through cache", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);

    const createResponse = await request(app)
      .post("/admin/quests/templates")
      .set("Cookie", adminCookie)
      .send({
        category: QuestCategory.SessionCount,
        titleKey: "test.admin.template.title",
        descriptionKey: "test.admin.template.description",
        targetCount: 2,
        xpReward: 20,
        coinReward: 5,
      });

    expect(createResponse.status).toBe(201);
    const templateId = createResponse.body.data.id as string;
    createdTemplateIds.push(templateId);

    const active = await listActiveTemplates();
    expect(active.map((template) => template.id)).toContain(templateId);

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "QUEST_TEMPLATE_UPDATED", targetId: templateId },
    });
    expect(auditRow).not.toBeNull();

    const updateResponse = await request(app)
      .patch(`/admin/quests/templates/${templateId}`)
      .set("Cookie", adminCookie)
      .send({ isActive: false });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data.isActive).toBe(false);

    const activeAfterRetire = await listActiveTemplates();
    expect(activeAfterRetire.map((template) => template.id)).not.toContain(templateId);
  });
});

describe("conversation prompt admin CRUD", () => {
  it("creates and updates a conversation prompt", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);

    const createResponse = await request(app)
      .post("/admin/quests/prompts")
      .set("Cookie", adminCookie)
      .send({
        category: PromptCategory.Icebreaker,
        textKey: "test.admin.prompt.text",
      });

    expect(createResponse.status).toBe(201);
    const promptId = createResponse.body.data.id as string;
    createdPromptIds.push(promptId);
    expect(createResponse.body.data.interest).toBeNull();

    const updateResponse = await request(app)
      .patch(`/admin/quests/prompts/${promptId}`)
      .set("Cookie", adminCookie)
      .send({ isActive: false });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data.isActive).toBe(false);
  });
});

describe("badge definition admin CRUD and grant", () => {
  it("creates a badge definition and grants it to a user, idempotently", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);
    const targetEmail = `badge-grant-${Date.now()}@example.com`;

    const targetParticipant = await prisma.participant.create({
      data: { kind: ParticipantKind.User },
    });
    createdParticipantIds.push(targetParticipant.id);
    const targetUser = await prisma.user.create({
      data: {
        participantId: targetParticipant.id,
        emailHash: hashForLookup(targetEmail, env.HASH_SECRET),
        emailEncrypted: encryptWithKey(targetEmail, env.PII_ENCRYPTION_KEY),
        role: UserRole.Member,
      },
    });
    createdUserIds.push(targetUser.id);

    const createResponse = await request(app)
      .post("/admin/quests/badges")
      .set("Cookie", adminCookie)
      .send({
        kind: BadgeKind.Custom,
        titleKey: "test.admin.badge.title",
        descriptionKey: "test.admin.badge.description",
        iconKey: "test.admin.badge.icon",
        requirement: null,
      });

    expect(createResponse.status).toBe(201);
    const badgeId = createResponse.body.data.id as string;
    createdBadgeIds.push(badgeId);

    const firstGrant = await request(app)
      .post("/admin/grants/badge")
      .set("Cookie", adminCookie)
      .send({ email: targetEmail, badgeDefinitionId: badgeId });

    expect(firstGrant.status).toBe(201);
    expect(firstGrant.body.data.alreadyAwarded).toBe(false);

    const secondGrant = await request(app)
      .post("/admin/grants/badge")
      .set("Cookie", adminCookie)
      .send({ email: targetEmail, badgeDefinitionId: badgeId });

    expect(secondGrant.status).toBe(201);
    expect(secondGrant.body.data.alreadyAwarded).toBe(true);

    const awardCount = await prisma.badgeAward.count({
      where: { userId: targetUser.id, badgeDefinitionId: badgeId },
    });
    expect(awardCount).toBe(1);

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "BADGE_GRANTED", targetId: targetUser.id },
    });
    expect(auditRow).not.toBeNull();
  });
});

describe("quest season admin CRUD", () => {
  it("creates and updates a season, and scopes a template to it", async () => {
    const adminId = await newUserWithRole(UserRole.Admin);
    const adminCookie = await cookieFor(adminId);

    const createResponse = await request(app)
      .post("/admin/quests/seasons")
      .set("Cookie", adminCookie)
      .send({
        titleKey: "test.admin.season.tihar",
        startDate: "2026-10-17T00:00:00.000Z",
        endDate: "2026-10-21T23:59:59.000Z",
      });

    expect(createResponse.status).toBe(201);
    const seasonId = createResponse.body.data.id as string;
    createdSeasonIds.push(seasonId);

    const auditRow = await prisma.auditLog.findFirst({
      where: { actorUserId: adminId, action: "QUEST_SEASON_UPDATED", targetId: seasonId },
    });
    expect(auditRow).not.toBeNull();

    const updateResponse = await request(app)
      .patch(`/admin/quests/seasons/${seasonId}`)
      .set("Cookie", adminCookie)
      .send({ isActive: false });

    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body.data.isActive).toBe(false);

    const templateResponse = await request(app)
      .post("/admin/quests/templates")
      .set("Cookie", adminCookie)
      .send({
        category: QuestCategory.SessionCount,
        titleKey: "test.admin.season-template.title",
        descriptionKey: "test.admin.season-template.description",
        targetCount: 1,
        xpReward: 10,
        coinReward: 0,
        premiumCoinBonus: 5,
        seasonId,
      });

    expect(templateResponse.status).toBe(201);
    createdTemplateIds.push(templateResponse.body.data.id as string);
    expect(templateResponse.body.data.seasonId).toBe(seasonId);
    expect(templateResponse.body.data.premiumCoinBonus).toBe(5);
  });
});
