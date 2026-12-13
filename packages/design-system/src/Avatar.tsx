"use client";

import type { ComponentProps } from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "./lib/cn.js";

export function Avatar({ className, ...rest }: ComponentProps<typeof AvatarPrimitive.Root>) {
  return (
    <AvatarPrimitive.Root
      className={cn(
        "relative flex size-full shrink-0 overflow-hidden rounded-[inherit]",
        className,
      )}
      {...rest}
    />
  );
}

export function AvatarImage({ className, ...rest }: ComponentProps<typeof AvatarPrimitive.Image>) {
  return <AvatarPrimitive.Image className={cn("size-full object-cover", className)} {...rest} />;
}

export function AvatarFallback({
  className,
  ...rest
}: ComponentProps<typeof AvatarPrimitive.Fallback>) {
  return (
    <AvatarPrimitive.Fallback
      className={cn(
        "flex size-full items-center justify-center bg-muted text-muted-foreground",
        className,
      )}
      {...rest}
    />
  );
}
