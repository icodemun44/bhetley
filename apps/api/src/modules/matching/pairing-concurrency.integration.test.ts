import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ChatMode,
  ClientSocketEvent,
  ServerSocketEvent,
  type MatchedPayload,
} from "@nepchat/types";
import { createSocketServer, shutdownSocketServer } from "../../socket-server.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { flushTestRedis } from "../../shared/redis/redis.test-helpers.js";
import { closeRedis } from "../../shared/redis/redis.client.js";
import { prisma } from "../../shared/prisma/client.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "../auth/guest-cookie.js";

const runInRedisMode = process.env.REALTIME_DRIVER === "redis";

describe.skipIf(!runInRedisMode)("redis-backed matchmaking concurrency", () => {
  let httpServer: HttpServer;
  let io: AppSocketServer;
  let baseUrl: string;
  const createdParticipantIds: string[] = [];

  beforeAll(async () => {
    await flushTestRedis();
    httpServer = createServer();
    io = createSocketServer(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await shutdownSocketServer(io);
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));

    await prisma.block.deleteMany({
      where: { blockerParticipantId: { in: createdParticipantIds } },
    });
    await prisma.chatSession.deleteMany({
      where: { participantAId: { in: createdParticipantIds } },
    });
    await prisma.anonymousIdentity.deleteMany({
      where: { participantId: { in: createdParticipantIds } },
    });
    await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
    await flushTestRedis();
    await closeRedis();
  });

  async function connectGuest(): Promise<{ socket: ClientSocket; participantId: string }> {
    const participant = await createGuestParticipant("127.0.0.1");
    createdParticipantIds.push(participant.id);
    const socket = ioClient(baseUrl, {
      transports: ["websocket"],
      extraHeaders: { Cookie: `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participant.id)}` },
    });
    await new Promise<void>((resolve, reject) => {
      socket.once("connect", () => resolve());
      socket.once("connect_error", reject);
    });
    return { socket, participantId: participant.id };
  }

  function onceMatched(socket: ClientSocket): Promise<MatchedPayload> {
    return new Promise((resolve) => socket.once(ServerSocketEvent.Matched, resolve));
  }

  it("pairs exactly one couple from three queued participants and leaves one waiting", async () => {
    const a = await connectGuest();
    const b = await connectGuest();
    const c = await connectGuest();

    let matchedCount = 0;
    for (const client of [a, b, c]) {
      client.socket.on(ServerSocketEvent.Matched, () => {
        matchedCount += 1;
      });
    }

    a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    c.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });

    await Promise.race([onceMatched(a.socket), onceMatched(b.socket), onceMatched(c.socket)]);
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(matchedCount).toBe(2);

    for (const client of [a, b, c]) client.socket.close();
  });

  it("ignores repeated join spam from one socket - a single queue entry, matched once", async () => {
    const a = await connectGuest();
    const b = await connectGuest();

    let aMatches = 0;
    a.socket.on(ServerSocketEvent.Matched, () => {
      aMatches += 1;
    });
    const bMatched = onceMatched(b.socket);

    for (let i = 0; i < 8; i += 1) {
      a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    }
    b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });

    await bMatched;
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(aMatches).toBe(1);

    a.socket.close();
    b.socket.close();
  });

  it("never matches a mutually blocked pair", async () => {
    const a = await connectGuest();
    const b = await connectGuest();

    await prisma.block.createMany({
      data: [
        { blockerParticipantId: a.participantId, blockedParticipantId: b.participantId },
        { blockerParticipantId: b.participantId, blockedParticipantId: a.participantId },
      ],
    });

    let matched = false;
    for (const client of [a, b]) {
      client.socket.on(ServerSocketEvent.Matched, () => {
        matched = true;
      });
    }

    a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });

    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(matched).toBe(false);

    a.socket.emit(ClientSocketEvent.LeaveQueue);
    b.socket.emit(ClientSocketEvent.LeaveQueue);
    a.socket.close();
    b.socket.close();
  });
});
