import type { ReactNode } from "react";
import { cn } from "@nepchat/design-system";

export const HeaderBarVariant = {
  Flush: "flush",
  Floating: "floating",
} as const;
export type HeaderBarVariant = (typeof HeaderBarVariant)[keyof typeof HeaderBarVariant];

export interface HeaderBarProps {
  brand: ReactNode;
  nav?: ReactNode;
  actions?: ReactNode;
  variant?: HeaderBarVariant;
}

export function HeaderBar({
  brand,
  nav,
  actions,
  variant = HeaderBarVariant.Flush,
}: HeaderBarProps) {
  const isFloating = variant === HeaderBarVariant.Floating;

  return (
    <div className={cn(isFloating && "px-4 pt-4 sm:px-6 sm:pt-6")}>
      <header
        className={cn(
          "flex items-center justify-between gap-4 px-4 py-3 sm:px-6",
          isFloating
            ? "mx-auto max-w-6xl rounded-full border border-border bg-card shadow-md"
            : "border-b border-border bg-card",
        )}
      >
        <div className="text-lg font-semibold text-foreground">{brand}</div>
        {nav !== undefined && (
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            {nav}
          </nav>
        )}
        {actions !== undefined && <div className="flex items-center gap-3">{actions}</div>}
      </header>
    </div>
  );
}
