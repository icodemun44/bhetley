import { ClientSocketEvent, ModerationEventType, SessionEndReason } from "@nepchat/types";
import type { AppSocket, AppSocketServer } from "../../shared/socket/types.js";
import { logger } from "../../shared/logger.js";
import { endActiveSessionForSocket } from "../matching/events.js";
import { getActivePair } from "../matching/registry.js";
import { getFrameClassifier } from "./frame-classifier.js";
import { writeModerationEvent } from "./moderation-event.service.js";
import { frameSampleLimiter } from "./rate-limits.js";
import { frameSampleSchema } from "./schemas.js";
import { markSampleReceived } from "./sampling-tracker.js";

export function registerModerationHandlers(io: AppSocketServer, socket: AppSocket): void {
  socket.on(ClientSocketEvent.FrameSample, (payload) => {
    void (async () => {
      if (!(await frameSampleLimiter.consume(socket.data.actor.participantId)).allowed) return;

      const parsed = frameSampleSchema.safeParse(payload);
      if (!parsed.success) return;

      const pair = await getActivePair(socket.id);
      if (!pair || pair.sessionId !== parsed.data.sessionId) return;

      markSampleReceived(pair.sessionId, socket.id);

      const targetParticipantId =
        pair.participantIdA === socket.data.actor.participantId
          ? pair.participantIdB
          : pair.participantIdA;

      try {
        const imageBytes = Buffer.from(parsed.data.imageBase64, "base64");
        const result = await getFrameClassifier().classify(imageBytes);
        logger.debug(
          { sessionId: pair.sessionId, score: result.score, flagged: result.flagged },
          "moderation: frame sample classified",
        );
        if (!result.flagged) return;

        await writeModerationEvent({
          participantId: targetParticipantId,
          type: ModerationEventType.FrameFlagged,
          chatSessionId: pair.sessionId,
          detail: `score=${result.score.toFixed(3)}`,
        });

        await endActiveSessionForSocket(io, socket, SessionEndReason.ModerationBlocked);
      } catch (error) {
        logger.error({ err: error }, "frame moderation failed");
      }
    })();
  });
}
