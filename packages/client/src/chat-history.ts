import type { ChatMode, CursorPage, SessionEndReason } from "@nepchat/types";
import type { ApiClientCore } from "./create-api-client.js";

export interface SessionHistoryPartner {
  userId: string;
  nickname: string | null;
  isFollowing: boolean;
}

export interface SessionHistoryItem {
  id: string;
  mode: ChatMode;
  startedAt: string;
  endedAt: string | null;
  endReason: SessionEndReason | null;
  partner: SessionHistoryPartner | null;
}

export interface SessionHistoryMessage {
  id: string;
  body: string;
  createdAt: string;
  isSelf: boolean;
}

function cursorParams(cursor?: string | null): Record<string, string> {
  return cursor ? { cursor } : {};
}

export function createChatHistoryApi(client: ApiClientCore) {
  return {
    listSessionHistory(cursor?: string | null) {
      return client.get<CursorPage<SessionHistoryItem>>("/chat/history", cursorParams(cursor));
    },
    listSessionMessages(sessionId: string, cursor?: string | null) {
      return client.get<CursorPage<SessionHistoryMessage>>(
        `/chat/history/${sessionId}/messages`,
        cursorParams(cursor),
      );
    },
    getHistoryVisibility() {
      return client.get<{ hidden: boolean }>("/chat/history-visibility");
    },
    setHistoryVisibility(hidden: boolean) {
      return client.patch<{ hidden: boolean }>("/chat/history-visibility", { hidden });
    },
  };
}

export type ChatHistoryApi = ReturnType<typeof createChatHistoryApi>;
