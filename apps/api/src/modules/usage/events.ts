import { ClientSocketEvent, ServerSocketEvent, SessionEndReason } from "@bhetly/types";
import type { AppSocket, AppSocketServer } from "../../shared/socket/types.js";
import { logger } from "../../shared/logger.js";
import { heartbeat as refreshPresence } from "../presence/presence.service.js";
import { endActiveSessionForSocket } from "../matching/events.js";
import { getActivePair } from "../matching/registry.js";
import { recordDurationEvent } from "../quests/progress.service.js";
import { elapsedSecondsSinceLastAccrual } from "./accrual-clock.js";
import { heartbeatLimiter } from "./rate-limits.js";
import { heartbeatSchema } from "./schemas.js";
import { accrueSeconds, getSecondsUsedToday } from "./usage-ledger.service.js";
import { checkUsage } from "./usage-check.js";

export function registerUsageHandlers(io: AppSocketServer, socket: AppSocket): void {
  socket.on(ClientSocketEvent.Heartbeat, (payload) => {
    void (async () => {
      if (!(await heartbeatLimiter.consume(socket.data.actor.participantId)).allowed) return;

      const parsed = heartbeatSchema.safeParse(payload);
      if (!parsed.success) return;

      const pair = await getActivePair(socket.id);
      if (!pair || pair.sessionId !== parsed.data.sessionId) return;

      const { participantId, userId } = socket.data.actor;
      void refreshPresence(participantId, socket.id);

      try {
        const elapsedSeconds = elapsedSecondsSinceLastAccrual(participantId);
        const secondsUsedToday =
          elapsedSeconds > 0
            ? await accrueSeconds(participantId, elapsedSeconds)
            : await getSecondsUsedToday(participantId);

        void recordDurationEvent(userId, elapsedSeconds, socket.id, io);

        const usage = await checkUsage(participantId, userId, secondsUsedToday);

        socket.emit(ServerSocketEvent.UsageUpdate, {
          secondsUsedToday: usage.secondsUsedToday,
          effectiveDailySeconds: usage.effectiveDailySeconds,
          remainingSeconds: usage.remainingSeconds,
          isSubscribed: usage.isSubscribed,
        });

        if (usage.limitReached) {
          socket.emit(ServerSocketEvent.TimeExpired, { sessionId: pair.sessionId });
          await endActiveSessionForSocket(io, socket, SessionEndReason.TimeLimitReached);
        }
      } catch (error) {
        logger.error({ err: error }, "heartbeat processing failed");
      }
    })();
  });
}
