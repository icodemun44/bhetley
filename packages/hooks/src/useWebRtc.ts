"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  ClientSocketEvent,
  ServerSocketEvent,
  type IceServersPayload,
  type WebrtcAnswerPayload,
  type WebrtcConnectedPayload,
  type WebrtcIceCandidatePayload,
  type WebrtcOfferPayload,
} from "@nepchat/types";

export const WebRtcConnectionState = {
  New: "new",
  Connecting: "connecting",
  Connected: "connected",
  Failed: "failed",
  Closed: "closed",
} as const;
export type WebRtcConnectionState =
  (typeof WebRtcConnectionState)[keyof typeof WebRtcConnectionState];

export interface UseWebRtcParams {
  socket: Socket | null;
  sessionId: string | null;
  isInitiator: boolean;
  localStream: MediaStream | null;
  iceServers: IceServersPayload | null;
}

export interface UseWebRtcResult {
  remoteStream: MediaStream | null;
  connectionState: WebRtcConnectionState;
  replaceVideoTrack: (track: MediaStreamTrack) => Promise<boolean>;
}

export function useWebRtc(params: UseWebRtcParams): UseWebRtcResult {
  const { socket, sessionId, isInitiator, localStream, iceServers } = params;
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [connectionState, setConnectionState] = useState<WebRtcConnectionState>(
    WebRtcConnectionState.New,
  );
  const peerRef = useRef<RTCPeerConnection | null>(null);

  useEffect(() => {
    if (!socket || !sessionId || !localStream || !iceServers) return;
    const activeSocket = socket;

    const peer = new RTCPeerConnection({
      iceServers: iceServers.iceServers,
      iceTransportPolicy: iceServers.relayOnly ? "relay" : "all",
    });
    peerRef.current = peer;
    setConnectionState(WebRtcConnectionState.Connecting);

    const remote = new MediaStream();
    setRemoteStream(remote);

    const pendingCandidates: RTCIceCandidateInit[] = [];
    let hasReportedConnected = false;

    for (const track of localStream.getTracks()) {
      peer.addTrack(track, localStream);
    }

    peer.ontrack = (event) => {
      const [stream] = event.streams;
      const tracks = stream ? stream.getTracks() : [event.track];
      for (const track of tracks) {
        if (!remote.getTracks().includes(track)) remote.addTrack(track);
      }
    };

    peer.onicecandidate = (event) => {
      if (!event.candidate) return;
      const payload: WebrtcIceCandidatePayload = {
        sessionId,
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
      };
      activeSocket.emit(ClientSocketEvent.WebrtcIceCandidate, payload);
    };

    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") {
        setConnectionState(WebRtcConnectionState.Connected);
        if (!hasReportedConnected) {
          hasReportedConnected = true;
          const payload: WebrtcConnectedPayload = { sessionId };
          activeSocket.emit(ClientSocketEvent.WebrtcConnected, payload);
        }
      } else if (peer.connectionState === "failed") {
        setConnectionState(WebRtcConnectionState.Failed);
      } else if (peer.connectionState === "closed") {
        setConnectionState(WebRtcConnectionState.Closed);
      } else {
        setConnectionState(WebRtcConnectionState.Connecting);
      }
    };

    async function flushPendingCandidates(): Promise<void> {
      while (pendingCandidates.length > 0) {
        const candidate = pendingCandidates.shift();
        if (candidate) await peer.addIceCandidate(candidate);
      }
    }

    async function handleOffer(payload: WebrtcOfferPayload): Promise<void> {
      if (payload.sessionId !== sessionId) return;
      await peer.setRemoteDescription({ type: "offer", sdp: payload.sdp });
      await flushPendingCandidates();
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      activeSocket.emit(ClientSocketEvent.WebrtcAnswer, { sessionId, sdp: answer.sdp ?? "" });
    }

    async function handleAnswer(payload: WebrtcAnswerPayload): Promise<void> {
      if (payload.sessionId !== sessionId) return;
      await peer.setRemoteDescription({ type: "answer", sdp: payload.sdp });
      await flushPendingCandidates();
    }

    async function handleIceCandidate(payload: WebrtcIceCandidatePayload): Promise<void> {
      if (payload.sessionId !== sessionId) return;
      const candidate: RTCIceCandidateInit = {
        candidate: payload.candidate,
        sdpMid: payload.sdpMid,
        sdpMLineIndex: payload.sdpMLineIndex,
      };
      if (peer.remoteDescription) {
        await peer.addIceCandidate(candidate);
      } else {
        pendingCandidates.push(candidate);
      }
    }

    const onOffer = (payload: WebrtcOfferPayload): void => {
      void handleOffer(payload);
    };
    const onAnswer = (payload: WebrtcAnswerPayload): void => {
      void handleAnswer(payload);
    };
    const onIceCandidate = (payload: WebrtcIceCandidatePayload): void => {
      void handleIceCandidate(payload);
    };

    activeSocket.on(ServerSocketEvent.WebrtcOffer, onOffer);
    activeSocket.on(ServerSocketEvent.WebrtcAnswer, onAnswer);
    activeSocket.on(ServerSocketEvent.WebrtcIceCandidate, onIceCandidate);

    if (isInitiator) {
      void (async () => {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        activeSocket.emit(ClientSocketEvent.WebrtcOffer, { sessionId, sdp: offer.sdp ?? "" });
      })();
    }

    return () => {
      activeSocket.off(ServerSocketEvent.WebrtcOffer, onOffer);
      activeSocket.off(ServerSocketEvent.WebrtcAnswer, onAnswer);
      activeSocket.off(ServerSocketEvent.WebrtcIceCandidate, onIceCandidate);
      peer.close();
      peerRef.current = null;
      setRemoteStream(null);
      setConnectionState(WebRtcConnectionState.Closed);
    };
  }, [socket, sessionId, isInitiator, localStream, iceServers]);

  const replaceVideoTrack = useCallback(async (track: MediaStreamTrack): Promise<boolean> => {
    const peer = peerRef.current;
    if (!peer) return false;
    const sender = peer.getSenders().find((candidate) => candidate.track?.kind === "video");
    if (!sender) return false;
    await sender.replaceTrack(track);
    return true;
  }, []);

  return { remoteStream, connectionState, replaceVideoTrack };
}
