import { activeMatchStore } from "./store/index.js";
import type { ActivePair } from "./store/types.js";

export type { ActivePair } from "./store/types.js";

export const registerPair = (pair: ActivePair): Promise<void> =>
  activeMatchStore.registerPair(pair);

export const getActivePair = (socketId: string): Promise<ActivePair | null> =>
  activeMatchStore.getActivePair(socketId);

export const getActivePairByParticipant = (participantId: string): Promise<ActivePair | null> =>
  activeMatchStore.getActivePairByParticipant(participantId);

export const clearPair = (socketId: string): Promise<ActivePair | null> =>
  activeMatchStore.clearPair(socketId);

export const allActivePairs = (): Promise<ActivePair[]> => activeMatchStore.localActivePairs();
