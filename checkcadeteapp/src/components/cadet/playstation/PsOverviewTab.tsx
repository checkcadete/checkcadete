"use client";

import React, { useState, useEffect } from "react";
import { Icon } from "@/components/common/Icon";
import { Modal } from "@/components/common/Modal";
import {
  formatLuanda,
  formatLuandaDate,
  formatLuandaTime,
  RESERVATION_STATUS_COLOR,
  RESERVATION_STATUS_LABEL,
  formatOpenWeekdays,
} from "@/shared/utils/playstation.utils";
import type {
  PsEligibilityData,
  PsReservation,
  PsRulesData,
} from "@/shared/types/playstation.types";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface PsOverviewTabProps {
  nextReservation?: PsReservation;
  eligibility?: PsEligibilityData;
  isLoadingEligibility: boolean;
  rules?: PsRulesData;
  isLoadingRules: boolean;
  onNavigateTab: (tab: "overview" | "booking" | "eligibility" | "reservations" | "games" | "rules") => void;
  onCancelReservation: (reservationId: string, reason?: string) => Promise<void>;
  isCancelling: boolean;
}

export function PsOverviewTab({
  nextReservation,
  eligibility,
  isLoadingEligibility,
  rules,
  isLoadingRules,
  onNavigateTab,
  onCancelReservation,
  isCancelling,
}: PsOverviewTabProps) {
  const { t } = useI18n();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Contador decrescente para reservas em curso (CHECKED_OUT)
  const [countdown, setCountdown] = useState<string | null>(null);

  useEffect(() => {
    if (!nextReservation || nextReservation.status !== "CHECKED_OUT") {
      setCountdown(null);
      return;
    }

    const targetTime = new Date(nextReservation.endsAt).getTime();

    const updateTimer = () => {
      const diff = targetTime - Date.now();
      if (diff <= 0) {
        setCountdown(t("Sessão a terminar"));
      } else {
        const totalSecs = Math.floor(diff / 1000);
        const mins = Math.floor(totalSecs / 60);
        const secs = totalSecs % 60;
        setCountdown(t("{time} restantes", { time: `${mins}m ${secs < 10 ? "0" : ""}${secs}s` }));
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [nextReservation, t]);

  const handleConfirmCancel = async () => {
    if (!nextReservation) return;
    setCancelError(null);
    try {
      await onCancelReservation(nextReservation.id, cancelReason || undefined);
      setCancelModalOpen(false);
      setCancelReason("");
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || t("Não foi possível cancelar a reserva.");
      setCancelError(Array.isArray(errorMsg) ? errorMsg.join(" ") : errorMsg);
    }
  };

  const isEligible = eligibility?.eligible ?? false;
  const failingCriteria = eligibility?.criteria.filter((c) => !c.passed) ?? [];
  const maxUpcoming = rules?.maxUpcomingPerUser ?? "—";
  const hasActiveReservation =
    nextReservation &&
    (nextReservation.status === "RESERVED" || nextReservation.status === "CHECKED_OUT") &&
    new Date(nextReservation.endsAt) > new Date();

  const isFutureReserved =
    nextReservation &&
    nextReservation.status === "RESERVED" &&
    new Date(nextReservation.startsAt) > new Date();

  // Formata os dias da semana de funcionamento
  const openDaysSummary = formatOpenWeekdays(rules?.openWeekdays, t);

  return (
    <div className="space-y-6">
      {/* 1. CARTÃO: A minha próxima reserva (se existir) */}
      {nextReservation && (
        <div className="bg-surface border-l-4 border-l-turquoise border-t border-r border-b border-lavender/30 rounded-sm p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-lavender/20 pb-3">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-sm bg-turquoise/20 text-purple-deep">
                <Icon name="BookmarkCheck" size="sm" />
              </span>
              <div>
                <span className="font-mono text-[10px] text-gray uppercase block font-bold">
                  {t("A Minha Próxima Reserva")}
                </span>
                <h3 className="font-heading font-black text-lg text-ink uppercase tracking-tight">
                  {nextReservation.console?.name ?? "—"}
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {countdown && (
                <span className="font-mono text-xs font-black uppercase px-2.5 py-1 rounded-sm bg-emerald-500/10 text-emerald-600 border border-emerald-500/30 animate-pulse">
                  ⏱ {countdown}
                </span>
              )}
              <span
                className={`font-mono text-[11px] font-black uppercase px-3 py-1 rounded-sm border ${
                  RESERVATION_STATUS_COLOR[nextReservation.status]?.bg || "bg-lavender/10"
                } ${RESERVATION_STATUS_COLOR[nextReservation.status]?.text || "text-gray"} ${
                  RESERVATION_STATUS_COLOR[nextReservation.status]?.border || "border-lavender/30"
                }`}
              >
                {t(RESERVATION_STATUS_LABEL[nextReservation.status] || nextReservation.status)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-[10px] font-mono text-gray uppercase block">{t("Data & Horário (Luanda)")}</span>
              <p className="font-bold text-ink text-sm">
                {formatLuandaDate(nextReservation.startsAt)}
              </p>
              <p className="font-mono text-xs text-purple font-semibold">
                {t("{start} às {end}", { start: formatLuandaTime(nextReservation.startsAt), end: formatLuandaTime(nextReservation.endsAt) })}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-mono text-gray uppercase block">{t("Jogo Selecionado")}</span>
              <p className="font-bold text-ink text-sm truncate">
                {nextReservation.game?.title || t("A escolher na recepção")}
              </p>
              {nextReservation.extendedMin > 0 && (
                <span className="text-[10px] font-mono text-purple font-bold block mt-0.5">
                  {t("+ {n} min de prolongamento", { n: nextReservation.extendedMin })}
                </span>
              )}
            </div>

            <div>
              <span className="text-[10px] font-mono text-gray uppercase block">{t("Participantes")}</span>
              <p className="font-bold text-ink text-sm">
                {nextReservation.participants && nextReservation.participants.length > 0
                  ? t("Tu + {n} colega(s)", { n: nextReservation.participants.length })
                  : t("Tu")}
              </p>
              {nextReservation.participants && nextReservation.participants.length > 0 && (
                <p className="font-mono text-[10px] text-gray truncate">
                  {nextReservation.participants.map((p) => `@${p.user.login}`).join(", ")}
                </p>
              )}
            </div>
          </div>

          {/* Orientações de acordo com o estado */}
          {nextReservation.status === "RESERVED" && (
            <div className="p-3.5 bg-lavender/15 border border-lavender/40 rounded-sm text-xs text-ink flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Icon name="QrCode" size="sm" className="text-purple shrink-0 mt-0.5" />
                <p className="text-gray leading-relaxed">
                  {t("Levanta a consola na recepção com o teu")}{" "}
                  <strong>{t("Passe de Identificação de Cadete")}</strong>. {t("Tolerância:")}{" "}
                  <strong>{rules?.noShowGraceMin ?? "—"} min</strong> {t("após o início.")}
                </p>
              </div>

              {isFutureReserved && (
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(true)}
                  className="px-3 py-1.5 bg-surface border border-coral/40 text-coral text-xs font-bold uppercase rounded-sm hover:bg-coral hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  {t("Cancelar Reserva")}
                </button>
              )}
            </div>
          )}

          {nextReservation.status === "CHECKED_OUT" && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-sm text-xs text-emerald-900 flex items-center gap-2.5">
              <Icon name="Gamepad2" size="sm" className="text-emerald-600 shrink-0" />
              <p>
                {t("Sessão em curso até")} <strong>{formatLuandaTime(nextReservation.endsAt)}</strong>.{" "}
                {t("Cuida dos comandos e devolve todo o equipamento à recepção no fim.")}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 2. CARTÃO: Posso usar? (Elegibilidade e Acesso Rápido) */}
      {/* Mesmo estilo do cartão de nível em /cadet/cursus; a barra lateral indica o estado */}
      <div className="bg-purple text-white p-4 sm:p-6 shadow-xl rounded-sm clip-42-corner-lg lg:clip-none relative overflow-hidden transition-all">
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div
          className={`absolute top-0 bottom-0 left-0 w-1.5 ${
            isEligible ? "bg-turquoise" : "bg-coral"
          }`}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, var(--color-purple-dark) 40%, var(--color-purple-dark) 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-6 pl-2">
          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-mono text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-sm ${
                  isEligible
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-coral/20 text-coral border border-coral/40"
                }`}
              >
                {t("Art. 3.º da Política PlayStation")}
              </span>
              {eligibility?.override && (
                <span className="font-mono text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-sm bg-lavender/20 text-lavender border border-lavender/30">
                  {t("Exceção Staff:")} {eligibility.override.mode === "ALLOW" ? t("Autorizado") : t("Restrito")}
                </span>
              )}
            </div>

            <div>
              <h2 className="font-heading font-black text-2xl uppercase tracking-tight flex items-center gap-2">
                {isEligible ? t("Cumpres os critérios de acesso") : t("Ainda não podes usar a PlayStation")}
              </h2>
              <p className="text-xs text-lavender/90 mt-1 max-w-2xl leading-relaxed">
                {isEligible
                  ? t("A tua situação académica, ritmo de aprendizagem (Pace) e avaliações estão em conformidade com o regulamento. Podes escolher um dia e agendar a tua sessão.")
                  : t("O acesso à consola requer o cumprimento dos 8 critérios pedagógicos da 42 Luanda. Verifica abaixo as pendências a regularizar.")}
              </p>
            </div>

            {/* Impedimento Principal (blockedBy) */}
            {eligibility?.blockedBy && (
              <div className="p-3 bg-coral/20 border border-coral/50 rounded-sm text-xs space-y-1">
                <span className="font-black text-coral uppercase tracking-wider flex items-center gap-1.5 text-[11px]">
                  <Icon name="ShieldAlert" size="xs" /> {t("Impedimento Ativo:")}
                </span>
                <p className="text-white font-medium">{eligibility.blockedBy}</p>
              </div>
            )}

            {/* Motivo de negação pelo Staff (override DENY) */}
            {eligibility?.override?.mode === "DENY" && (
              <div className="p-3 bg-coral/20 border border-coral/50 rounded-sm text-xs space-y-1">
                <span className="font-black text-coral uppercase tracking-wider text-[11px]">
                  {t("Decisão do Staff:")}
                </span>
                <p className="text-white">{eligibility.override.reason}</p>
              </div>
            )}

            {/* Critérios em Falha (se não for elegível) */}
            {!isEligible && failingCriteria.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <span className="font-mono text-[10px] font-bold text-coral uppercase tracking-wider block">
                  {t("Critérios em falta ({n}):", { n: failingCriteria.length })}
                </span>
                <div className="space-y-1.5">
                  {failingCriteria.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-sm bg-black/20 border border-coral/30 text-xs flex items-start gap-2.5"
                    >
                      <Icon name="X" size="xs" className="text-coral shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white uppercase font-bold text-[11px] block">
                          {c.article} — {c.label}
                        </strong>
                        <span className="text-lavender/80 text-[11px]">{c.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Botões de Ação do Cartão */}
          <div className="flex flex-col sm:flex-row md:flex-col items-stretch gap-2.5 shrink-0 self-end md:self-center">
            {isEligible ? (
              <button
                type="button"
                onClick={() => onNavigateTab("booking")}
                disabled={hasActiveReservation}
                className="px-6 py-3 bg-turquoise text-purple-deep font-black uppercase text-xs tracking-wider rounded-sm hover:bg-white transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Icon name="CalendarPlus" size="xs" />
                {hasActiveReservation ? t("Reserva Ativa em Curso") : t("Reservar Consola")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateTab("eligibility")}
                className="px-6 py-3 bg-lavender text-purple-deep font-black uppercase text-xs tracking-wider rounded-sm hover:bg-white transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Icon name="ShieldCheck" size="xs" />
                {t("Ver Todos os Critérios")}
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab("eligibility")}
              className="px-4 py-2 text-lavender hover:text-white text-[11px] font-mono uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{t("Detalhes Pedagógicos")}</span>
              <Icon name="ArrowRight" size="xs" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. REGRAS RESUMIDAS (A partir de /rules) */}
      <div className="bg-surface border border-lavender/30 rounded-sm p-4 sm:p-6 shadow-sm space-y-4">
        <div className="border-b border-lavender/20 pb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading font-black text-sm text-ink uppercase flex items-center gap-2">
            <span className="text-turquoise">_</span>{t("Regras Gerais de Utilização (Resumo)")}
          </h3>
          <span className="font-mono text-[11px] font-bold text-gray uppercase">
            {t("Fuso Horário:")} {rules?.timezone ?? "—"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-lavender/10 border border-lavender/20 rounded-sm space-y-1">
            <div className="flex items-center gap-2 text-purple mb-1">
              <Icon name="Clock" size="sm" />
              <span className="font-heading font-black text-xs uppercase text-ink">
                {t("Horário Escolar")}
              </span>
            </div>
            <p className="text-xs text-ink font-bold">
              {rules ? t("{start} às {end}", { start: rules.openTime, end: rules.closeTime }) : "—"}
            </p>
            <span className="text-[10px] text-gray block">
              {t("Dias:")} {openDaysSummary}
            </span>
          </div>

          <div className="p-4 bg-lavender/10 border border-lavender/20 rounded-sm space-y-1">
            <div className="flex items-center gap-2 text-purple mb-1">
              <Icon name="Hourglass" size="sm" />
              <span className="font-heading font-black text-xs uppercase text-ink">
                {t("Antecedência Mínima")}
              </span>
            </div>
            <p className="text-xs text-ink font-bold">
              {t("{n} minutos", { n: rules?.minAdvanceMin ?? "—" })}
            </p>
            <span className="text-[10px] text-gray block">
              {t("Até {n} dias à frente", { n: rules?.maxAdvanceDays ?? "—" })}
            </span>
          </div>

          <div className="p-4 bg-lavender/10 border border-lavender/20 rounded-sm space-y-1">
            <div className="flex items-center gap-2 text-purple mb-1">
              <Icon name="Timer" size="sm" />
              <span className="font-heading font-black text-xs uppercase text-ink">
                {t("Limite Diário")}
              </span>
            </div>
            <p className="text-xs text-ink font-bold">
              {t("Máx. {n} min / dia", { n: rules?.maxDailyMin ?? "—" })}
            </p>
            <span className="text-[10px] text-gray block">
              {t("Slots de {n} em {n} min", { n: rules?.slotStepMin ?? "—" })}
            </span>
          </div>

          <div className="p-4 bg-lavender/10 border border-lavender/20 rounded-sm space-y-1">
            <div className="flex items-center gap-2 text-purple mb-1">
              <Icon name="UserCheck" size="sm" />
              <span className="font-heading font-black text-xs uppercase text-ink">
                {t("Tolerância de Falta")}
              </span>
            </div>
            <p className="text-xs text-ink font-bold">
              {t("{n} minutos", { n: rules?.noShowGraceMin ?? "—" })}
            </p>
            <span className="text-[10px] text-gray block">
              {t("Máx. {n} reserva ativa", { n: maxUpcoming })}
            </span>
          </div>
        </div>
      </div>

      {/* 4. ATALHOS RÁPIDOS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab("booking")}
          className="p-4 bg-surface border border-lavender/30 rounded-sm text-left hover:border-purple hover:bg-lavender/5 transition-all group shadow-sm cursor-pointer"
        >
          <div className="p-2 bg-purple/10 text-purple rounded-sm w-fit mb-2 group-hover:bg-purple group-hover:text-white transition-colors">
            <Icon name="CalendarPlus" size="sm" />
          </div>
          <h4 className="font-heading font-black text-xs uppercase text-ink">{t("Reservar")}</h4>
          <p className="text-[10px] text-gray mt-0.5">{t("Escolhe dia, horário e jogo")}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("reservations")}
          className="p-4 bg-surface border border-lavender/30 rounded-sm text-left hover:border-purple hover:bg-lavender/5 transition-all group shadow-sm cursor-pointer"
        >
          <div className="p-2 bg-purple/10 text-purple rounded-sm w-fit mb-2 group-hover:bg-purple group-hover:text-white transition-colors">
            <Icon name="BookmarkCheck" size="sm" />
          </div>
          <h4 className="font-heading font-black text-xs uppercase text-ink">{t("Minhas Reservas")}</h4>
          <p className="text-[10px] text-gray mt-0.5">{t("Histórico e cancelamentos")}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("games")}
          className="p-4 bg-surface border border-lavender/30 rounded-sm text-left hover:border-purple hover:bg-lavender/5 transition-all group shadow-sm cursor-pointer"
        >
          <div className="p-2 bg-purple/10 text-purple rounded-sm w-fit mb-2 group-hover:bg-purple group-hover:text-white transition-colors">
            <Icon name="Gamepad2" size="sm" />
          </div>
          <h4 className="font-heading font-black text-xs uppercase text-ink">{t("Jogos")}</h4>
          <p className="text-[10px] text-gray mt-0.5">{t("Títulos homologados")}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("rules")}
          className="p-4 bg-surface border border-lavender/30 rounded-sm text-left hover:border-purple hover:bg-lavender/5 transition-all group shadow-sm cursor-pointer"
        >
          <div className="p-2 bg-purple/10 text-purple rounded-sm w-fit mb-2 group-hover:bg-purple group-hover:text-white transition-colors">
            <Icon name="Scale" size="sm" />
          </div>
          <h4 className="font-heading font-black text-xs uppercase text-ink">{t("Regras & Denúncias")}</h4>
          <p className="text-[10px] text-gray mt-0.5">{t("Sanções e participação")}</p>
        </button>
      </div>

      {/* Modal de Cancelamento de Reserva */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={t("Cancelar Reserva")}
      >
        <div className="space-y-4 text-white">
          <p className="text-xs text-lavender">
            {t("Tens a certeza que pretendes cancelar a tua reserva para")}{" "}
            <strong>
              {nextReservation &&
                t("{date} às {time}", {
                  date: formatLuandaDate(nextReservation.startsAt),
                  time: formatLuandaTime(nextReservation.startsAt),
                })}
            </strong>
            ? {t("O horário ficará imediatamente livre para outros cadetes.")}
          </p>

          {cancelError && (
            <div className="p-3 bg-coral/20 border border-coral rounded-sm text-xs text-coral">
              {cancelError}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-mono text-lavender uppercase mb-1">
              {t("Motivo do cancelamento (opcional)")}
            </label>
            <input
              type="text"
              placeholder={t("Ex: Imprevisto pedagógico...")}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full bg-purple-deep border border-lavender/30 rounded-sm px-3 py-2 text-xs text-white placeholder:text-lavender/40 focus:outline-none focus:border-turquoise"
            />
          </div>

          <div className="pt-2 flex flex-wrap justify-end gap-3 border-t border-lavender/20">
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="px-4 py-2 text-xs font-bold uppercase text-lavender hover:text-white cursor-pointer"
            >
              {t("Voltar")}
            </button>
            <button
              type="button"
              onClick={handleConfirmCancel}
              disabled={isCancelling}
              className="px-4 py-2 bg-coral text-white font-black uppercase text-xs rounded-sm hover:bg-coral/80 transition-colors disabled:opacity-50 flex items-center gap-2 cursor-pointer"
            >
              {isCancelling && <Icon name="Loader2" size="xs" className="animate-spin" />}
              {t("Confirmar Cancelamento")}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
