"use client";

import React from "react";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { INTL_LOCALE } from "@/shared/i18n/config";

export const TranscendenceCountdown: React.FC = () => {
  const { user } = useAuth();
  const { t, locale } = useI18n();

  const createdAt = user?.createdAt
    ? new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "medium" }).format(new Date(user.createdAt))
    : t("Não disponível");

  return (
    <div className="bg-surface border-l-4 border-l-turquoise rounded-sm p-5 sm:p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-5">
      <div className="flex items-center gap-4">
        <div className="bg-purple/10 p-3 rounded-full text-purple">
          <Icon name="Timer" size="lg" />
        </div>
        <div>
          <h2 className="font-heading font-black text-lg text-ink uppercase flex items-center gap-1">
            {t("Estado da conta")}
          </h2>
          <p className="text-xs text-gray mt-1">{t("Informação da tua conta no CheckCadete.")}</p>
        </div>
      </div>

      <div className="w-full max-w-md rounded-sm border border-lavender/30 bg-lavender/5 px-4 py-3 text-sm text-gray">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-purple/70">{t("Conta criada")}</span>
        <p className="mt-2 font-bold text-ink">{createdAt}</p>
      </div>
    </div>
  );
};
