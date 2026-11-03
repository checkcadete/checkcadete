"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { getMyPaceStatus } from "@/shared/api/generated/pace/pace";
import type {
  GetMyPaceStatus200Data,
  GetMyPaceStatus200DataSituation,
} from "@/shared/api/generated/models";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { INTL_LOCALE, type Locale } from "@/shared/i18n/config";

type T = ReturnType<typeof useI18n>["t"];

type Situation = GetMyPaceStatus200DataSituation;

const SITUATION_STYLES: Record<
  Situation,
  { label: string; icon: string; border: string; badge: string; iconBox: string; bar: string }
> = {
  SUSPENDED: {
    label: "Benefícios suspensos",
    icon: "ShieldX",
    border: "border-l-rose-500",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    iconBox: "bg-rose-50 text-rose-600",
    bar: "bg-rose-500",
  },
  AT_RISK: {
    label: "Em risco",
    icon: "TriangleAlert",
    border: "border-l-amber-500",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    iconBox: "bg-amber-50 text-amber-600",
    bar: "bg-amber-500",
  },
  COMPLIANT: {
    label: "Cumpre o pace",
    icon: "CircleCheck",
    border: "border-l-turquoise",
    badge: "bg-turquoise/10 text-purple border-turquoise/40",
    iconBox: "bg-turquoise/15 text-turquoise",
    bar: "bg-turquoise",
  },
  NOT_EVALUATED: {
    label: "Não avaliado",
    icon: "CircleHelp",
    border: "border-l-lavender",
    badge: "bg-lavender/20 text-purple border-lavender/40",
    iconBox: "bg-purple/10 text-purple",
    bar: "bg-lavender",
  },
};

// Motivos devolvidos em notEvaluatedReason (PaceSkipReason na API)
const NOT_EVALUATED_REASONS: Record<string, string> = {
  NO_RULE: "Ainda não há nenhuma regra de pace activa para a tua turma.",
  OTHER_CAMPUS: "És de outro campus.",
  EXEMPT: "Estás isento do pace pelo staff.",
  BLACKHOLED: "A tua conta está em blackhole.",
  CLOSED: "A tua conta está fechada na Intra.",
  FROZEN: "Estás em freeze.",
  PACE_NOT_ACTIVATED: "O sistema de pace ainda não foi activado para ti.",
  NO_PACE_DATA: "Ainda não há dados de pace para ti.",
};

const formatDate = (value: string | null | undefined, locale: Locale) =>
  value
    ? new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "medium" }).format(new Date(value))
    : null;

const formatDateTime = (value: string | null | undefined, locale: Locale) =>
  value
    ? new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "short", timeStyle: "short" }).format(
        new Date(value),
      )
    : null;

const isFuture = (value?: string | null) => !!value && new Date(value).getTime() > Date.now();

function describeSituation(status: GetMyPaceStatus200Data, t: T, locale: Locale): string {
  const situation = status.situation ?? "NOT_EVALUATED";
  const pace = status.pace;
  const maxPace = status.rule?.maxPace;

  switch (situation) {
    case "SUSPENDED":
      return (
        status.suspendedReason ||
        t("Os teus benefícios foram suspensos por incumprimento do pace.")
      );
    case "AT_RISK": {
      const paceText =
        pace != null && maxPace != null
          ? t("O teu pace ({pace}) está acima do máximo permitido ({maxPace}).", { pace, maxPace })
          : t("O teu pace está acima do máximo permitido.");
      const deadline = isFuture(status.rule?.enforceFrom)
        ? t("Recupera até {date} para manteres os benefícios.", { date: formatDate(status.rule?.enforceFrom, locale) })
        : t("Recupera o quanto antes para manteres os benefícios.");
      return `${paceText} ${deadline}`;
    }
    case "COMPLIANT":
      return t("Estás dentro do pace da tua turma. Os teus benefícios estão garantidos.");
    default:
      if (!status.tracked) return t(NOT_EVALUATED_REASONS.NO_PACE_DATA);
      return t(
        (status.notEvaluatedReason && NOT_EVALUATED_REASONS[status.notEvaluatedReason]) ||
          "A tua situação de pace ainda não foi avaliada.",
      );
  }
}

function Stat({ label, value, icon }: { label: string; value: React.ReactNode; icon: string }) {
  return (
    <div className="rounded-sm border border-lavender/30 bg-lavender/5 px-3 py-2.5">
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-purple/70">
        <Icon name={icon} size={12} />
        {label}
      </div>
      <div className="mt-1 font-bold text-ink text-sm">{value}</div>
    </div>
  );
}

