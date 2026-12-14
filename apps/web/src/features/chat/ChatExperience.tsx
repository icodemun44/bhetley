"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChatMode,
  ClientSocketEvent,
  type Interest,
  type NepalCity,
  ParticipantKind,
  type ReportReason,
  SessionEndReason,
  SponsorBannerSlot,
} from "@bhetly/types";
import {
  LocalMediaStatus,
  MatchmakingStatus,
  type MatchPreferences,
  type UsageState,
  useFrameSampling,
  useLocalMedia,
  useMatchmaking,
  useQuests,
  useSocket,
  useTextChat,
  useUsage,
  useWebRtc,
  WebRtcConnectionState,
} from "@bhetly/hooks";
import { ApiRequestError, type RelationshipStatus } from "@bhetly/client";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Coins,
  Flag,
  FlipHorizontal2,
  Globe2,
  MessageCircle,
  PhoneOff,
  Plus,
  SkipForward,
  SwitchCamera,
  UserCheck,
  UserPlus,
  UserRoundPlus,
  VideoOff,
  X,
} from "lucide-react";
import {
  Button,
  buttonVariants,
  CallControls,
  Checkbox,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  IconButton,
  LiveRegion,
  MessageComposer,
  MessageThread,
  Spinner,
  VideoStage,
  VideoTile,
} from "@bhetly/design-system";
import { apiClient, API_BASE_URL } from "@/lib/api-client";
import { ME_QUERY_KEY, meQueryOptions, useMe } from "@/features/auth/useMe";
import { RewardedAdDialog } from "@/features/ads/RewardedAdDialog";
import { SponsorBanner } from "@/features/ads/SponsorBanner";
import { SendCoinsDialog } from "@/features/coins/SendCoinsDialog";
import { ChallengeCard } from "@/features/quests/ChallengeCard";
import { GuestXpNudge } from "@/features/quests/GuestXpNudge";
import {
  CITY_LABELS,
  CityPicker,
  INTEREST_LABELS,
  InterestsPicker,
} from "./MatchPreferencesPicker";
import { ReportDialog } from "./ReportDialog";
import { useDraggablePosition } from "./useDraggablePosition";

type PendingIntent = "skip" | "leave" | null;

