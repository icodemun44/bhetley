"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChatMode, type ReportReason, SessionEndReason } from "@nepchat/types";
import {
  LocalMediaStatus,
  MatchmakingStatus,
  useLocalMedia,
  useMatchmaking,
  useSocket,
  useTextChat,
  useUsage,
  useWebRtc,
} from "@nepchat/hooks";
import { Flag, FlipHorizontal2, PhoneOff, SkipForward } from "lucide-react";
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
import { ReportDialog } from "./ReportDialog";

type PendingIntent = "skip" | "leave" | null;

export function ChatExperience() {
  const t = useTranslations("chat");
  const [identityReady, setIdentityReady] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [startRequestId, setStartRequestId] = useState(0);
  const wantsToSearchRef = useRef(false);
  const pendingIntentRef = useRef<PendingIntent>(null);
  const desiredModeRef = useRef<ChatMode>(ChatMode.Video);

  const localMedia = useLocalMedia();
  const { socket, iceServers } = useSocket(identityReady ? API_BASE_URL : "");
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

  useEffect(() => {
    let cancelled = false;
    void apiClient.auth.me().then(() => {
      if (!cancelled) setIdentityReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
    matchmaking.join(desiredModeRef.current);
  }, [socket, localMedia.status, matchmaking.status, matchmaking.join, startRequestId]);

  useEffect(() => {
    if (matchmaking.status !== MatchmakingStatus.Ended) return;
    const intent = pendingIntentRef.current;
    pendingIntentRef.current = null;
    if (intent === "skip") {
      matchmaking.join(desiredModeRef.current);
    } else if (intent === "leave") {
      matchmaking.leaveQueue();
      localMedia.stop();
    }
  }, [matchmaking.status, matchmaking.join, matchmaking.leaveQueue, localMedia.stop]);

  const handleStart = useCallback(
    async (mode: ChatMode) => {
      desiredModeRef.current = mode;
      wantsToSearchRef.current = true;
      setStartRequestId((current) => current + 1);
      await apiClient.auth.me();
      setIdentityReady(true);
      if (mode === ChatMode.Video) await localMedia.request();
    },
    [localMedia.request],
  );

  const handleSkip = useCallback(() => {
    pendingIntentRef.current = "skip";
    matchmaking.skip();
  }, [matchmaking.skip]);

  const handleLeave = useCallback(() => {
    pendingIntentRef.current = "leave";
    matchmaking.skip();
  }, [matchmaking.skip]);

  const handleFindAgain = useCallback(() => {
    matchmaking.join(desiredModeRef.current);
  }, [matchmaking.join]);

  const handleReportSubmit = useCallback(
    (reason: ReportReason) => {
      matchmaking.report(reason);
      setIsReportOpen(false);
    },
    [matchmaking.report],
  );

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

  if (matchmaking.status === MatchmakingStatus.Searching) {
    return (
      <ChatMessageScreen
        title={t("searchingTitle")}
        body={t("searchingSubtitle")}
        action={
          <>
            <Spinner size={28} />
            <Button variant="ghost" onClick={() => matchmaking.leaveQueue()}>
              {t("cancelSearch")}
            </Button>
          </>
        }
      />
    );
  }

  if (matchmaking.status === MatchmakingStatus.Ended) {
    return (
      <ChatMessageScreen
        title={t("endedTitle")}
        body={t(`endReasons.${matchmaking.endReason ?? SessionEndReason.PeerDisconnected}`)}
        action={
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={handleFindAgain}>{t("findAnother")}</Button>
            <Link href="/" className={buttonVariants({ variant: "secondary" })}>
              {t("backHome")}
            </Link>
          </div>
        }
      />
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
            {!usage.isSubscribed && usage.remainingSeconds !== null && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-video-chrome-bg px-3 py-1 text-sm font-medium text-video-chrome-text">
                {t("timeRemainingLabel")}: {formatRemainingTime(usage.remainingSeconds)}
              </div>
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
      </>
    );
  }

  return (
    <ChatMessageScreen
      title={t("introTitle")}
      body={t("introSubtitle")}
      action={
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button onClick={() => void handleStart(ChatMode.Video)}>{t("startButton")}</Button>
          <Button variant="secondary" onClick={() => void handleStart(ChatMode.Text)}>
            {t("startTextButton")}
          </Button>
        </div>
      }
    />
  );
}

interface ChatMessageScreenProps {
  title: string;
  body: string;
  action: ReactNode;
}

const SECONDS_PER_MINUTE = 60;

function formatRemainingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function ChatMessageScreen({ title, body, action }: ChatMessageScreenProps) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <LiveRegion message={title} />
      <h1 className="text-balance text-2xl font-bold text-foreground">{title}</h1>
      {body !== "" && <p className="text-muted-foreground">{body}</p>}
      <div className="mt-2 flex flex-col items-center gap-3">{action}</div>
    </main>
  );
}
