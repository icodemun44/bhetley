import { ClientSocketEvent } from "@nepchat/types";
import type { AppSocket } from "../../shared/socket/types.js";
import { heartbeat } from "./presence.service.js";

export function registerPresenceHandlers(socket: AppSocket): void {
  socket.on(ClientSocketEvent.PresenceHeartbeat, () => {
    void heartbeat(socket.data.actor.participantId, socket.id);
  });
}
