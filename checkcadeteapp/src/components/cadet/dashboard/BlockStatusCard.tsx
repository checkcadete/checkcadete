"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { getMyBlockStatus } from "@/shared/api/generated/utilizadores/utilizadores";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { INTL_LOCALE, type Locale } from "@/shared/i18n/config";

const formatDateTime = (value: string, locale: Locale) =>
  new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );

// "faltam 3 dias", "faltam 5 horas"...
const formatRemaining = (value: string, t: (text: string, vars?: Record<string, number>) => string) => {
  const diffMs = new Date(value).getTime() - Date.now();
  if (diffMs <= 0) return null;

  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours < 24) return hours === 1 ? t("falta 1 hora") : t("faltam {n} horas", { n: hours });

  const days = Math.ceil(hours / 24);
  return days === 1 ? t("falta 1 dia") : t("faltam {n} dias", { n: days });
};

/**
 * Estado do bloqueio manual (feito pelo staff). O bloqueio por pace é mostrado no PaceStatusCard.
 */
export const BlockStatusCard: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const { t, locale } = useI18n();
  const isStudent = user?.role === "STUDENT";

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["myBlockStatus"],
    queryFn: ({ signal }) => getMyBlockStatus(undefined, signal),
    enabled: isAuthenticated && isStudent,
  });

  if (!isStudent) return null;

  if (isLoading) {
    return <div className="h-20 rounded-sm bg-surface border border-lavender/30 animate-pulse" />;
  }

  if (isError || !data) {
    return (
      <div className="bg-surface border-l-4 border-l-lavender rounded-sm p-5 shadow-sm flex items-center justify-between gap-4">
        <p className="text-sm text-gray">{t("Não foi possível verificar o estado da tua conta.")}</p>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="shrink-0 inline-flex items-center gap-2 text-xs font-bold uppercase text-purple disabled:opacity-50"
        >
          <Icon name="RefreshCw" size="sm" className={isFetching ? "animate-spin" : ""} />
          {t("Tentar de novo")}
        </button>
      </div>
    );
  }

  const status = data.data;

  if (!status.isBlocked) {
    return (
      <section
        aria-labelledby="block-status-title"
        className="bg-surface border-l-4 border-l-turquoise rounded-sm px-5 py-4 shadow-sm flex items-center gap-4"
      >
        <div className="p-2.5 rounded-full shrink-0 bg-turquoise/15 text-turquoise">
          <Icon name="ShieldCheck" size="md" />
        </div>
        <div>
          <h2
            id="block-status-title"
            className="font-heading font-black text-sm text-ink uppercase"
          >
            {t("Conta sem bloqueios")}
          </h2>
          <p className="text-xs text-gray mt-0.5">
            {t("Não tens nenhum bloqueio activo aplicado pelo staff.")}
          </p>
        </div>
      </section>
    );
  }

  const remaining = status.blockedUntil ? formatRemaining(status.blockedUntil, t) : null;

  return (
    <section
      role="alert"
      aria-labelledby="block-status-title"
      className="bg-surface border-l-4 border-l-rose-500 rounded-sm p-5 sm:p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-full shrink-0 bg-rose-50 text-rose-600">
            <Icon name="Lock" size="lg" />
          </div>
          <div>
            <h2
              id="block-status-title"
              className="font-heading font-black text-lg text-ink uppercase"
            >
              {t("Conta bloqueada")}
            </h2>
            <p className="text-sm text-gray-dark mt-1 leading-relaxed max-w-2xl">
              {status.isPermanent
                ? t("A tua conta foi bloqueada pelo staff por tempo indeterminado. Enquanto o bloqueio estiver activo não tens acesso aos benefícios (refeições e restantes regalias).")
                : t("A tua conta foi bloqueada temporariamente pelo staff. Enquanto o bloqueio estiver activo não tens acesso aos benefícios (refeições e restantes regalias).")}
            </p>
          </div>
        </div>

        <span className="self-start shrink-0 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-sm border bg-rose-50 text-rose-700 border-rose-200">
          {status.isPermanent ? t("Permanente") : t("Temporário")}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-sm border border-lavender/30 bg-lavender/5 px-3 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-purple/70">
            <Icon name="MessageSquareWarning" size={12} />
            {t("Motivo")}
          </div>
          <p className="mt-1 text-sm font-bold text-ink break-words">
            {status.reason || t("Não indicado.")}
          </p>
        </div>

        <div className="rounded-sm border border-lavender/30 bg-lavender/5 px-3 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-purple/70">
            <Icon name="CalendarClock" size={12} />
            {t("Termina em")}
          </div>
          <p className="mt-1 text-sm font-bold text-ink">
            {status.blockedUntil ? formatDateTime(status.blockedUntil, locale) : t("Sem data de fim")}
            {remaining && (
              <span className="ml-2 font-mono text-[10px] font-normal text-gray">({remaining})</span>
            )}
          </p>
        </div>
      </div>

      <p className="text-xs text-gray">
        {t("Se achas que se trata de um engano, fala com a equipa de staff do campus.")}
      </p>
    </section>
  );
};
