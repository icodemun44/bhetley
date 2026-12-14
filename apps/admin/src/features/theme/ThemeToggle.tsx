import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { IconButton } from "@nepchat/design-system";
import { Theme, THEME_STORAGE_KEY, isValidTheme } from "./config";

function readInitialTheme(): Theme {
  const attr = document.documentElement.dataset.theme;
  if (attr !== undefined && isValidTheme(attr)) return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? Theme.Dark : Theme.Light;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(readInitialTheme);
  const isDark = theme === Theme.Dark;

  function handleClick(): void {
    const nextTheme = isDark ? Theme.Light : Theme.Dark;
    document.documentElement.dataset.theme = nextTheme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      /* empty */
    }
    setTheme(nextTheme);
  }

  return (
    <IconButton
      icon={isDark ? <Sun size={18} /> : <Moon size={18} />}
      label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={handleClick}
    />
  );
}
