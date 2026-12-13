import type { ReportReason } from "@nepchat/types";
import { prisma } from "../../shared/prisma/client.js";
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

  await createMutualBlock(input.reporterParticipantId, input.reportedParticipantId);
}
