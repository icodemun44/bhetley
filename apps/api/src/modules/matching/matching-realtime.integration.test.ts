import type { AddressInfo } from "node:net";
import { createServer, type Server as HttpServer } from "node:http";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ChatMode,
  ClientSocketEvent,
  Interest,
  NepalCity,
  ParticipantKind,
  ReportReason,
  ServerSocketEvent,
  SessionEndReason,
  type MatchedPayload,
  type SessionEndedPayload,
  type WebrtcOfferPayload,
} from "@bhetly/types";
import { hashForLookup } from "@bhetly/utils";
import { createSocketServer, shutdownSocketServer } from "../../socket-server.js";
import type { AppSocketServer } from "../../shared/socket/types.js";
import { env } from "../../shared/config/env.js";
import { createGuestParticipant } from "../auth/guest.service.js";
import { encodeGuestCookie, GUEST_COOKIE_NAME } from "../auth/guest-cookie.js";
import { issueSession } from "../auth/session.service.js";
import { ACCESS_TOKEN_COOKIE_NAME } from "../auth/session-cookies.js";
import { prisma } from "../../shared/prisma/client.js";

let httpServer: HttpServer;
let io: AppSocketServer;
let baseUrl: string;
const createdParticipantIds: string[] = [];
const createdUserIds: string[] = [];

beforeAll(async () => {
  httpServer = createServer();
  io = createSocketServer(httpServer);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const { port } = httpServer.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await shutdownSocketServer(io);
  io.close();
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));

  await prisma.moderationEvent.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.report.deleteMany({
    where: { reporterParticipantId: { in: createdParticipantIds } },
  });
  await prisma.block.deleteMany({
    where: { blockerParticipantId: { in: createdParticipantIds } },
  });
  await prisma.chatSession.deleteMany({
    where: { participantAId: { in: createdParticipantIds } },
  });
  await prisma.anonymousIdentity.deleteMany({
    where: { participantId: { in: createdParticipantIds } },
  });
  await prisma.subscription.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.authSession.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.participant.deleteMany({ where: { id: { in: createdParticipantIds } } });
});

interface GuestClient {
  socket: ClientSocket;
  participantId: string;
}

async function connectAsGuest(): Promise<GuestClient> {
  const participant = await createGuestParticipant("127.0.0.1");
  createdParticipantIds.push(participant.id);

  const cookie = `${GUEST_COOKIE_NAME}=${encodeGuestCookie(participant.id)}`;
  const socket = ioClient(baseUrl, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie },
  });

  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });

  return { socket, participantId: participant.id };
}

async function connectAsPremiumUser(label: string, targetCity: NepalCity): Promise<GuestClient> {
  const participant = await prisma.participant.create({ data: { kind: ParticipantKind.User } });
  createdParticipantIds.push(participant.id);

  const phone = `+977-matching-${participant.id}`;
  const user = await prisma.user.create({
    data: {
      participantId: participant.id,
      phoneHash: hashForLookup(phone, env.HASH_SECRET),
      phoneEncrypted: "encrypted",
      nickname: label,
    },
  });
  createdUserIds.push(user.id);

  await prisma.subscription.create({
    data: {
      userId: user.id,
      plan: "PREMIUM_MONTHLY",
      status: "ACTIVE",
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      targetCity,
    },
  });

  const session = await issueSession(user, { ip: "127.0.0.1", userAgent: null });
  const cookie = `${ACCESS_TOKEN_COOKIE_NAME}=${session.accessToken}`;
  const socket = ioClient(baseUrl, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie },
  });

  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", reject);
  });

  return { socket, participantId: participant.id };
}

