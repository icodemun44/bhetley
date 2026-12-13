import { createHmac } from "node:crypto";
import type { IceServerConfig, IceServersPayload } from "@nepchat/types";
import { env } from "../../shared/config/env.js";

function buildTurnCredential(participantId: string): { username: string; credential: string } {
  const expiresAt = Math.floor(Date.now() / 1000) + env.TURN_CREDENTIAL_TTL_SECONDS;
  const username = `${expiresAt}:${participantId}`;
  const credential = createHmac("sha1", env.TURN_STATIC_AUTH_SECRET)
    .update(username)
    .digest("base64");
  return { username, credential };
}

function turnUrls(): string[] {
  const urls = [
    `turn:${env.TURN_HOST}:${env.TURN_PORT}?transport=udp`,
    `turn:${env.TURN_HOST}:${env.TURN_PORT}?transport=tcp`,
  ];
  if (env.TURN_TLS_PORT) urls.push(`turns:${env.TURN_HOST}:${env.TURN_TLS_PORT}?transport=tcp`);
  return urls;
}

export function getIceServers(participantId: string): IceServersPayload {
  const { username, credential } = buildTurnCredential(participantId);
  const iceServers: IceServerConfig[] = [
    { urls: env.STUN_URLS },
    { urls: turnUrls(), username, credential },
  ];

  return { iceServers, relayOnly: env.FEATURE_FORCE_TURN_RELAY };
}
