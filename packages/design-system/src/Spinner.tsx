import { Loader2 } from "lucide-react";
import { cn } from "./lib/cn.js";

export interface SpinnerProps {
  size?: number;
  label?: string;
  className?: string;
}

export function Spinner({ size = 20, label, className }: SpinnerProps) {
  return (
    <span
      className={cn("inline-flex items-center gap-2 text-muted-foreground", className)}
      role={label !== undefined ? "status" : undefined}
    >
      <Loader2 size={size} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
      {label !== undefined && <span className="text-sm font-medium">{label}</span>}
    </span>
  );
}
