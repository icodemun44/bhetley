import type { CursorPage, ReportReason } from "@nepchat/types";
import { ModerationEventType, ReportStatus } from "@nepchat/types";
import { AppError } from "../../shared/errors/app-error.js";
import { prisma } from "../../shared/prisma/client.js";
import { writeModerationEvent } from "../moderation/moderation-event.service.js";
import { createMutualBlock } from "./block.service.js";

export interface FileReportInput {
  chatSessionId: string;
  reporterParticipantId: string;
  reportedParticipantId: string;
  reason: ReportReason;
  details?: string;
}

export async function fileReport(input: FileReportInput): Promise<void> {
  await prisma.report.create({
    data: {
      chatSessionId: input.chatSessionId,
      reporterParticipantId: input.reporterParticipantId,
      reportedParticipantId: input.reportedParticipantId,
      reason: input.reason,
      ...(input.details !== undefined ? { details: input.details } : {}),
    },
  });

  await writeModerationEvent({
    participantId: input.reportedParticipantId,
    type: ModerationEventType.ReportFiled,
    chatSessionId: input.chatSessionId,
    detail: input.reason,
  });

  await createMutualBlock(input.reporterParticipantId, input.reportedParticipantId);
}

const REPORTS_PAGE_SIZE = 30;

const REVIEWABLE_STATUSES: readonly ReportStatus[] = [
  ReportStatus.UnderReview,
  ReportStatus.ActionTaken,
  ReportStatus.Dismissed,
];

export interface ReportSummary {
  id: string;
  chatSessionId: string;
  reporterParticipantId: string;
  reportedParticipantId: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reviewedByUserId: string | null;
  reviewedAt: Date | null;
  resolutionNotes: string | null;
  createdAt: Date;
}

export async function listReports(
  status: ReportStatus | null,
  cursor: string | null,
): Promise<CursorPage<ReportSummary>> {
  const rows = await prisma.report.findMany({
    where: status ? { status } : {},
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: REPORTS_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > REPORTS_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, REPORTS_PAGE_SIZE) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  return {
    items: page.map((row) => ({
      id: row.id,
      chatSessionId: row.chatSessionId,
      reporterParticipantId: row.reporterParticipantId,
      reportedParticipantId: row.reportedParticipantId,
      reason: row.reason as ReportReason,
      details: row.details,
      status: row.status as ReportStatus,
      reviewedByUserId: row.reviewedByUserId,
      reviewedAt: row.reviewedAt,
      resolutionNotes: row.resolutionNotes,
      createdAt: row.createdAt,
    })),
    nextCursor,
  };
}

export async function reviewReport(
  reportId: string,
  reviewedByUserId: string,
  status: ReportStatus,
  resolutionNotes?: string,
): Promise<ReportSummary> {
  if (!REVIEWABLE_STATUSES.includes(status)) {
    throw AppError.validation(
      "A report can only be moved to under review, action taken, or dismissed",
    );
  }

  const existing = await prisma.report.findUnique({ where: { id: reportId } });
  if (!existing) throw AppError.notFound("Report not found");

  const updated = await prisma.report.update({
    where: { id: reportId },
    data: {
      status,
      reviewedByUserId,
      reviewedAt: new Date(),
      ...(resolutionNotes !== undefined ? { resolutionNotes } : {}),
    },
  });

  return {
    id: updated.id,
    chatSessionId: updated.chatSessionId,
    reporterParticipantId: updated.reporterParticipantId,
    reportedParticipantId: updated.reportedParticipantId,
    reason: updated.reason as ReportReason,
    details: updated.details,
    status: updated.status as ReportStatus,
    reviewedByUserId: updated.reviewedByUserId,
    reviewedAt: updated.reviewedAt,
    resolutionNotes: updated.resolutionNotes,
    createdAt: updated.createdAt,
  };
}
