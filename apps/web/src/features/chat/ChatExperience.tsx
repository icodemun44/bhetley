"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChatMode,
  ClientSocketEvent,
  type Interest,
  type NepalCity,
  type ReportReason,
  SessionEndReason,
} from "@nepchat/types";
import {
  LocalMediaStatus,
  MatchmakingStatus,
  type MatchPreferences,
  useFrameSampling,
  useLocalMedia,
  useMatchmaking,
  useSocket,
  useTextChat,
  useUsage,
  useWebRtc,
  WebRtcConnectionState,
} from "@nepchat/hooks";
import { ApiRequestError } from "@nepchat/client";
import { Coins, Flag, FlipHorizontal2, PhoneOff, SkipForward } from "lucide-react";
import {
  Button,
  buttonVariants,
  CallControls,
  IconButton,
  LiveRegion,
  MessageComposer,
  MessageThread,
  Spinner,
  VideoStage,
  VideoTile,
} from "@nepchat/design-system";
import { apiClient, API_BASE_URL } from "@/lib/api-client";
import { meQueryOptions, useMe } from "@/features/auth/useMe";
import { RewardedAdDialog } from "@/features/ads/RewardedAdDialog";
import { SponsorBanner } from "@/features/ads/SponsorBanner";
import { SendCoinsDialog } from "@/features/coins/SendCoinsDialog";
import { MatchPreferencesPicker } from "./MatchPreferencesPicker";
import { ReportDialog } from "./ReportDialog";

type PendingIntent = "skip" | "leave" | null;

const MATCH_PREFERENCES_STORAGE_KEY = "nepchat:match-preferences";
const WEBRTC_CONNECT_TIMEOUT_MS = 25_000;

interface StoredMatchPreferences {
  interests: Interest[];
  city: NepalCity | null;
}

function loadStoredPreferences(): StoredMatchPreferences {
  if (typeof window === "undefined") return { interests: [], city: null };
  try {
    const raw = window.localStorage.getItem(MATCH_PREFERENCES_STORAGE_KEY);
    if (!raw) return { interests: [], city: null };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { interests: [], city: null };
    const candidate = parsed as Partial<StoredMatchPreferences>;
    return {
      interests: Array.isArray(candidate.interests) ? candidate.interests : [],
      city: typeof candidate.city === "string" ? candidate.city : null,
    };
  } catch {
    return { interests: [], city: null };
  }
}

