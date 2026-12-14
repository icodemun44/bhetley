import { createHmac } from "node:crypto";
import type { IceServerConfig, IceServersPayload } from "@nepchat/types";
import { env, TurnProvider } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";

const METERED_CREDENTIALS_TIMEOUT_MS = 5000;

function buildSelfHostedTurnCredential(participantId: string): {
  username: string;
  credential: string;
} {
  const expiresAt = Math.floor(Date.now() / 1000) + env.TURN_CREDENTIAL_TTL_SECONDS;
  const username = `${expiresAt}:${participantId}`;
  const credential = createHmac("sha1", env.TURN_STATIC_AUTH_SECRET ?? "")
    .update(username)
    .digest("base64");
  return { username, credential };
}

function selfHostedTurnUrls(): string[] {
  const urls = [
    `turn:${env.TURN_HOST}:${env.TURN_PORT}?transport=udp`,
    `turn:${env.TURN_HOST}:${env.TURN_PORT}?transport=tcp`,
  ];
  if (env.TURN_TLS_PORT) urls.push(`turns:${env.TURN_HOST}:${env.TURN_TLS_PORT}?transport=tcp`);
  return urls;
}

function getSelfHostedIceServers(participantId: string): IceServerConfig[] {
  const { username, credential } = buildSelfHostedTurnCredential(participantId);
  return [{ urls: env.STUN_URLS }, { urls: selfHostedTurnUrls(), username, credential }];
}

async function fetchMeteredIceServers(): Promise<IceServerConfig[]> {
  const url = `https://${env.METERED_APP_NAME}.metered.live/api/v1/turn/credentials?apiKey=${env.METERED_API_KEY}`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(METERED_CREDENTIALS_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Metered TURN credentials request failed with status ${response.status}`);
  }
  return (await response.json()) as IceServerConfig[];
}

export async function getIceServers(participantId: string): Promise<IceServersPayload> {
  const relayOnly = env.FEATURE_FORCE_TURN_RELAY;

  if (env.TURN_PROVIDER === TurnProvider.Metered) {
    try {
      return { iceServers: await fetchMeteredIceServers(), relayOnly };
    } catch (error) {
      logger.error(
        { err: error },
        "failed to fetch Metered TURN credentials - a relay-forced call fails closed, a P2P-first call falls back to STUN-only with no relay path",
      );
      return { iceServers: relayOnly ? [] : [{ urls: env.STUN_URLS }], relayOnly };
    }
  }

  return { iceServers: getSelfHostedIceServers(participantId), relayOnly };
}
