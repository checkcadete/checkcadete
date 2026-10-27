"use client";

import { useI18n } from "@/shared/i18n/I18nProvider";

/** Botão de idioma (PT/EN), usado no cabeçalho e no login. */
export function PreferenceToggles() {
  const { locale, setLocale, t } = useI18n();

  return (
    <>
      <button
        onClick={() => setLocale(locale === "pt" ? "en" : "pt")}
        aria-label={t("Mudar idioma")}
        title={t("Mudar idioma")}
        className="font-mono text-xs font-black text-ink px-2 py-1 bg-lavender/10 hover:bg-[#14E8C4]/10 border border-lavender/30 transition-colors uppercase"
      >
        {locale.toUpperCase()}
      </button>
    </>
  );
}
