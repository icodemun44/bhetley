import {
  Coins,
  Flag,
  Mic,
  MicOff,
  PhoneOff,
  SkipForward,
  UserCheck,
  UserPlus,
  Video,
  VideoOff,
} from "lucide-react";
import { cn } from "./lib/cn.js";

const CHROME_TILE_CLASS =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border border-video-chrome-border bg-video-chrome-bg text-video-chrome-text transition-colors hover:bg-video-chrome-bg-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-video-chrome-accent focus-visible:ring-offset-2 focus-visible:ring-offset-transparent disabled:pointer-events-none disabled:opacity-50";

export interface CallControlsProps {
  isMicOn: boolean;
  isCameraOn: boolean;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onNext: () => void;
  onReport: () => void;
  onLeave: () => void;
  onGift?: (() => void) | undefined;
  onFollow?: (() => void) | undefined;
  isConnected?: boolean;
  micLabel?: string;
  cameraLabel?: string;
  giftLabel?: string;
  followLabel?: string;
  nextLabel?: string;
  reportLabel?: string;
  leaveLabel?: string;
  className?: string;
}

export function CallControls({
  isMicOn,
  isCameraOn,
  onToggleMic,
  onToggleCamera,
  onNext,
  onReport,
  onLeave,
  onGift,
  onFollow,
  isConnected = false,
  micLabel = "Microphone",
  cameraLabel = "Camera",
  giftLabel = "Gift",
  followLabel = "Add friend",
  nextLabel = "Next",
  reportLabel = "Report",
  leaveLabel = "Leave",
  className,
}: CallControlsProps) {
  return (
    <div
      role="group"
      aria-label="Call controls"
      className={cn("flex w-full max-w-md flex-col gap-3", className)}
    >
      <div className="flex gap-2">
        <button
          type="button"
          aria-label={micLabel}
          aria-pressed={!isMicOn}
          onClick={onToggleMic}
          className={CHROME_TILE_CLASS}
        >
          {isMicOn ? <Mic size={22} strokeWidth={1.75} /> : <MicOff size={22} strokeWidth={1.75} />}
          <span className="text-[10px] font-medium">{micLabel}</span>
        </button>
        <button
          type="button"
          aria-label={cameraLabel}
          aria-pressed={!isCameraOn}
          onClick={onToggleCamera}
          className={CHROME_TILE_CLASS}
        >
          {isCameraOn ? (
            <Video size={22} strokeWidth={1.75} />
          ) : (
            <VideoOff size={22} strokeWidth={1.75} />
          )}
          <span className="text-[10px] font-medium">{cameraLabel}</span>
        </button>
        {onGift !== undefined && (
          <button
            type="button"
            aria-label={giftLabel}
            onClick={onGift}
            className={CHROME_TILE_CLASS}
          >
            <Coins size={22} strokeWidth={1.75} />
            <span className="text-[10px] font-medium">{giftLabel}</span>
          </button>
        )}
        {onFollow !== undefined && (
          <button
            type="button"
            aria-label={followLabel}
            aria-pressed={isConnected}
            disabled={isConnected}
            onClick={onFollow}
            className={CHROME_TILE_CLASS}
          >
            {isConnected ? (
              <UserCheck size={22} strokeWidth={1.75} />
            ) : (
              <UserPlus size={22} strokeWidth={1.75} />
            )}
            <span className="text-[10px] font-medium">{followLabel}</span>
          </button>
        )}
        <button
          type="button"
          aria-label={reportLabel}
          onClick={onReport}
          className={CHROME_TILE_CLASS}
        >
          <Flag size={22} strokeWidth={1.75} className="text-destructive" />
          <span className="text-[10px] font-medium">{reportLabel}</span>
        </button>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onNext}
          className="flex min-h-15 flex-[2.2] items-center justify-center rounded-2xl bg-video-chrome-accent text-base font-semibold text-video-chrome-accent-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-video-chrome-accent focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
        >
          <SkipForward size={18} strokeWidth={2} className="mr-2" aria-hidden="true" />
          {nextLabel}
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="flex min-h-15 flex-1 items-center justify-center rounded-2xl border border-video-chrome-border bg-video-chrome-bg-strong text-sm font-semibold text-video-chrome-text transition-colors hover:bg-video-chrome-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-video-chrome-accent focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
        >
          <PhoneOff size={16} strokeWidth={2} className="mr-1.5" aria-hidden="true" />
          {leaveLabel}
        </button>
      </div>
    </div>
  );
}
