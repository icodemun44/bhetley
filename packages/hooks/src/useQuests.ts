"use client";

import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  ServerSocketEvent,
  type BadgeAwardedPayload,
  type LevelUpPayload,
  type QuestCompletedPayload,
  type QuestProgressUpdatedPayload,
} from "@bhetly/types";

export type QuestLiveEvent =
  | { type: "progress"; payload: QuestProgressUpdatedPayload }
  | { type: "completed"; payload: QuestCompletedPayload }
  | { type: "levelUp"; payload: LevelUpPayload }
  | { type: "badgeAwarded"; payload: BadgeAwardedPayload };

export interface UseQuestsResult {
  lastEvent: QuestLiveEvent | null;
}

export function useQuests(socket: Socket | null): UseQuestsResult {
  const [lastEvent, setLastEvent] = useState<QuestLiveEvent | null>(null);

  useEffect(() => {
    if (!socket) return;
    const activeSocket = socket;

    function handleProgress(payload: QuestProgressUpdatedPayload): void {
      setLastEvent({ type: "progress", payload });
    }
    function handleCompleted(payload: QuestCompletedPayload): void {
      setLastEvent({ type: "completed", payload });
    }
    function handleLevelUp(payload: LevelUpPayload): void {
      setLastEvent({ type: "levelUp", payload });
    }
    function handleBadgeAwarded(payload: BadgeAwardedPayload): void {
      setLastEvent({ type: "badgeAwarded", payload });
    }

    activeSocket.on(ServerSocketEvent.QuestProgressUpdated, handleProgress);
    activeSocket.on(ServerSocketEvent.QuestCompleted, handleCompleted);
    activeSocket.on(ServerSocketEvent.LevelUp, handleLevelUp);
    activeSocket.on(ServerSocketEvent.BadgeAwarded, handleBadgeAwarded);

    return () => {
      activeSocket.off(ServerSocketEvent.QuestProgressUpdated, handleProgress);
      activeSocket.off(ServerSocketEvent.QuestCompleted, handleCompleted);
      activeSocket.off(ServerSocketEvent.LevelUp, handleLevelUp);
      activeSocket.off(ServerSocketEvent.BadgeAwarded, handleBadgeAwarded);
    };
  }, [socket]);

  return { lastEvent };
}
