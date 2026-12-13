import { Flag, Mic, MicOff, PhoneOff, SkipForward, Video, VideoOff } from "lucide-react";
import { IconButton } from "./IconButton.js";
import { cn } from "./lib/cn.js";

export interface CallControlsProps {
  isMicOn: boolean;
  isCameraOn: boolean;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onNext: () => void;
  onReport: () => void;
  onLeave: () => void;
  micLabel?: string;
  cameraLabel?: string;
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
  micLabel = "Microphone",
  cameraLabel = "Camera",
  nextLabel = "Next",
  reportLabel = "Report",
  leaveLabel = "Leave",
  className,
}: CallControlsProps) {
  return (
    <div
      role="group"
      aria-label="Call controls"
      className={cn(
        "flex items-center justify-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm sm:gap-5 sm:px-6",
        className,
      )}
    >
      <IconButton
        icon={isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
        label={micLabel}
        caption={micLabel}
        isActive={!isMicOn}
        onClick={onToggleMic}
      />
      <IconButton
        icon={isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
        label={cameraLabel}
        caption={cameraLabel}
        isActive={!isCameraOn}
        onClick={onToggleCamera}
      />
      <IconButton
        icon={<SkipForward size={22} />}
        label={nextLabel}
        caption={nextLabel}
        variant="primary"
        size="lg"
        onClick={onNext}
      />
      <IconButton
        icon={<Flag size={20} />}
        label={reportLabel}
        caption={reportLabel}
        onClick={onReport}
      />
      <IconButton
        icon={<PhoneOff size={20} />}
        label={leaveLabel}
        caption={leaveLabel}
        variant="danger"
        onClick={onLeave}
      />
    </div>
  );
}
