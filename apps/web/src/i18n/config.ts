export const Locale = {
  English: "en",
  Nepali: "ne",
} as const;
export type Locale = (typeof Locale)[keyof typeof Locale];

export const SUPPORTED_LOCALES: readonly Locale[] = [Locale.English, Locale.Nepali];

export const DEFAULT_LOCALE: Locale = Locale.English;

export const LOCALE_COOKIE_NAME = "NEXT_LOCALE";

export function isSupportedLocale(value: string): value is Locale {
  return SUPPORTED_LOCALES.some((locale) => locale === value);
}
