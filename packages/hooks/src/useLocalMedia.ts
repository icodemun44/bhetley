"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const LocalMediaStatus = {
  Idle: "idle",
  Requesting: "requesting",
  Granted: "granted",
  Denied: "denied",
  Unavailable: "unavailable",
} as const;
export type LocalMediaStatus = (typeof LocalMediaStatus)[keyof typeof LocalMediaStatus];

const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 30 },
};

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

export interface UseLocalMediaResult {
  stream: MediaStream | null;
  status: LocalMediaStatus;
  isMicOn: boolean;
  isCameraOn: boolean;
  isSelfViewMirrored: boolean;
  request: () => Promise<boolean>;
  stop: () => void;
  toggleMic: () => void;
  toggleCamera: () => void;
  toggleSelfViewMirrored: () => void;
}

export function useLocalMedia(): UseLocalMediaResult {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<LocalMediaStatus>(LocalMediaStatus.Idle);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isSelfViewMirrored, setIsSelfViewMirrored] = useState(true);
  const streamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef(true);

  const stop = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    setStream(null);
    setStatus(LocalMediaStatus.Idle);
  }, []);

  const request = useCallback(async (): Promise<boolean> => {
    if (streamRef.current) return true;
    setStatus(LocalMediaStatus.Requesting);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: VIDEO_CONSTRAINTS,
        audio: AUDIO_CONSTRAINTS,
      });
      if (!isMountedRef.current) {
        for (const track of mediaStream.getTracks()) track.stop();
        return false;
      }
      streamRef.current = mediaStream;
      setStream(mediaStream);
      setIsMicOn(true);
      setIsCameraOn(true);
      setStatus(LocalMediaStatus.Granted);
      return true;
    } catch (error) {
      const isPermissionError =
        error instanceof DOMException &&
        (error.name === "NotAllowedError" || error.name === "SecurityError");
      setStatus(isPermissionError ? LocalMediaStatus.Denied : LocalMediaStatus.Unavailable);
      return false;
    }
  }, []);

  const toggleMic = useCallback(() => {
    setIsMicOn((current) => {
      const next = !current;
      for (const track of streamRef.current?.getAudioTracks() ?? []) track.enabled = next;
      return next;
    });
  }, []);

  const toggleCamera = useCallback(() => {
    setIsCameraOn((current) => {
      const next = !current;
      for (const track of streamRef.current?.getVideoTracks() ?? []) track.enabled = next;
      return next;
    });
  }, []);

  const toggleSelfViewMirrored = useCallback(() => {
    setIsSelfViewMirrored((current) => !current);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    };
  }, []);

  return {
    stream,
    status,
    isMicOn,
    isCameraOn,
    isSelfViewMirrored,
    request,
    stop,
    toggleMic,
    toggleCamera,
    toggleSelfViewMirrored,
  };
}
