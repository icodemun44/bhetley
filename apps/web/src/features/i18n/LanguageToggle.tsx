"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Globe } from "lucide-react";
import { IconButton, cn } from "@bhetly/design-system";
import { Locale, LOCALE_COOKIE_NAME } from "@/i18n/config";

const COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export interface LanguageToggleProps {
  variant?: "icon" | "menu-item";
  onSelect?: () => void;
}

export function LanguageToggle({ variant = "icon", onSelect }: LanguageToggleProps) {
  const router = useRouter();
  const locale = useLocale();
  const nextLocale = locale === Locale.English ? Locale.Nepali : Locale.English;
  const label = nextLocale === Locale.Nepali ? "नेपालीमा हेर्नुहोस्" : "View in English";

  function handleClick(): void {
    document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
    onSelect?.();
    router.refresh();
  }

  if (variant === "menu-item") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted",
        )}
      >
        <Globe size={16} aria-hidden="true" />
        {label}
      </button>
    );
  }

  return <IconButton icon={<Globe size={18} />} label={label} onClick={handleClick} />;
}
