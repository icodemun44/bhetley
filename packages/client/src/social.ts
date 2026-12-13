import type { CursorPage } from "@nepchat/types";
import type { ApiClientCore } from "./create-api-client.js";

export interface ConnectionSummary {
  userId: string;
  nickname: string | null;
  followedAt: string;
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
    follow(userId: string) {
      return client.post<{ following: boolean }>(`/social/follow/${userId}`);
    },
    unfollow(userId: string) {
      return client.delete<{ following: boolean }>(`/social/follow/${userId}`);
    },
    listFollowing(cursor?: string | null) {
      return client.get<CursorPage<ConnectionSummary>>("/social/following", cursorParams(cursor));
    },
    listFollowers(cursor?: string | null) {
      return client.get<CursorPage<ConnectionSummary>>("/social/followers", cursorParams(cursor));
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
