"use client";

import React, { useState, useEffect } from "react";
import { Icon } from "@/components/common/Icon";
import { formatLuanda } from "@/shared/utils/playstation.utils";
import type { PsEligibilityData } from "@/shared/types/playstation.types";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface PsEligibilityTabProps {
  eligibility: PsEligibilityData | undefined;
  isLoading: boolean;
  onRefresh: () => void;
  isRefreshing: boolean;
}

const REFRESH_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutos (Art. 8.2)

function getCriterionTip(id: string, detail: string): string | null {
  switch (id) {
    case "b_orbit":
      return "Dica: Valida os projectos em falta na Intra.";
    case "c_pace":
      return "Dica: Ajusta o teu ritmo na Intra para o valor exigido.";
    case "d_evaluations":
      return "Dica: Faz mais avaliações como avaliador na Intra.";
    case "f_academic":
      if (detail.toLowerCase().includes("freeze")) {
        return "Dica: Disponível de novo quando o período de freeze terminar.";
      }
      if (detail.toLowerCase().includes("pace")) {
        return "Dica: Cumpre o ritmo (Pace) exigido para recuperares os benefícios.";
      }
      return "Dica: Fala com a equipa pedagógica sobre a tua situação académica.";
    case "g_conduct":
    case "h_active_sanction":
    case "e_disciplinary_history":
      return "Dica: Fala com a equipa de staff para esclarecer as medidas em vigor.";
    default:
      return null;
  }
}

