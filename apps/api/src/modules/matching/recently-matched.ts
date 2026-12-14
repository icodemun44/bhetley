import { recentlyMatchedStore } from "./store/index.js";

export const recordMatch = (participantAId: string, participantBId: string): Promise<void> =>
  recentlyMatchedStore.recordMatch(participantAId, participantBId);

export const isRecentlyMatched = (
  participantAId: string,
  participantBId: string,
): Promise<boolean> => recentlyMatchedStore.isRecentlyMatched(participantAId, participantBId);
