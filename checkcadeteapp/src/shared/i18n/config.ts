export type Locale = "pt" | "en";

export const LOCALES: Locale[] = ["pt", "en"];
export const DEFAULT_LOCALE: Locale = "pt";
export const LOCALE_COOKIE = "checkcadete-lang";

/** Locale usado pelo Intl para datas e números. */
export const INTL_LOCALE: Record<Locale, string> = { pt: "pt-PT", en: "en-GB" };

export function parseLocale(value: string | undefined): Locale {
  return value === "en" ? "en" : DEFAULT_LOCALE;
}
