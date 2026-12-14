export const Theme = {
  Light: "light",
  Dark: "dark",
} as const;
export type Theme = (typeof Theme)[keyof typeof Theme];

export const THEME_COOKIE_NAME = "theme";

export function isValidTheme(value: string): value is Theme {
  return value === Theme.Light || value === Theme.Dark;
}
