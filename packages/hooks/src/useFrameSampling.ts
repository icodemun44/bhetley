"use client";

import { useEffect } from "react";
import type { Socket } from "socket.io-client";
import { ClientSocketEvent } from "@nepchat/types";

const FRAME_SAMPLE_INTERVAL_MS = 8_000;
const FRAME_SAMPLE_SIZE_PX = 224;
const FRAME_SAMPLE_JPEG_QUALITY = 0.6;

export interface UseFrameSamplingParams {
  socket: Socket | null;
  sessionId: string | null;
  remoteStream: MediaStream | null;
  enabled: boolean;
}

async function captureFrameAsBase64(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): Promise<string | null> {
  if (video.readyState < video.HAVE_CURRENT_DATA) return null;
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.drawImage(video, 0, 0, FRAME_SAMPLE_SIZE_PX, FRAME_SAMPLE_SIZE_PX);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", FRAME_SAMPLE_JPEG_QUALITY);
  });
  if (!blob) return null;

  const buffer = await blob.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function useFrameSampling({
  socket,
  sessionId,
  remoteStream,
  enabled,
}: UseFrameSamplingParams): void {
  useEffect(() => {
    if (!enabled || !socket || !sessionId || !remoteStream) return;
    const activeSocket = socket;
    const activeSessionId = sessionId;

    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = remoteStream;
    void video.play().catch(() => {});

    const canvas = document.createElement("canvas");
    canvas.width = FRAME_SAMPLE_SIZE_PX;
    canvas.height = FRAME_SAMPLE_SIZE_PX;

    let cancelled = false;

    const intervalId = setInterval(() => {
      void (async () => {
        const imageBase64 = await captureFrameAsBase64(video, canvas);
        if (!imageBase64 || cancelled) return;
        activeSocket.emit(ClientSocketEvent.FrameSample, {
          sessionId: activeSessionId,
          imageBase64,
        });
      })();
    }, FRAME_SAMPLE_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      video.srcObject = null;
    };
  }, [socket, sessionId, remoteStream, enabled]);
}
