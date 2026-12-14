import type { CursorPage } from "@nepchat/types";
import type { ApiClientCore } from "./create-api-client.js";

export type RelationshipStatus = "none" | "pending-outgoing" | "pending-incoming" | "accepted";

export interface ConnectionSummary {
  userId: string;
  nickname: string | null;
  connectedAt: string;
}

export interface IncomingRequestSummary {
  userId: string;
  nickname: string | null;
  requestedAt: string;
}

export interface DirectMessageResult {
  id: string;
  body: string;
  createdAt: string;
  isSelf: boolean;
}

function cursorParams(cursor?: string | null): Record<string, string> {
  return cursor ? { cursor } : {};
}

export function createSocialApi(client: ApiClientCore) {
  return {
    sendFollowRequest(userId: string, chatSessionId?: string) {
      return client.post<{ status: RelationshipStatus }>(
        `/social/follow/${userId}`,
        chatSessionId ? { chatSessionId } : undefined,
      );
    },
    acceptFollowRequest(userId: string) {
      return client.post<{ status: RelationshipStatus }>(`/social/follow/${userId}/accept`);
    },
    removeConnection(userId: string) {
      return client.delete<{ status: RelationshipStatus }>(`/social/follow/${userId}`);
    },
    getFollowStatus(userId: string) {
      return client.get<{ status: RelationshipStatus }>(`/social/follow/${userId}/status`);
    },
    getSessionFollowStatus(sessionId: string) {
      return client.get<{ userId: string | null; status: RelationshipStatus }>(
        `/social/session/${sessionId}/follow-status`,
      );
    },
    listConnections(cursor?: string | null) {
      return client.get<CursorPage<ConnectionSummary>>("/social/connections", cursorParams(cursor));
    },
    listIncomingRequests(cursor?: string | null) {
      return client.get<CursorPage<IncomingRequestSummary>>(
        "/social/connections/requests",
        cursorParams(cursor),
      );
    },
    listDirectMessages(userId: string, cursor?: string | null) {
      return client.get<CursorPage<DirectMessageResult>>(
        `/social/messages/${userId}`,
        cursorParams(cursor),
      );
    },
    sendDirectMessage(userId: string, body: string) {
      return client.post<DirectMessageResult>(`/social/messages/${userId}`, { body });
    },
  };
}

export type SocialApi = ReturnType<typeof createSocialApi>;
