import { env } from "../config/env.js";

export function key(...parts: (string | number)[]): string {
  return `${env.REDIS_KEY_PREFIX}${parts.join(":")}`;
}

export const redisKeys = {
  matchQueue: (mode: string) => key("mm", "queue", mode),
  matchQueueSet: (mode: string) => key("mm", "queue", mode, "set"),
  matchQueueEntry: (socketId: string) => key("mm", "entry", socketId),

  match: (sessionId: string) => key("match", sessionId),
  matchBySocket: (socketId: string) => key("match", "sock", socketId),
  matchByParticipant: (participantId: string) => key("match", "participant", participantId),

  recentlyMatched: (participantId: string) => key("rm", participantId),

  presence: (participantId: string) => key("presence", participantId),

  questDailyAssignments: (userId: string, dateKey: string) =>
    key("quests", "daily", userId, dateKey),

  cityLeaderboard: (city: string) => key("quests", "leaderboard", "city", city),

  pairingTickLock: () => key("lock", "matching", "tick"),

  rateLimit: (name: string, subject: string) => key("rl", name, subject),
};
