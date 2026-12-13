"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Globe } from "lucide-react";
import { IconButton } from "@nepchat/design-system";
import { Locale, LOCALE_COOKIE_NAME } from "@/i18n/config";

const COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

export function LanguageToggle() {
  const router = useRouter();
  const locale = useLocale();
  const nextLocale = locale === Locale.English ? Locale.Nepali : Locale.English;

  function handleClick(): void {
    document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
    router.refresh();
  }

  return (
    <IconButton
      icon={<Globe size={18} />}
      label={nextLocale === Locale.Nepali ? "नेपालीमा हेर्नुहोस्" : "View in English"}
      onClick={handleClick}
    />
  );
}