export function PsEligibilityTab({
  eligibility,
  isLoading,
  onRefresh,
  isRefreshing,
}: PsEligibilityTabProps) {
  const { t } = useI18n();
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  // Monitora o cooldown de 5 minutos guardado no localStorage
  useEffect(() => {
    const checkCooldown = () => {
      const lastRefresh = localStorage.getItem("ps_intra_last_refresh");
      if (lastRefresh) {
        const elapsed = Date.now() - parseInt(lastRefresh, 10);
        const remaining = Math.max(0, Math.ceil((REFRESH_COOLDOWN_MS - elapsed) / 1000));
        setCooldownSeconds(remaining);
      } else {
        setCooldownSeconds(0);
      }
    };

    checkCooldown();
    const interval = setInterval(checkCooldown, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleRefreshClick = () => {
    if (cooldownSeconds > 0 || isRefreshing) return;
    localStorage.setItem("ps_intra_last_refresh", String(Date.now()));
    setCooldownSeconds(300);
    onRefresh();
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin text-purple">
          <Icon name="Loader2" size="xl" />
        </div>
      </div>
    );
  }

  if (!eligibility) {
    return (
      <div className="bg-surface border border-lavender/30 rounded-sm p-6 sm:p-8 text-center">
        <Icon name="AlertCircle" size="xl" className="text-coral mx-auto mb-3" />
        <h3 className="font-heading font-black text-ink uppercase text-lg">
          {t("Dados de elegibilidade indisponíveis")}
        </h3>
        <p className="text-gray text-xs mt-1">
          {t("Não foi possível carregar os critérios de acesso à PlayStation no momento.")}
        </p>
        <button
          onClick={handleRefreshClick}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-purple text-white text-xs font-bold uppercase rounded-sm hover:bg-purple-dark transition-colors cursor-pointer"
        >
          <Icon name="RefreshCw" size="xs" /> {t("Tentar novamente")}
        </button>
      </div>
    );
  }

  const {
    eligible,
    criteria = [],
    reasons = [],
    blockedBy,
    override,
    checkedAt,
    intraDataAt,
    intraUnavailable,
  } = eligibility;

  const cooldownMins = Math.floor(cooldownSeconds / 60);
  const cooldownSecs = cooldownSeconds % 60;

  return (
    <div className="space-y-6">
      {/* Banner Principal de Elegibilidade */}
      <div className="relative overflow-hidden rounded-sm p-4 sm:p-6 text-white shadow-xl bg-purple clip-42-corner-lg lg:clip-none">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div
          className={`absolute top-0 bottom-0 left-0 w-1.5 ${
            eligible ? "bg-turquoise" : "bg-coral"
          }`}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, var(--color-purple-dark) 40%, var(--color-purple-dark) 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 pl-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-mono text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-sm ${
                  eligible
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-coral/20 text-coral border border-coral/40"
                }`}
              >
                {t("Art. 3.º do Regulamento")}
              </span>
              {override && (
                <span className="font-mono text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-sm bg-lavender/20 text-lavender border border-lavender/40">
                  {t("Exceção Staff ({mode})", { mode: override.mode === "ALLOW" ? t("Acesso Autorizado") : t("Acesso Restrito") })}
                </span>
              )}
            </div>

            <h2 className="font-heading font-black text-2xl uppercase tracking-tight">
              {eligible ? t("Acesso à PlayStation Autorizado") : t("Critérios de Acesso Pendentes")}
            </h2>

            <p className="text-xs text-lavender/90 max-w-2xl">
              {eligible
                ? t("Cumpre todos os requisitos académicos, de ritmo de aprendizagem (Pace) e disciplinares da 42 Luanda. Podes requisitar a consola.")
                : t("Atualmente tens critérios em falta para utilizar a consola. Verifica a lista abaixo para regularizar a tua situação.")}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              onClick={handleRefreshClick}
              disabled={isRefreshing || cooldownSeconds > 0}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-lavender text-purple-deep font-black tracking-wider uppercase text-xs rounded-sm hover:bg-white disabled:opacity-50 transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
              title={cooldownSeconds > 0 ? t("A Intra só pode ser consultada uma vez a cada 5 minutos.") : undefined}
            >
              <Icon
                name="RefreshCw"
                size="xs"
                className={isRefreshing ? "animate-spin" : ""}
              />
              {isRefreshing
                ? t("A consultar...")
                : cooldownSeconds > 0
                ? t("Aguardar {time}", { time: `${cooldownMins}m ${cooldownSecs < 10 ? "0" : ""}${cooldownSecs}s` })
                : t("Sincronizar Intra")}
            </button>
          </div>
        </div>

        {/* Impedimento Principal (blockedBy) */}
        {blockedBy && (
          <div className="relative z-10 mt-4 p-3.5 bg-coral/20 border border-coral/50 rounded-sm space-y-1">
            <span className="text-[11px] font-black text-coral uppercase tracking-wider flex items-center gap-1.5">
              <Icon name="ShieldAlert" size="xs" /> {t("Impedimento Principal Ativo:")}
            </span>
            <p className="text-xs text-white font-medium">{blockedBy}</p>
          </div>
        )}

        {/* Aviso de Intra Indisponível */}
        {intraUnavailable && (
          <div className="relative z-10 mt-3 p-3 bg-amber-400/20 border border-amber-400/40 rounded-sm text-xs text-amber-200 flex items-center gap-2">
            <Icon name="WifiOff" size="xs" className="shrink-0 text-amber-300" />
            <span>{t("Não foi possível consultar a Intra em tempo real. Estamos a usar os últimos dados conhecidos.")}</span>
          </div>
        )}

        {override && (
          <div className="relative z-10 mt-3 p-3 bg-purple/40 border border-lavender/30 rounded-sm text-xs text-lavender">
            <strong>{t("Exceção Registada pelo Staff:")}</strong> {override.reason}
            {override.expiresAt && ` (${t("Válida até {date}", { date: formatLuanda(override.expiresAt) })})`}
          </div>
        )}

        {reasons && reasons.length > 0 && (
          <div className="relative z-10 mt-4 pt-4 border-t border-white/10 space-y-1">
            <span className="text-[11px] font-bold text-coral uppercase tracking-wider block">
              {t("Motivos Regulamentares:")}
            </span>
            <ul className="list-disc pl-5 text-xs text-lavender/80 space-y-0.5">
              {reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="relative z-10 mt-4 flex flex-wrap items-center gap-4 text-[11px] font-mono text-lavender/60">
          <span>{t("Última verificação: {date}", { date: formatLuanda(checkedAt) })}</span>
          {intraDataAt && <span>• {t("Dados da Intra: {date}", { date: formatLuanda(intraDataAt) })}</span>}
        </div>
      </div>

      {/* Lista detalhada dos 8 critérios (Art. 3.º-a a h) */}
      <div className="bg-surface border border-lavender/30 rounded-sm p-4 sm:p-6 shadow-sm">
        <div className="border-b border-lavender/20 pb-3 mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading font-black text-sm text-ink uppercase flex items-center gap-2">
            <span className="text-turquoise">_</span>{t("Critérios Obrigatórios de Utilização (Art. 3.º)")}
          </h3>
          <span className="text-xs font-mono font-bold text-gray">
            {t("{n} / {total} Cumpridos", { n: criteria.filter((c) => c.passed).length, total: criteria.length })}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {criteria.map((criterion) => {
            const tip = !criterion.passed ? getCriterionTip(criterion.id, criterion.detail) : null;

            return (
              <div
                key={criterion.id}
                className={`p-4 rounded-sm border transition-all ${
                  criterion.passed
                    ? "border-emerald-500/20 bg-emerald-500/5 hover:border-emerald-500/40"
                    : "border-coral/30 bg-coral/5 hover:border-coral/50"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 rounded-full p-1 shrink-0 ${
                      criterion.passed ? "bg-emerald-500 text-white" : "bg-coral text-white"
                    }`}
                  >
                    <Icon name={criterion.passed ? "Check" : "X"} size="xs" />
                  </div>

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-black uppercase text-purple">
                        {criterion.article}
                      </span>
                      <span
                        className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-sm ${
                          criterion.passed
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-coral/10 text-coral"
                        }`}
                      >
                        {criterion.passed ? t("Cumprido") : t("Pendente")}
                      </span>
                    </div>

                    <h4 className="font-bold text-xs text-ink uppercase">{criterion.label}</h4>

                    <p className="text-[11px] text-gray leading-relaxed">{criterion.detail}</p>

                    {tip && (
                      <div className="p-2 bg-lavender/15 rounded-sm border border-lavender/30 text-[10px] text-purple-deep font-medium">
                        {t(tip)}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