const MATCH_PREFERENCES_STORAGE_KEY = "bhetly:match-preferences";
const WEBRTC_CONNECT_TIMEOUT_MS = 25_000;
const CONNECTED_TOAST_DURATION_MS = 3000;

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
  const tAccount = useTranslations("account");
  const tQuests = useTranslations("quests");
  const queryClient = useQueryClient();
  const [identityReady, setIdentityReady] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isAdOpen, setIsAdOpen] = useState(false);
  const [isSendCoinsOpen, setIsSendCoinsOpen] = useState(false);
  const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [isCityDialogOpen, setIsCityDialogOpen] = useState(false);
  const [showConnectedToast, setShowConnectedToast] = useState(false);
  const [startRequestId, setStartRequestId] = useState(0);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [city, setCity] = useState<NepalCity | null>(null);
  const videoStageRef = useRef<HTMLDivElement>(null);
  const selfViewRef = useRef<HTMLDivElement>(null);
  const selfViewDrag = useDraggablePosition(selfViewRef, videoStageRef);
  const wantsToSearchRef = useRef(false);
  const hasRequestedPreviewRef = useRef(false);
  const pendingIntentRef = useRef<PendingIntent>(null);
  const desiredModeRef = useRef<ChatMode>(ChatMode.Video);
  const desiredPreferencesRef = useRef<MatchPreferences>({});

  const meQuery = useMe();
  const isSignedIn = meQuery.data?.kind === ParticipantKind.User;
  const subscriptionQuery = useQuery({
    queryKey: ["payments", "subscription"],
    queryFn: () => apiClient.payments.getSubscriptionStatus(),
    enabled: isSignedIn,
  });
  const isPremium = subscriptionQuery.data?.isActive ?? false;
  const setTargetCityMutation = useMutation({
    mutationFn: (nextCity: NepalCity | null) => apiClient.payments.setTargetCity(nextCity),
  });
  const allowFollowMutation = useMutation({
    mutationFn: apiClient.auth.updateProfile,
    onSuccess: (result) => {
      queryClient.setQueryData(ME_QUERY_KEY, result);
    },
  });
  const todayUsageQuery = useQuery({
    queryKey: ["usage-today"],
    queryFn: () => apiClient.usage.getToday(),
    enabled: identityReady,
    staleTime: 20_000,
    refetchInterval: 20_000,
  });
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
  const questsLive = useQuests(socket);
  const [guestSessionCount, setGuestSessionCount] = useState(0);
  const [levelUpToast, setLevelUpToast] = useState<number | null>(null);
  const followStatusQuery = useQuery({
    queryKey: ["follow-status", matchmaking.sessionId],
    queryFn: () => apiClient.social.getSessionFollowStatus(matchmaking.sessionId as string),
    enabled: isMatched && isSignedIn && matchmaking.partnerIsRegistered,
  });
  const followMutation = useMutation({
    mutationFn: async () => {
      const peerUserId = followStatusQuery.data?.userId;
      if (!peerUserId) throw new Error("No connection target");
      const status = followStatusQuery.data?.status ?? "none";
      if (status === "none") {
        return apiClient.social.sendFollowRequest(peerUserId, matchmaking.sessionId ?? undefined);
      }
      if (status === "pending-outgoing") return apiClient.social.removeConnection(peerUserId);
      if (status === "pending-incoming") return apiClient.social.acceptFollowRequest(peerUserId);
      return apiClient.social.removeConnection(peerUserId);
    },
    onSuccess: (result) => {
      queryClient.setQueryData(
        ["follow-status", matchmaking.sessionId],
        (current: { userId: string | null; status: RelationshipStatus } | undefined) =>
          current ? { ...current, status: result.status } : current,
      );
    },
  });
  const connectionStatus: RelationshipStatus = followStatusQuery.data?.status ?? "none";
  const connectionButtonLabel =
    connectionStatus === "accepted"
      ? t("friends")
      : connectionStatus === "pending-outgoing"
        ? t("requestSent")
        : connectionStatus === "pending-incoming"
          ? t("acceptRequest")
          : t("addFriend");
  const liveSessionRemainingSeconds = useLiveRemainingSeconds(usage.remainingSeconds);
  const textChat = useTextChat({ socket, sessionId: isMatched ? matchmaking.sessionId : null });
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
    if (!isPremium) return;
    if (subscriptionQuery.data?.targetCity === undefined) return;
    setCity(subscriptionQuery.data.targetCity);
  }, [isPremium, subscriptionQuery.data?.targetCity]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const value: StoredMatchPreferences = { interests, city };
    window.localStorage.setItem(MATCH_PREFERENCES_STORAGE_KEY, JSON.stringify(value));
  }, [interests, city]);

  useEffect(() => {
    if (!identityReady) return;
    if (matchmaking.status !== MatchmakingStatus.Idle) return;
    if (localMedia.status !== LocalMediaStatus.Idle) return;
    if (hasRequestedPreviewRef.current) return;
    hasRequestedPreviewRef.current = true;
    void localMedia.request();
  }, [identityReady, matchmaking.status, localMedia.status, localMedia.request]);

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
    if (!isSignedIn) setGuestSessionCount((current) => current + 1);
    void queryClient.invalidateQueries({ queryKey: ["usage-today"] });
    const intent = pendingIntentRef.current;
    pendingIntentRef.current = null;
    const connectionFailed = matchmaking.endReason === SessionEndReason.ConnectionFailed;
    if (intent === "skip" || connectionFailed) {
      matchmaking.join(desiredModeRef.current, desiredPreferencesRef.current);
    } else if (intent === "leave") {
      matchmaking.leaveQueue();
      hasRequestedPreviewRef.current = false;
      localMedia.stop();
    }
  }, [
    matchmaking.status,
    matchmaking.endReason,
    matchmaking.join,
    matchmaking.leaveQueue,
    localMedia.stop,
    queryClient,
    isSignedIn,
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
      if (mode === ChatMode.Video) {
        await localMedia.request();
      } else {
        hasRequestedPreviewRef.current = false;
        localMedia.stop();
      }
    },
    [queryClient, localMedia.request, localMedia.stop, interests, city],
  );

  const handleSkip = useCallback(() => {
    pendingIntentRef.current = "skip";
    matchmaking.skip();
  }, [matchmaking.skip]);

  const handleSwitchCamera = useCallback(() => {
    void localMedia.switchCamera().then((track) => {
      if (track) void webrtc.replaceVideoTrack(track);
    });
  }, [localMedia.switchCamera, webrtc.replaceVideoTrack]);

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
    if (webrtc.connectionState !== WebRtcConnectionState.Connected) return;
    setShowConnectedToast(true);
    const timer = setTimeout(() => setShowConnectedToast(false), CONNECTED_TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [webrtc.connectionState]);

  useEffect(() => {
    if (questsLive.lastEvent?.type !== "levelUp") return;
    setLevelUpToast(questsLive.lastEvent.payload.level);
    const timer = setTimeout(() => setLevelUpToast(null), CONNECTED_TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [questsLive.lastEvent]);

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
        icon={<Globe2 size={26} strokeWidth={1.7} />}
        action={null}
      />
    );
  }

  if (wantsToSearchRef.current && localMedia.status === LocalMediaStatus.Denied) {
    return (
      <ChatMessageScreen
        title={t("mediaDeniedTitle")}
        body={t("mediaDeniedBody")}
        icon={<VideoOff size={26} strokeWidth={1.7} />}
        iconTone="destructive"
        action={
          <Button onClick={() => void handleStart(ChatMode.Video)}>{t("retryButton")}</Button>
        }
      />
    );
  }

  if (wantsToSearchRef.current && localMedia.status === LocalMediaStatus.Unavailable) {
    return (
      <ChatMessageScreen
        title={t("mediaUnavailableTitle")}
        body={t("mediaUnavailableBody")}
        icon={<AlertCircle size={26} strokeWidth={1.7} />}
        action={
          <Button onClick={() => void handleStart(ChatMode.Video)}>{t("retryButton")}</Button>
        }
      />
    );
  }

  if (wantsToSearchRef.current && localMedia.status === LocalMediaStatus.Requesting) {
    return (
      <ChatMessageScreen title={t("requestingMedia")} body="" action={<Spinner size={28} />} />
    );
  }

  if (matchmaking.status === MatchmakingStatus.Searching && matchmaking.lastError) {
    return (
      <ChatMessageScreen
        title={t("searchErrorTitle")}
        body={t("searchErrorBody")}
        icon={<AlertCircle size={26} strokeWidth={1.7} />}
        iconTone="destructive"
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
                className="aspect-video h-auto w-full"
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
                hasRequestedPreviewRef.current = false;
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
          icon={isTimeLimitReached ? <Clock size={26} strokeWidth={1.7} /> : undefined}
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
        <main id="main-content" className="fixed inset-0 z-50 flex flex-col bg-background">
          <header className="flex items-center justify-between gap-3 border-b border-border p-3">
            <span className="shrink-0 text-sm font-semibold text-foreground">{t("stranger")}</span>
            {!usage.isSubscribed && liveSessionRemainingSeconds !== null && (
              <span
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1.5 font-mono text-xs font-medium text-muted-foreground"
                aria-label={`${t("timeRemainingLabel")}: ${formatRemainingTime(liveSessionRemainingSeconds)}`}
              >
                <Clock size={13} strokeWidth={1.9} aria-hidden="true" />
                {formatRemainingTime(liveSessionRemainingSeconds)}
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
              {matchmaking.partnerIsRegistered && followStatusQuery.data?.userId && (
                <IconButton
                  icon={
                    connectionStatus === "accepted" ? (
                      <UserCheck size={18} />
                    ) : (
                      <UserPlus size={18} />
                    )
                  }
                  label={connectionButtonLabel}
                  disabled={followMutation.isPending || connectionStatus === "accepted"}
                  onClick={() => followMutation.mutate()}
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
          {matchmaking.prompt && (
            <div className="px-3 pt-3">
              <ChallengeCard prompt={matchmaking.prompt} />
            </div>
          )}
          {levelUpToast !== null && (
            <p role="status" className="px-3 pt-2 text-center text-sm font-medium text-primary">
              {tQuests("levelLabel", { level: levelUpToast })}
            </p>
          )}
          {followMutation.isError && (
            <p
              role="alert"
              className="border-b border-border bg-destructive-surface px-3 py-2 text-center text-xs text-destructive"
            >
              {followMutation.error instanceof ApiRequestError
                ? followMutation.error.message
                : t("followError")}
            </p>
          )}
          <div className="relative min-h-0 flex-1">
            <MessageThread
              messages={textChat.messages}
              emptyLabel={t("textChatEmpty")}
              className="absolute inset-0"
            />
            {textChat.messages.length === 0 && (
              <div className="absolute inset-x-4 bottom-4">
                <SponsorBanner slot={SponsorBannerSlot.Chat} />
              </div>
            )}
          </div>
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
        <div className="fixed inset-0 z-50 flex overflow-hidden lg:flex-row">
          <VideoStage ref={videoStageRef} className="flex-1">
            <VideoTile
              stream={webrtc.remoteStream}
              label={t("stranger")}
              cameraOff={webrtc.remoteStream === null}
              mirrored={localMedia.isSelfViewMirrored}
              fit="contain"
            />
            {webrtc.connectionState !== WebRtcConnectionState.Connected && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-video-chrome-bg-strong text-video-chrome-text">
                <Spinner size={28} />
                <p className="text-sm font-medium">{t("connectingToStranger")}</p>
              </div>
            )}
            {followMutation.isError && (
              <div className="absolute top-[106px] left-1/2 -translate-x-1/2 rounded-full border border-destructive/75 bg-video-chrome-bg-strong px-4 py-2.5 text-sm font-medium text-destructive">
                {followMutation.error instanceof ApiRequestError
                  ? followMutation.error.message
                  : t("followError")}
              </div>
            )}
            {showConnectedToast && (
              <div className="absolute top-[106px] left-1/2 -translate-x-1/2 rounded-full border border-video-chrome-border bg-video-chrome-bg-strong px-4 py-2.5 text-sm font-medium text-video-chrome-text">
                {t("connectedToast")}
              </div>
            )}
            {levelUpToast !== null && (
              <div className="absolute top-[150px] left-1/2 -translate-x-1/2 rounded-full border border-video-chrome-border bg-video-chrome-bg-strong px-4 py-2.5 text-sm font-medium text-video-chrome-text">
                {tQuests("levelLabel", { level: levelUpToast })}
              </div>
            )}
            {matchmaking.prompt && (
              <div className="absolute top-4 left-1/2 max-w-xs -translate-x-1/2">
                <ChallengeCard prompt={matchmaking.prompt} />
              </div>
            )}
            <div className="absolute top-4 left-4">
              <UsagePill usage={usage} label={t("timeRemainingLabel")} />
            </div>
            <div className="absolute top-4 right-4 lg:hidden">
              <IconButton
                icon={<MessageCircle size={18} />}
                label={t("openChat")}
                variant="secondary"
                onClick={() => setIsMobileChatOpen(true)}
              />
            </div>
            <div
              ref={selfViewRef}
              className={cn(
                "absolute bottom-40 right-4 touch-none sm:bottom-44 sm:right-8",
                selfViewDrag.isDragging ? "cursor-grabbing" : "cursor-grab",
              )}
              style={{
                transform: `translate3d(${selfViewDrag.position.x}px, ${selfViewDrag.position.y}px, 0)`,
              }}
              onPointerDown={(event) => {
                if (event.target instanceof Element && event.target.closest("button")) return;
                selfViewDrag.onPointerDown(event);
              }}
            >
              <VideoTile
                variant="thumbnail"
                stream={localMedia.stream}
                muted
                mirrored={localMedia.isSelfViewMirrored}
                fit="contain"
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
              {localMedia.canSwitchCamera && (
                <IconButton
                  icon={<SwitchCamera size={14} />}
                  label={t("switchCamera")}
                  size="sm"
                  variant="secondary"
                  onClick={handleSwitchCamera}
                  className="absolute -top-2 -right-2"
                />
              )}
            </div>
            <CallControls
              isMicOn={localMedia.isMicOn}
              isCameraOn={localMedia.isCameraOn}
              onToggleMic={localMedia.toggleMic}
              onToggleCamera={localMedia.toggleCamera}
              onNext={handleSkip}
              onReport={() => setIsReportOpen(true)}
              onLeave={handleLeave}
              onGift={matchmaking.partnerIsRegistered ? () => setIsSendCoinsOpen(true) : undefined}
              onFollow={
                matchmaking.partnerIsRegistered && followStatusQuery.data?.userId
                  ? () => followMutation.mutate()
                  : undefined
              }
              isConnected={connectionStatus === "accepted"}
              giftLabel={t("sendCoins")}
              followLabel={connectionButtonLabel}
              micLabel={t("mic")}
              cameraLabel={t("camera")}
              nextLabel={t("skip")}
              reportLabel={t("report")}
              leaveLabel={t("end")}
              className="absolute right-4 bottom-6 left-4 mx-auto sm:right-8 sm:bottom-8 sm:left-8"
            />
          </VideoStage>
          <div className="hidden w-96 shrink-0 flex-col border-l border-border bg-background lg:flex">
            <div className="border-b border-border p-3">
              <span className="text-sm font-semibold text-foreground">{t("stranger")}</span>
            </div>
            <div className="relative min-h-0 flex-1">
              <MessageThread
                messages={textChat.messages}
                emptyLabel={t("textChatEmpty")}
                className="absolute inset-0"
              />
              {textChat.messages.length === 0 && (
                <div className="absolute inset-x-4 bottom-4">
                  <SponsorBanner slot={SponsorBannerSlot.Chat} />
                </div>
              )}
            </div>
            <MessageComposer
              onSend={textChat.sendMessage}
              placeholder={t("messagePlaceholder")}
              sendLabel={t("send")}
            />
          </div>
          {isMobileChatOpen && (
            <div className="fixed inset-0 z-[60] flex flex-col bg-background lg:hidden">
              <div className="flex items-center justify-between gap-3 border-b border-border p-3">
                <span className="text-sm font-semibold text-foreground">{t("stranger")}</span>
                <IconButton
                  icon={<X size={18} />}
                  label={t("closeChat")}
                  variant="ghost"
                  onClick={() => setIsMobileChatOpen(false)}
                />
              </div>
              <div className="relative min-h-0 flex-1">
                <MessageThread
                  messages={textChat.messages}
                  emptyLabel={t("textChatEmpty")}
                  className="absolute inset-0"
                />
                {textChat.messages.length === 0 && (
                  <div className="absolute inset-x-4 bottom-4">
                    <SponsorBanner slot={SponsorBannerSlot.Chat} />
                  </div>
                )}
              </div>
              <MessageComposer
                onSend={textChat.sendMessage}
                placeholder={t("messagePlaceholder")}
                sendLabel={t("send")}
              />
            </div>
          )}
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

  const todayUsage = todayUsageQuery.data;
  const showTimePill = todayUsage !== undefined && !todayUsage.isSubscribed;

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-md flex-col gap-3.5 px-5 pt-5 pb-8 lg:max-w-4xl lg:flex-row lg:items-start lg:gap-10 lg:pt-12"
    >
      <div className="relative h-52 w-full shrink-0 overflow-hidden rounded-[20px] bg-neutral-900 lg:h-[460px] lg:w-[420px]">
        {localMedia.status === LocalMediaStatus.Granted && localMedia.stream ? (
          <VideoTile
            stream={localMedia.stream}
            muted
            mirrored={localMedia.isSelfViewMirrored}
            cameraOff={!localMedia.isCameraOn}
            className="size-full"
          />
        ) : localMedia.status === LocalMediaStatus.Denied ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
            <VideoOff size={22} strokeWidth={1.7} className="text-neutral-500" />
            <span className="text-xs text-neutral-400">{t("mediaDeniedTitle")}</span>
          </div>
        ) : localMedia.status === LocalMediaStatus.Unavailable ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
            <AlertCircle size={22} strokeWidth={1.7} className="text-neutral-500" />
            <span className="text-xs text-neutral-400">{t("mediaUnavailableTitle")}</span>
          </div>
        ) : localMedia.status === LocalMediaStatus.Requesting ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <Spinner size={22} className="text-neutral-500" />
            <span className="text-xs text-neutral-400">{t("requestingMedia")}</span>
          </div>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-medium tracking-[0.14em] text-neutral-600 uppercase">
            camera preview
          </span>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-video-chrome-bg-strong px-2.5 py-1.5 text-xs font-medium text-video-chrome-text">
          {t("cameraPreviewHint")}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3.5 lg:pt-1">
        {showTimePill && todayUsage.remainingSeconds !== null && (
          <div
            className={cn(
              "hidden items-center gap-2.5 rounded-full px-4 py-3 lg:flex",
              isSignedIn ? "bg-muted" : "bg-warning-surface",
            )}
          >
            <Clock
              size={18}
              strokeWidth={1.85}
              className={isSignedIn ? "text-muted-foreground" : "text-warning"}
            />
            <span className="text-sm text-foreground">
              {isSignedIn ? t("timeRemainingLabel") : t("guestTimeRemainingLabel")}
            </span>
            <span className="ml-auto font-mono text-sm font-medium text-foreground">
              {formatRemainingTime(todayUsage.remainingSeconds)}
            </span>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-2xl font-normal tracking-tight text-foreground">
            {t("introTitle")}
          </h1>
          {!isSignedIn && (
            <p className="text-sm text-muted-foreground">{t("introSubtitleGuest")}</p>
          )}
        </div>

        <SponsorBanner slot={SponsorBannerSlot.Lobby} />

        {isSignedIn ? (
          <div className="flex flex-wrap gap-2">
            {interests.map((interest) => (
              <span
                key={interest}
                className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
              >
                {INTEREST_LABELS[interest]}
              </span>
            ))}
            <button
              type="button"
              onClick={() => setIsPreferencesOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-input px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-muted"
            >
              <Plus size={13} strokeWidth={2} aria-hidden="true" />
              {t("addInterestButton")}
            </button>
            <button
              type="button"
              onClick={() => setIsCityDialogOpen(true)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                city !== null
                  ? "bg-muted text-foreground hover:bg-muted/70"
                  : "border border-input text-primary hover:bg-muted",
              )}
            >
              {city === null && <Plus size={13} strokeWidth={2} aria-hidden="true" />}
              {city !== null ? CITY_LABELS[city] : t("addCityButton")}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-card p-3">
              <UserRoundPlus size={20} strokeWidth={1.75} className="shrink-0 text-primary" />
              <p className="text-sm text-foreground">{t("signInUnlockText")}</p>
            </div>
            <GuestXpNudge completedSessionCount={guestSessionCount} />
          </div>
        )}

        {isSignedIn && meQuery.data?.user && (
          <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3">
            <Checkbox
              label={tAccount("allowFollowLabel")}
              checked={meQuery.data.user.allowFollow}
              onChange={(event) =>
                allowFollowMutation.mutate({ allowFollow: event.target.checked })
              }
            />
            <p className="pl-9 text-xs text-muted-foreground">
              {tAccount("allowFollowDescription")}
            </p>
          </div>
        )}

        <Dialog open={isPreferencesOpen} onOpenChange={setIsPreferencesOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("interestsDialogTitle")}</DialogTitle>
            </DialogHeader>
            <InterestsPicker
              interests={interests}
              onToggleInterest={(interest) =>
                setInterests((current) =>
                  current.includes(interest)
                    ? current.filter((existing) => existing !== interest)
                    : [...current, interest],
                )
              }
            />
            <DialogFooter>
              <Button onClick={() => setIsPreferencesOpen(false)}>{t("doneButton")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isCityDialogOpen} onOpenChange={setIsCityDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {isPremium ? t("cityDialogTitlePremium") : t("cityDialogTitle")}
              </DialogTitle>
              {isPremium && <DialogDescription>{t("cityDialogPremiumHint")}</DialogDescription>}
            </DialogHeader>
            <CityPicker city={city} onChangeCity={setCity} />
            <DialogFooter>
              <Button
                onClick={() => {
                  setIsCityDialogOpen(false);
                  if (isPremium) setTargetCityMutation.mutate(city);
                }}
              >
                {t("doneButton")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className="sticky bottom-0 mt-2 flex flex-col gap-2.5 border-t border-border bg-background pt-3 pb-5 lg:static lg:border-t-0 lg:bg-transparent lg:pt-2 lg:pb-0">
          {showTimePill && todayUsage.remainingSeconds !== null && (
            <span
              className={cn(
                "text-center text-xs font-medium lg:hidden",
                isSignedIn ? "text-muted-foreground" : "text-warning",
              )}
            >
              {isSignedIn ? t("timeRemainingLabel") : t("guestTimeRemainingLabel")}:{" "}
              {formatRemainingTime(todayUsage.remainingSeconds)}
            </span>
          )}
          <Button size="lg" onClick={() => void handleStart(ChatMode.Video)}>
            {isSignedIn ? t("startButton") : t("startGuestButton")}
          </Button>
          <Button variant="secondary" size="lg" onClick={() => void handleStart(ChatMode.Text)}>
            {t("startTextButton")}
          </Button>
        </div>
      </div>
    </main>
  );
}

interface ChatMessageScreenProps {
  title: string;
  body: string;
  icon?: ReactNode;
  iconTone?: "warning" | "destructive";
  media?: ReactNode;
  action: ReactNode;
}

const SECONDS_PER_MINUTE = 60;
const USAGE_WARNING_THRESHOLD = 0.8;
const USAGE_CRITICAL_THRESHOLD = 0.95;

const LIVE_COUNTDOWN_TICK_MS = 1000;

function useLiveRemainingSeconds(serverRemainingSeconds: number | null): number | null {
  const [displaySeconds, setDisplaySeconds] = useState(serverRemainingSeconds);

  useEffect(() => {
    setDisplaySeconds(serverRemainingSeconds);
  }, [serverRemainingSeconds]);

  useEffect(() => {
    const interval = setInterval(() => {
      setDisplaySeconds((current) => (current === null || current <= 0 ? current : current - 1));
    }, LIVE_COUNTDOWN_TICK_MS);
    return () => clearInterval(interval);
  }, []);

  return displaySeconds;
}

function formatRemainingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function UsagePill({ usage, label }: { usage: UsageState; label: string }) {
  const liveRemainingSeconds = useLiveRemainingSeconds(usage.remainingSeconds);

  if (usage.isSubscribed) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-video-chrome-border bg-video-chrome-bg-strong px-3.5 py-2 text-xs font-medium text-video-chrome-text">
        <CheckCircle2 size={13} strokeWidth={2.2} aria-hidden="true" />
        Unlimited
      </span>
    );
  }

  if (liveRemainingSeconds === null) return null;

  const usedFraction =
    usage.effectiveDailySeconds > 0 ? 1 - liveRemainingSeconds / usage.effectiveDailySeconds : 0;
  const isCritical = usedFraction >= USAGE_CRITICAL_THRESHOLD;
  const isWarning = usedFraction >= USAGE_WARNING_THRESHOLD;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border bg-video-chrome-bg-strong px-3.5 py-2 text-xs font-medium",
        isCritical
          ? "border-destructive/75 text-destructive"
          : isWarning
            ? "border-warning/75 text-warning"
            : "border-video-chrome-border text-video-chrome-text",
      )}
    >
      {isCritical ? (
        <AlertCircle size={13} strokeWidth={2.2} aria-hidden="true" />
      ) : isWarning ? (
        <Clock size={13} strokeWidth={2.2} aria-hidden="true" />
      ) : (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
      )}
      {label}: {formatRemainingTime(liveRemainingSeconds)}
    </span>
  );
}

function ChatMessageScreen({
  title,
  body,
  icon,
  iconTone = "warning",
  media,
  action,
}: ChatMessageScreenProps) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-5 px-5 text-center"
    >
      <LiveRegion message={title} />
      {icon !== undefined && (
        <span
          className={cn(
            "flex size-14 items-center justify-center rounded-full",
            iconTone === "destructive"
              ? "bg-destructive-surface text-destructive"
              : "bg-warning-surface text-warning",
          )}
        >
          {icon}
        </span>
      )}
      <h1 className="font-display text-balance text-3xl font-normal tracking-tight text-foreground">
        {title}
      </h1>
      {body !== "" && <p className="text-base text-muted-foreground">{body}</p>}
      {media !== undefined && <div className="mt-1 flex justify-center">{media}</div>}
      <div className="mt-2 flex flex-col items-center gap-3">{action}</div>
    </main>
  );
}