export function ChatExperience() {
  const t = useTranslations("chat");
  const queryClient = useQueryClient();
  const [identityReady, setIdentityReady] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isAdOpen, setIsAdOpen] = useState(false);
  const [isSendCoinsOpen, setIsSendCoinsOpen] = useState(false);
  const [startRequestId, setStartRequestId] = useState(0);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [city, setCity] = useState<NepalCity | null>(null);
  const wantsToSearchRef = useRef(false);
  const pendingIntentRef = useRef<PendingIntent>(null);
  const desiredModeRef = useRef<ChatMode>(ChatMode.Video);
  const desiredPreferencesRef = useRef<MatchPreferences>({});

  const meQuery = useMe();
  const localMedia = useLocalMedia();
  const { socket, connectionError, iceServers } = useSocket(identityReady ? API_BASE_URL : "");
  const matchmaking = useMatchmaking(socket);
  const isMatched = matchmaking.status === MatchmakingStatus.Matched;
  const isVideoMatch = isMatched && matchmaking.mode === ChatMode.Video;
  const isTextMatch = isMatched && matchmaking.mode === ChatMode.Text;
  const webrtc = useWebRtc({
    socket,
    sessionId: isVideoMatch ? matchmaking.sessionId : null,
    isInitiator: matchmaking.isInitiator,
    localStream: localMedia.stream,
    iceServers,
  });
  const usage = useUsage({ socket, sessionId: isMatched ? matchmaking.sessionId : null });
  const textChat = useTextChat({ socket, sessionId: isTextMatch ? matchmaking.sessionId : null });
  useFrameSampling({
    socket,
    sessionId: isVideoMatch ? matchmaking.sessionId : null,
    remoteStream: webrtc.remoteStream,
    enabled: isVideoMatch && matchmaking.shouldSampleRemote,
  });

  useEffect(() => {
    if (meQuery.isSuccess) setIdentityReady(true);
  }, [meQuery.isSuccess]);

  useEffect(() => {
    const stored = loadStoredPreferences();
    setInterests(stored.interests);
    setCity(stored.city);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const value: StoredMatchPreferences = { interests, city };
    window.localStorage.setItem(MATCH_PREFERENCES_STORAGE_KEY, JSON.stringify(value));
  }, [interests, city]);

  useEffect(() => {
    if (!wantsToSearchRef.current) return;
    if (matchmaking.status !== MatchmakingStatus.Idle) return;
    if (!socket) return;
    if (
      desiredModeRef.current === ChatMode.Video &&
      localMedia.status !== LocalMediaStatus.Granted
    ) {
      return;
    }
    wantsToSearchRef.current = false;
    matchmaking.join(desiredModeRef.current, desiredPreferencesRef.current);
  }, [socket, localMedia.status, matchmaking.status, matchmaking.join, startRequestId]);

  useEffect(() => {
    if (matchmaking.status !== MatchmakingStatus.Ended) return;
    const intent = pendingIntentRef.current;
    pendingIntentRef.current = null;
    const connectionFailed = matchmaking.endReason === SessionEndReason.ConnectionFailed;
    if (intent === "skip" || connectionFailed) {
      matchmaking.join(desiredModeRef.current, desiredPreferencesRef.current);
    } else if (intent === "leave") {
      matchmaking.leaveQueue();
      localMedia.stop();
    }
  }, [
    matchmaking.status,
    matchmaking.endReason,
    matchmaking.join,
    matchmaking.leaveQueue,
    localMedia.stop,
  ]);

  const handleStart = useCallback(
    async (mode: ChatMode) => {
      desiredModeRef.current = mode;
      desiredPreferencesRef.current = {
        ...(interests.length > 0 ? { interests } : {}),
        ...(city !== null ? { city } : {}),
      };
      wantsToSearchRef.current = true;
      setStartRequestId((current) => current + 1);
      await queryClient.ensureQueryData(meQueryOptions);
      setIdentityReady(true);
      if (mode === ChatMode.Video) await localMedia.request();
    },
    [queryClient, localMedia.request, interests, city],
  );

  const handleSkip = useCallback(() => {
    pendingIntentRef.current = "skip";
    matchmaking.skip();
  }, [matchmaking.skip]);

  const handleConnectionFailed = useCallback(() => {
    const sessionId = matchmaking.sessionId;
    if (!socket || !sessionId) return;
    pendingIntentRef.current = "skip";
    socket.emit(ClientSocketEvent.WebrtcFailed, { sessionId });
  }, [socket, matchmaking.sessionId]);

  const handleLeave = useCallback(() => {
    pendingIntentRef.current = "leave";
    matchmaking.skip();
  }, [matchmaking.skip]);

  const handleFindAgain = useCallback(() => {
    matchmaking.join(desiredModeRef.current, desiredPreferencesRef.current);
  }, [matchmaking.join]);

  useEffect(() => {
    if (!isVideoMatch) return;
    if (webrtc.connectionState === WebRtcConnectionState.Failed) {
      handleConnectionFailed();
    }
  }, [isVideoMatch, webrtc.connectionState, handleConnectionFailed]);

  useEffect(() => {
    if (!isVideoMatch) return;
    if (webrtc.connectionState === WebRtcConnectionState.Connected) return;
    const timer = setTimeout(handleConnectionFailed, WEBRTC_CONNECT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isVideoMatch, webrtc.connectionState, handleConnectionFailed]);

  const handleReportSubmit = useCallback(
    (reason: ReportReason) => {
      matchmaking.report(reason);
      setIsReportOpen(false);
    },
    [matchmaking.report],
  );

  const sendGiftMutation = useMutation({
    mutationFn: (amount: number) => {
      const sessionId = matchmaking.sessionId;
      if (!sessionId) return Promise.reject(new Error("No active session"));
      return apiClient.coins.sendGiftToSession(sessionId, amount);
    },
    onSuccess: () => {
      setIsSendCoinsOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["coins", "wallet"] });
    },
  });

  if (connectionError === "REGION_BLOCKED") {
    return (
      <ChatMessageScreen
        title={t("regionBlockedTitle")}
        body={t("regionBlockedBody")}
        action={null}
      />
    );
  }

  if (localMedia.status === LocalMediaStatus.Denied) {
    return (
      <ChatMessageScreen
        title={t("mediaDeniedTitle")}
        body={t("mediaDeniedBody")}
        action={
          <Button onClick={() => void handleStart(ChatMode.Video)}>{t("retryButton")}</Button>
        }
      />
    );
  }

  if (localMedia.status === LocalMediaStatus.Unavailable) {
    return (
      <ChatMessageScreen
        title={t("mediaUnavailableTitle")}
        body={t("mediaUnavailableBody")}
        action={
          <Button onClick={() => void handleStart(ChatMode.Video)}>{t("retryButton")}</Button>
        }
      />
    );
  }

  if (localMedia.status === LocalMediaStatus.Requesting) {
    return (
      <ChatMessageScreen title={t("requestingMedia")} body="" action={<Spinner size={28} />} />
    );
  }

  if (matchmaking.status === MatchmakingStatus.Searching && matchmaking.lastError) {
    return (
      <ChatMessageScreen
        title={t("searchErrorTitle")}
        body={t("searchErrorBody")}
        action={
          <Button
            onClick={() => {
              matchmaking.leaveQueue();
              void handleStart(desiredModeRef.current);
            }}
          >
            {t("retryButton")}
          </Button>
        }
      />
    );
  }

  if (matchmaking.status === MatchmakingStatus.Searching) {
    const isPreparingVideo = desiredModeRef.current === ChatMode.Video;

    return (
      <ChatMessageScreen
        title={t("searchingTitle")}
        body={t("searchingSubtitle")}
        media={
          isPreparingVideo ? (
            <div className="w-full max-w-xs">
              <VideoTile
                stream={localMedia.stream}
                muted
                mirrored={localMedia.isSelfViewMirrored}
                cameraOff={!localMedia.isCameraOn}
                label={t("you")}
                className="aspect-video w-full"
              />
              <p className="mt-2 text-xs text-muted-foreground">{t("cameraPreviewHint")}</p>
            </div>
          ) : undefined
        }
        action={
          <>
            <Spinner size={28} />
            <Button
              variant="ghost"
              onClick={() => {
                matchmaking.leaveQueue();
                localMedia.stop();
              }}
            >
              {t("cancelSearch")}
            </Button>
          </>
        }
      />
    );
  }

  if (matchmaking.status === MatchmakingStatus.Ended) {
    const isTimeLimitReached = matchmaking.endReason === SessionEndReason.TimeLimitReached;

    return (
      <>
        <ChatMessageScreen
          title={t("endedTitle")}
          body={t(`endReasons.${matchmaking.endReason ?? SessionEndReason.PeerDisconnected}`)}
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              {isTimeLimitReached ? (
                <Button onClick={() => setIsAdOpen(true)}>{t("watchAdButton")}</Button>
              ) : (
                <Button onClick={handleFindAgain}>{t("findAnother")}</Button>
              )}
              <Link href="/" className={buttonVariants({ variant: "secondary" })}>
                {t("backHome")}
              </Link>
            </div>
          }
        />
        <RewardedAdDialog open={isAdOpen} onOpenChange={setIsAdOpen} onGranted={handleFindAgain} />
      </>
    );
  }

  if (isTextMatch) {
    return (
      <>
        <LiveRegion message={t("connectedAnnouncement")} />
        <main id="main-content" className="fixed inset-0 flex flex-col bg-background">
          <header className="flex items-center justify-between gap-3 border-b border-border p-3">
            <span className="text-sm font-semibold text-foreground">{t("stranger")}</span>
            {!usage.isSubscribed && usage.remainingSeconds !== null && (
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                {t("timeRemainingLabel")}: {formatRemainingTime(usage.remainingSeconds)}
              </span>
            )}
            <div className="flex items-center gap-1">
              {matchmaking.partnerIsRegistered && (
                <IconButton
                  icon={<Coins size={18} />}
                  label={t("sendCoins")}
                  onClick={() => setIsSendCoinsOpen(true)}
                />
              )}
              <IconButton
                icon={<SkipForward size={18} />}
                label="Next"
                variant="primary"
                onClick={handleSkip}
              />
              <IconButton
                icon={<Flag size={18} />}
                label="Report"
                onClick={() => setIsReportOpen(true)}
              />
              <IconButton
                icon={<PhoneOff size={18} />}
                label="Leave"
                variant="danger"
                onClick={handleLeave}
              />
            </div>
          </header>
          <MessageThread messages={textChat.messages} emptyLabel={t("textChatEmpty")} />
          <MessageComposer
            onSend={textChat.sendMessage}
            placeholder={t("messagePlaceholder")}
            sendLabel={t("send")}
          />
        </main>
        <ReportDialog
          open={isReportOpen}
          onOpenChange={setIsReportOpen}
          onSubmit={handleReportSubmit}
        />
        <SendCoinsDialog
          open={isSendCoinsOpen}
          onOpenChange={(next) => {
            setIsSendCoinsOpen(next);
            if (!next) sendGiftMutation.reset();
          }}
          onSubmit={(amount) => sendGiftMutation.mutate(amount)}
          isSubmitting={sendGiftMutation.isPending}
          errorMessage={
            sendGiftMutation.error instanceof ApiRequestError
              ? sendGiftMutation.error.message
              : sendGiftMutation.isError
                ? t("sendError")
                : undefined
          }
        />
      </>
    );
  }

  if (isVideoMatch) {
    return (
      <>
        <LiveRegion message={t("connectedAnnouncement")} />
        <div className="fixed inset-0 overflow-hidden">
          <VideoStage>
            <VideoTile
              stream={webrtc.remoteStream}
              label={t("stranger")}
              cameraOff={webrtc.remoteStream === null}
            />
            {webrtc.connectionState !== WebRtcConnectionState.Connected && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 text-video-chrome-text">
                <Spinner size={28} />
                <p className="text-sm font-medium">{t("connectingToStranger")}</p>
              </div>
            )}
            {!usage.isSubscribed && usage.remainingSeconds !== null && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-video-chrome-bg px-3 py-1 text-sm font-medium text-video-chrome-text">
                {t("timeRemainingLabel")}: {formatRemainingTime(usage.remainingSeconds)}
              </div>
            )}
            {matchmaking.partnerIsRegistered && (
              <IconButton
                icon={<Coins size={18} />}
                label={t("sendCoins")}
                variant="secondary"
                onClick={() => setIsSendCoinsOpen(true)}
                className="absolute top-4 right-4"
              />
            )}
            <div className="absolute bottom-24 right-4 sm:bottom-28 sm:right-8">
              <VideoTile
                variant="thumbnail"
                stream={localMedia.stream}
                muted
                mirrored={localMedia.isSelfViewMirrored}
                label={t("you")}
                cameraOff={!localMedia.isCameraOn}
              />
              <IconButton
                icon={<FlipHorizontal2 size={14} />}
                label={t("flipSelfView")}
                size="sm"
                variant="secondary"
                onClick={localMedia.toggleSelfViewMirrored}
                className="absolute -top-2 -left-2"
              />
            </div>
            <CallControls
              isMicOn={localMedia.isMicOn}
              isCameraOn={localMedia.isCameraOn}
              onToggleMic={localMedia.toggleMic}
              onToggleCamera={localMedia.toggleCamera}
              onNext={handleSkip}
              onReport={() => setIsReportOpen(true)}
              onLeave={handleLeave}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 sm:bottom-8"
            />
          </VideoStage>
        </div>
        <ReportDialog
          open={isReportOpen}
          onOpenChange={setIsReportOpen}
          onSubmit={handleReportSubmit}
        />
        <SendCoinsDialog
          open={isSendCoinsOpen}
          onOpenChange={(next) => {
            setIsSendCoinsOpen(next);
            if (!next) sendGiftMutation.reset();
          }}
          onSubmit={(amount) => sendGiftMutation.mutate(amount)}
          isSubmitting={sendGiftMutation.isPending}
          errorMessage={
            sendGiftMutation.error instanceof ApiRequestError
              ? sendGiftMutation.error.message
              : sendGiftMutation.isError
                ? t("sendError")
                : undefined
          }
        />
      </>
    );
  }

  return (
    <ChatMessageScreen
      title={t("introTitle")}
      body={t("introSubtitle")}
      action={
        <div className="flex w-full flex-col items-center gap-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => void handleStart(ChatMode.Video)}>{t("startButton")}</Button>
            <Button variant="secondary" onClick={() => void handleStart(ChatMode.Text)}>
              {t("startTextButton")}
            </Button>
          </div>
          <MatchPreferencesPicker
            interests={interests}
            city={city}
            onToggleInterest={(interest) =>
              setInterests((current) =>
                current.includes(interest)
                  ? current.filter((existing) => existing !== interest)
                  : [...current, interest],
              )
            }
            onChangeCity={setCity}
          />
          <SponsorBanner />
        </div>
      }
    />
  );
}

interface ChatMessageScreenProps {
  title: string;
  body: string;
  media?: ReactNode;
  action: ReactNode;
}

const SECONDS_PER_MINUTE = 60;

function formatRemainingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function ChatMessageScreen({ title, body, media, action }: ChatMessageScreenProps) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <LiveRegion message={title} />
      <h1 className="text-balance text-2xl font-bold text-foreground">{title}</h1>
      {body !== "" && <p className="text-muted-foreground">{body}</p>}
      {media !== undefined && <div className="mt-2 flex justify-center">{media}</div>}
      <div className="mt-2 flex flex-col items-center gap-3">{action}</div>
    </main>
  );
}