function waitForEvent<T>(socket: ClientSocket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

describe("matching + realtime signaling", () => {
  it("matches two queued participants and relays webrtc signaling between them", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();

    const matchedA = waitForEvent<MatchedPayload>(a.socket, ServerSocketEvent.Matched);
    const matchedB = waitForEvent<MatchedPayload>(b.socket, ServerSocketEvent.Matched);

    a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });

    const [payloadA, payloadB] = await Promise.all([matchedA, matchedB]);
    expect(payloadA.sessionId).toBe(payloadB.sessionId);
    expect(payloadA.isInitiator).not.toBe(payloadB.isInitiator);

    const sessionId = payloadA.sessionId;

    const offerReceived = waitForEvent<WebrtcOfferPayload>(b.socket, ServerSocketEvent.WebrtcOffer);
    a.socket.emit(ClientSocketEvent.WebrtcOffer, { sessionId, sdp: "fake-offer-sdp" });
    const offerPayload = await offerReceived;
    expect(offerPayload.sdp).toBe("fake-offer-sdp");
    expect(offerPayload.sessionId).toBe(sessionId);

    const endedA = waitForEvent<SessionEndedPayload>(a.socket, ServerSocketEvent.SessionEnded);
    const endedB = waitForEvent<SessionEndedPayload>(b.socket, ServerSocketEvent.SessionEnded);
    a.socket.emit(ClientSocketEvent.Skip, { sessionId });
    const [endA, endB] = await Promise.all([endedA, endedB]);
    expect(endA.reason).toBe(SessionEndReason.Skipped);
    expect(endB.reason).toBe(SessionEndReason.Skipped);

    const dbSession = await prisma.chatSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(dbSession.endReason).toBe(SessionEndReason.Skipped);
    expect(dbSession.endedAt).not.toBeNull();

    a.socket.close();
    b.socket.close();
  });

  it("filing a report ends the session and mutually blocks the pair from rematching", async () => {
    const a = await connectAsGuest();
    const b = await connectAsGuest();

    const matchedA = waitForEvent<MatchedPayload>(a.socket, ServerSocketEvent.Matched);
    const matchedB = waitForEvent<MatchedPayload>(b.socket, ServerSocketEvent.Matched);
    a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    const [payloadA] = await Promise.all([matchedA, matchedB]);
    const sessionId = payloadA.sessionId;

    const endedA = waitForEvent<SessionEndedPayload>(a.socket, ServerSocketEvent.SessionEnded);
    const endedB = waitForEvent<SessionEndedPayload>(b.socket, ServerSocketEvent.SessionEnded);
    a.socket.emit(ClientSocketEvent.Report, { sessionId, reason: ReportReason.Harassment });
    const [endA, endB] = await Promise.all([endedA, endedB]);
    expect(endA.reason).toBe(SessionEndReason.Reported);
    expect(endB.reason).toBe(SessionEndReason.Reported);

    const blockCount = await prisma.block.count({
      where: { blockerParticipantId: { in: [a.participantId, b.participantId] } },
    });
    expect(blockCount).toBe(2);

    let rematched = false;
    a.socket.once(ServerSocketEvent.Matched, () => {
      rematched = true;
    });
    b.socket.once(ServerSocketEvent.Matched, () => {
      rematched = true;
    });

    a.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });
    b.socket.emit(ClientSocketEvent.JoinQueue, { mode: ChatMode.Video });

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(rematched).toBe(false);

    a.socket.emit(ClientSocketEvent.LeaveQueue);
    b.socket.emit(ClientSocketEvent.LeaveQueue);
    a.socket.close();
    b.socket.close();
  });

  it("prioritizes a premium user's target city over a same-interest competitor", async () => {
    const interestCompetitor = await connectAsGuest();
    const cityMatch = await connectAsGuest();
    const premium = await connectAsPremiumUser("target-city-premium", NepalCity.Pokhara);

    const matchedPremium = waitForEvent<MatchedPayload>(premium.socket, ServerSocketEvent.Matched);
    const matchedCityMatch = waitForEvent<MatchedPayload>(
      cityMatch.socket,
      ServerSocketEvent.Matched,
    );

    let interestCompetitorMatched = false;
    interestCompetitor.socket.once(ServerSocketEvent.Matched, () => {
      interestCompetitorMatched = true;
    });

    interestCompetitor.socket.emit(ClientSocketEvent.JoinQueue, {
      mode: ChatMode.Video,
      interests: [Interest.Music],
    });
    cityMatch.socket.emit(ClientSocketEvent.JoinQueue, {
      mode: ChatMode.Video,
      city: NepalCity.Pokhara,
    });
    premium.socket.emit(ClientSocketEvent.JoinQueue, {
      mode: ChatMode.Video,
      interests: [Interest.Music],
    });

    const [payloadPremium, payloadCityMatch] = await Promise.all([
      matchedPremium,
      matchedCityMatch,
    ]);
    expect(payloadPremium.sessionId).toBe(payloadCityMatch.sessionId);
    expect(interestCompetitorMatched).toBe(false);

    interestCompetitor.socket.emit(ClientSocketEvent.LeaveQueue);
    interestCompetitor.socket.close();
    cityMatch.socket.close();
    premium.socket.close();
  });
});
