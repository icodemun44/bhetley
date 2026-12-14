"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Moon, Sun } from "lucide-react";
import { IconButton } from "@nepchat/design-system";
import { Theme, THEME_COOKIE_NAME, isValidTheme } from "./config";

const COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

function readCookieTheme(): Theme | undefined {
  const match = document.cookie.match(/(?:^|; )theme=([^;]*)/);
  const value = match?.[1];
  return value !== undefined && isValidTheme(value) ? value : undefined;
}

function readSystemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? Theme.Dark : Theme.Light;
}

export function ThemeToggle() {
  const t = useTranslations("common");
  const router = useRouter();
  const [effectiveTheme, setEffectiveTheme] = useState<Theme>(Theme.Light);

  useEffect(() => {
    setEffectiveTheme(readCookieTheme() ?? readSystemTheme());
  }, []);

  function handleClick(): void {
    const nextTheme = effectiveTheme === Theme.Dark ? Theme.Light : Theme.Dark;
    document.cookie = `${THEME_COOKIE_NAME}=${nextTheme}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
    setEffectiveTheme(nextTheme);
    router.refresh();
  }

  const isDark = effectiveTheme === Theme.Dark;

  return (
    <IconButton
      icon={isDark ? <Sun size={18} /> : <Moon size={18} />}
      label={isDark ? t("switchToLightMode") : t("switchToDarkMode")}
      onClick={handleClick}
    />
  );
}
