"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { en } from "./en";
import { LOCALE_COOKIE, type Locale } from "./config";

type Vars = Record<string, string | number | null | undefined>;

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Traduz um texto escrito em português. Sem tradução, devolve o original. */
  t: (text: string, vars?: Vars) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    vars[key] === undefined || vars[key] === null ? match : String(vars[key]),
  );
}

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    // Cookie para o servidor já renderizar no idioma escolhido no próximo pedido
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
  }, []);

  const t = useCallback(
    (text: string, vars?: Vars) => interpolate(locale === "en" ? (en[text] ?? text) : text, vars),
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n deve ser usado dentro de <I18nProvider>.");
  return context;
}
