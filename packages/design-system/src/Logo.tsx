import { cn } from "./lib/cn.js";

export interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
}

export function Logo({
  size = 28,
  showWordmark = true,
  className,
  markClassName,
  wordmarkClassName,
}: LogoProps) {
  const circle = Math.round(size * 0.64);
  const offset = Math.round(size * 0.36);

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className={cn("relative shrink-0", markClassName)}
        style={{ width: size, height: size }}
      >
        <span
          className="absolute rounded-full bg-primary"
          style={{ left: 0, top: (size - circle) / 2, width: circle, height: circle }}
        />
        <span
          className="absolute rounded-full border-2 border-foreground bg-background/55"
          style={{ left: offset, top: (size - circle) / 2, width: circle, height: circle }}
        />
      </span>
      {showWordmark && (
        <span
          className={cn(
            "font-display text-2xl leading-none font-normal tracking-[-0.03em] text-foreground",
            wordmarkClassName,
          )}
        >
          Bhetly
        </span>
      )}
    </span>
  );
}