export const PaceStatusCard: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const { t, locale } = useI18n();
  const isStudent = user?.role === "STUDENT";

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["myPaceStatus"],
    queryFn: ({ signal }) => getMyPaceStatus(undefined, signal),
    enabled: isAuthenticated && isStudent,
  });

  // O pace só se aplica a estudantes
  if (!isStudent) return null;

  if (isLoading) {
    return <div className="h-40 rounded-sm bg-surface border border-lavender/30 animate-pulse" />;
  }

  if (isError || !data?.data) {
    return (
      <div className="bg-surface border-l-4 border-l-lavender rounded-sm p-5 shadow-sm flex items-center justify-between gap-4">
        <p className="text-sm text-gray">{t("Não foi possível carregar a tua situação de pace.")}</p>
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
  const situation: Situation = status.situation ?? "NOT_EVALUATED";
  const style = SITUATION_STYLES[situation];
  const maxPace = status.rule?.maxPace;
  const hasPace = status.pace != null;
  const pacePercent =
    hasPace && maxPace ? Math.min(100, Math.round((status.pace! / maxPace) * 100)) : null;

  return (
    <section
      aria-labelledby="pace-status-title"
      className={`bg-surface border-l-4 ${style.border} rounded-sm p-5 sm:p-6 shadow-sm space-y-5`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-full shrink-0 ${style.iconBox}`}>
            <Icon name={style.icon} size="lg" />
          </div>
          <div>
            <h2
              id="pace-status-title"
              className="font-heading font-black text-lg text-ink uppercase"
            >
              {t("Situação de pace")}
            </h2>
            <p className="text-sm text-gray-dark mt-1 leading-relaxed max-w-2xl">
              {describeSituation(status, t, locale)}
            </p>
          </div>
        </div>

        <span
          className={`self-start shrink-0 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-sm border ${style.badge}`}
        >
          {t(style.label)}
        </span>
      </div>

      {/* Benefícios: suspensão por pace ou freeze */}
      <div
        className={`flex items-center gap-2 rounded-sm px-3 py-2 text-xs font-bold ${
          status.benefitsAvailable === false
            ? "bg-rose-50 text-rose-700 border border-rose-200"
            : "bg-turquoise/10 text-purple border border-turquoise/30"
        }`}
      >
        <Icon
          name={
            status.benefitRestrictionReason === "FREEZE"
              ? "Snowflake"
              : status.benefitsAvailable === false
                ? "Ban"
                : "CircleCheck"
          }
          size="sm"
        />
        {status.benefitRestrictionReason === "FREEZE"
          ? t("Benefícios indisponíveis enquanto estiveres em freeze.")
          : status.benefitRestrictionReason === "PACE_SUSPENSION"
            ? status.suspendedAt
              ? t("Benefícios suspensos por pace desde {date}.", { date: formatDate(status.suspendedAt, locale) })
              : t("Benefícios suspensos por pace.")
            : status.benefitsAvailable === false
              ? t("Benefícios indisponíveis.")
              : t("Benefícios disponíveis (refeições e restantes regalias).")}
      </div>

      {status.tracked && (
        <>
          {pacePercent != null && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap justify-between gap-x-2 font-mono text-[10px] text-gray">
                <span>{t("Pace actual: {pace}", { pace: status.pace })}</span>
                <span>{t("Máximo: {max}", { max: maxPace })}</span>
              </div>
              <div className="h-2 rounded-full bg-lavender/20 overflow-hidden">
                <div
                  className={`h-full ${style.bar} transition-all`}
                  style={{ width: `${pacePercent}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat
              icon="Gauge"
              label="Pace"
              value={hasPace ? `${status.pace}${maxPace != null ? ` / ${maxPace}` : ""}` : "--"}
            />
            <Stat icon="Flag" label="Milestone" value={status.milestone ?? "--"} />
            <Stat
              icon="CalendarClock"
              label={t("Prazo do milestone")}
              value={formatDate(status.milestoneDeadline, locale) ?? "--"}
            />
            <Stat
              icon="CalendarClock"
              label={t("Regra em vigor")}
              value={formatDate(status.rule?.enforceFrom, locale) ?? "--"}
            />
          </div>
        </>
      )}

      {(status.rule?.name || status.dataUpdatedAt) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-lavender/20 pt-3 font-mono text-[10px] text-gray">
          {status.rule?.name && <span>{t("Regra: {name}", { name: status.rule.name })}</span>}
          {status.dataUpdatedAt && (
            <span>{t("Dados actualizados em {date}", { date: formatDateTime(status.dataUpdatedAt, locale) })}</span>
          )}
        </div>
      )}
    </section>
  );
};
