import { logger } from "../../shared/logger.js";
import { presenceStore } from "./presence.store.js";

export async function markOnline(participantId: string, socketId: string): Promise<void> {
  try {
    await presenceStore.markOnline(participantId, socketId);
  } catch (error) {
    logger.error({ err: error, participantId }, "presence:error marking online");
  }
}

export async function heartbeat(participantId: string, socketId: string): Promise<void> {
  try {
    await presenceStore.heartbeat(participantId, socketId);
  } catch (error) {
    logger.error({ err: error, participantId }, "presence:error refreshing heartbeat");
  }
}

export async function markOffline(participantId: string, socketId: string): Promise<void> {
  try {
    await presenceStore.markOffline(participantId, socketId);
  } catch (error) {
    logger.error({ err: error, participantId }, "presence:error marking offline");
  }
}

export function isOnline(participantId: string): Promise<boolean> {
  return presenceStore.isOnline(participantId);
}
