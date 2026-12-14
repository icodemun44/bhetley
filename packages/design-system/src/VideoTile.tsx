"use client";

import { forwardRef, useEffect, useRef, type ReactNode } from "react";
import { VideoOff } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { Avatar, AvatarFallback } from "./Avatar.js";
import { cn } from "./lib/cn.js";

const videoTileVariants = cva("relative overflow-hidden bg-neutral-900", {
  variants: {
    variant: {
      primary: "size-full rounded-2xl shadow-md",
      thumbnail: "aspect-[3/4] w-32 rounded-xl border-2 border-card shadow-sm sm:w-40",
    },
  },
  defaultVariants: {
    variant: "primary",
  },
});

export interface VideoTileProps extends VariantProps<typeof videoTileVariants> {
  stream: MediaStream | null;
  muted?: boolean;
  mirrored?: boolean;
  fit?: "cover" | "contain";
  label?: string;
  cameraOff?: boolean;
  className?: string;
}

export function VideoTile({
  stream,
  muted = false,
  mirrored = false,
  fit = "cover",
  label,
  cameraOff = false,
  variant,
  className,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    element.srcObject = stream;
  }, [stream]);

  return (
    <div className={cn(videoTileVariants({ variant }), className)}>
      {cameraOff || !stream ? (
        <Avatar className="size-full rounded-none">
          <AvatarFallback className="rounded-none bg-neutral-800 text-neutral-500">
            <VideoOff aria-hidden="true" size={variant === "thumbnail" ? 18 : 32} />
          </AvatarFallback>
        </Avatar>
      ) : (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className={cn("size-full", fit === "contain" ? "object-contain" : "object-cover")}
          style={mirrored ? { transform: "scaleX(-1)" } : undefined}
        />
      )}
      {label !== undefined && (
        <span className="absolute bottom-2 left-2 rounded-md bg-video-chrome-bg px-2 py-0.5 text-xs font-medium text-video-chrome-text">
          {label}
        </span>
      )}
    </div>
  );
}

export const VideoStage = forwardRef<HTMLDivElement, { children: ReactNode; className?: string }>(
  function VideoStage({ children, className }, ref) {
    return (
      <div
        ref={ref}
        className={cn(
          "relative flex size-full items-center justify-center bg-neutral-950 p-3 sm:p-6",
          className,
        )}
      >
        {children}
      </div>
    );
  },
);
