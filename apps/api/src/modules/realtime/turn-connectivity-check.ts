import { createSocket } from "node:dgram";
import { randomBytes } from "node:crypto";
import { env } from "../../shared/config/env.js";
import { logger } from "../../shared/logger.js";

const STUN_BINDING_REQUEST_TYPE = 0x0001;
const STUN_MAGIC_COOKIE = 0x2112a442;
const STUN_HEADER_LENGTH = 20;
const STUN_TIMEOUT_MS = 2000;

function buildStunBindingRequest(): Buffer {
  const packet = Buffer.alloc(STUN_HEADER_LENGTH);
  packet.writeUInt16BE(STUN_BINDING_REQUEST_TYPE, 0);
  packet.writeUInt16BE(0, 2);
  packet.writeUInt32BE(STUN_MAGIC_COOKIE, 4);
  randomBytes(12).copy(packet, 8);
  return packet;
}

export function checkTurnConnectivity(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createSocket("udp4");
    let settled = false;

    const finish = (reachable: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      resolve(reachable);
    };

    const timer = setTimeout(() => finish(false), STUN_TIMEOUT_MS);

    socket.once("message", () => finish(true));
    socket.once("error", () => finish(false));

    socket.send(buildStunBindingRequest(), env.TURN_PORT, env.TURN_HOST, (error) => {
      if (error) finish(false);
    });
  });
}

export async function assertTurnReachableOrWarn(): Promise<void> {
  const reachable = await checkTurnConnectivity();
  if (!reachable) {
    logger.error(
      { turnHost: env.TURN_HOST, turnPort: env.TURN_PORT },
      "TURN server unreachable - video calls will fail because iceTransportPolicy is forced to relay. Run `docker compose up -d` to start coturn.",
    );
    return;
  }
  logger.info({ turnHost: env.TURN_HOST, turnPort: env.TURN_PORT }, "TURN server reachable");
}
