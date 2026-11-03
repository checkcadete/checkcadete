"use client";

import React, { useState, useMemo } from "react";
import { Icon } from "@/components/common/Icon";
import {
  formatLuandaDate,
  formatLuandaTime,
  formatOpenWeekdays,
  todayLuanda,
  WEEKDAY_LABEL,
} from "@/shared/utils/playstation.utils";
import type {
  PsAvailabilityData,
  PsGame,
  PsRulesData,
} from "@/shared/types/playstation.types";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface PsBookingTabProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
  availability: PsAvailabilityData | undefined;
  isLoadingAvailability: boolean;
  games: PsGame[];
  rules: PsRulesData | undefined;
  isEligible: boolean;
  onCreateReservation: (data: {
    startsAt: string;
    durationMin: number;
    gameId?: string;
    participantLogins?: string[];
  }) => Promise<void>;
  isCreating: boolean;
  onBookingSuccess?: () => void;
  onRefreshAvailability?: () => void;
}

// Sem as regras da API não há valores para calcular dias, durações e horários.
export function PsBookingTab(props: PsBookingTabProps) {
  if (!props.rules) {
    return (
      <div className="flex justify-center p-8">
        <Icon name="Loader2" size="md" className="animate-spin text-purple" />
      </div>
    );
  }
  return <PsBookingForm {...props} rules={props.rules} />;
}

function PsBookingForm({
  selectedDate,
  onDateChange,
  availability,
  isLoadingAvailability,
  games,
  rules,
  isEligible,
  onCreateReservation,
  isCreating,
  onBookingSuccess,
  onRefreshAvailability,
}: PsBookingTabProps & { rules: PsRulesData }) {
  const { t } = useI18n();
  const step = rules.slotStepMin;
  const maxDaily = rules.maxDailyMin;
  const minAdvance = rules.minAdvanceMin;
  const maxAdvanceDays = rules.maxAdvanceDays;
  const openWeekdays = rules.openWeekdays;

  // Durações válidas: múltiplos do passo até ao máximo diário
  const durationOptions = useMemo(() => {
    const options: number[] = [];
    for (let m = step; m <= maxDaily; m += step) options.push(m);
    return options;
  }, [step, maxDaily]);

  const [selectedTime, setSelectedTime] = useState<string>("");
  const [durationMin, setDurationMin] = useState<number>(
    () => durationOptions[durationOptions.length - 1] ?? step,
  );
  const [selectedGameId, setSelectedGameId] = useState<string>("");
  const [participantInput, setParticipantInput] = useState<string>("");
  const [participants, setParticipants] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [failingCriteria, setFailingCriteria] = useState<
    Array<{ article: string; label: string; detail: string }>
  >([]);
  const [formSuccess, setFormSuccess] = useState<boolean>(false);

  const todayStr = todayLuanda();

  // Gera os próximos dias permitidos para reserva rápida
  const availableDays = useMemo(() => {
    const days: Array<{ dateKey: string; label: string; weekdayName: string; isAllowed: boolean }> = [];
    const now = new Date();

    for (let i = 0; i < maxAdvanceDays; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      const dateKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: rules.timezone,
      }).format(d);

      // get weekday (1=Mon ... 7=Sun)
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: rules.timezone,
        weekday: "short",
      }).format(d);
      const weekdayMap: Record<string, number> = {
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
        Sun: 7,
      };
      const weekdayNum = weekdayMap[parts] || 1;
      const isAllowed = openWeekdays.includes(weekdayNum);

      let label = formatLuandaDate(`${dateKey}T00:00:00`);
      if (i === 0) label = t("Hoje");
      else if (i === 1) label = t("Amanhã");

      days.push({
        dateKey,
        label,
        weekdayName: t(WEEKDAY_LABEL[weekdayNum as keyof typeof WEEKDAY_LABEL] || parts),
        isAllowed,
      });
    }
    return days;
  }, [maxAdvanceDays, openWeekdays, rules.timezone, t]);

  // Extrai todos os horários de início válidos a partir dos blocos livres das consolas
  const availableStartTimes = useMemo(() => {
    if (!availability || !availability.isOpenDay || !availability.consoles) return [];

    const now = new Date();
    const minBookingTimeMs = now.getTime() + minAdvance * 60_000;
    const timeSlots = new Set<string>();

    for (const consoleItem of availability.consoles) {
      for (const slot of consoleItem.free || []) {
        const blockStart = new Date(slot.startsAt);
        const blockEnd = new Date(slot.endsAt);

        // Gera slots a cada step minutos dentro deste bloco
        let current = new Date(blockStart);
        while (current.getTime() + durationMin * 60_000 <= blockEnd.getTime()) {
          // Se for hoje, tem de respeitar antecedência mínima
          if (current.getTime() >= minBookingTimeMs) {
            const timeStr = formatLuandaTime(current.toISOString());
            timeSlots.add(timeStr);
          }
          current = new Date(current.getTime() + step * 60_000);
        }
      }
    }

    return Array.from(timeSlots).sort();
  }, [availability, durationMin, minAdvance, step]);

  const handleAddParticipant = () => {
    const clean = participantInput.trim().toLowerCase();
    if (!clean) return;
    if (participants.includes(clean)) {
      setParticipantInput("");
      return;
    }
    if (participants.length >= 15) {
      setFormError(t("Máximo de 15 participantes adicionais."));
      return;
    }
    setParticipants([...participants, clean]);
    setParticipantInput("");
    setFormError(null);
  };

  const handleRemoveParticipant = (login: string) => {
    setParticipants(participants.filter((p) => p !== login));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTime) {
      setFormError(t("Por favor seleciona um horário de início disponível."));
      return;
    }

    setFormError(null);
    setFailingCriteria([]);
    try {
      // startsAt deve ter fuso horário +01:00 (WAT Luanda)
      const cleanTime = selectedTime.length === 5 ? `${selectedTime}:00` : selectedTime;
      const startsAt = `${selectedDate}T${cleanTime}+01:00`;

      await onCreateReservation({
        startsAt,
        durationMin,
        gameId: selectedGameId || undefined,
        participantLogins: participants.length > 0 ? participants : undefined,
      });

      setFormSuccess(true);
      setTimeout(() => {
        setFormSuccess(false);
        setSelectedTime("");
        setParticipants([]);
        setSelectedGameId("");
        onBookingSuccess?.();
      }, 2500);
    } catch (err: unknown) {
      const resp = (err as { response?: { data?: unknown; status?: number } })?.response;
      const status = resp?.status;
      const data = resp?.data;

      if (status === 409) {
        // Horário ocupado ou conflito - recarrega disponibilidade e reseta hora
        onRefreshAvailability?.();
        setSelectedTime("");
      }

      if (typeof data === "object" && data !== null) {
        const errorObj = data as {
          message?: string | string[];
          blockedBy?: string;
          criteria?: Array<{ article: string; label: string; detail: string }>;
          participantLogin?: string;
        };

        if (errorObj.criteria && Array.isArray(errorObj.criteria)) {
          setFailingCriteria(errorObj.criteria);
        }

        let msg = errorObj.blockedBy
          ? t("Impedimento: {reason}", { reason: errorObj.blockedBy })
          : Array.isArray(errorObj.message)
            ? errorObj.message.join(" ")
            : errorObj.message || t("Não foi possível confirmar a reserva.");

        if (errorObj.participantLogin) {
          msg = t("O participante @{login} não cumpre os critérios de acesso à PlayStation (Art. 3.º).", {
            login: errorObj.participantLogin,
          });
        }

        setFormError(msg);
      } else {
        setFormError(t("Não foi possível confirmar a reserva. Tenta novamente."));
      }
    }
  };

  const morningSlots = availableStartTimes.filter((t) => {
    const h = parseInt(t.split(":")[0], 10);
    return h < 12;
  });

  const afternoonSlots = availableStartTimes.filter((t) => {
    const h = parseInt(t.split(":")[0], 10);
    return h >= 12;
  });

  return (
    <div className="space-y-6">
      {/* Aviso de Não Elegibilidade */}
      {!isEligible && (
        <div className="border border-coral/40 bg-coral/5 rounded-sm p-4 flex items-start gap-3 text-coral">
          <Icon name="AlertTriangle" size="md" className="shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <h4 className="font-bold uppercase tracking-wider">{t("Atenção: Critérios de Acesso Pendentes")}</h4>
            <p className="text-gray leading-relaxed">
              {t("De momento não cumpres todos os requisitos do Art. 3.º (ex.: 2.ª órbita, pace ou avaliações). Podes consultar a disponibilidade, mas a reserva será recusada pelo sistema até regularizares a tua situação académica.")}
            </p>
          </div>
        </div>
      )}

      {/* PASSO 1: Selecionar o Dia */}
      <div className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender/20 pb-2">
          <h3 className="font-heading font-black text-xs text-ink uppercase flex items-center gap-2">
            <span className="w-5 h-5 shrink-0 rounded-full bg-purple text-white flex items-center justify-center text-[10px] font-mono">1</span>
            {t("Escolhe o Dia da Sessão")}
          </h3>
          <span className="text-[11px] font-mono font-bold text-gray">
            {t("Antecedência máx.: {n} dias", { n: maxAdvanceDays })}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {availableDays.map((day) => (
            <button
              key={day.dateKey}
              type="button"
              disabled={!day.isAllowed}
              onClick={() => {
                onDateChange(day.dateKey);
                setSelectedTime("");
              }}
              className={`flex flex-col items-center justify-center px-4 py-2.5 rounded-sm border transition-all cursor-pointer disabled:cursor-not-allowed ${
                selectedDate === day.dateKey
                  ? "bg-purple text-white border-purple shadow-md font-black"
                  : day.isAllowed
                    ? "bg-lavender/10 border-lavender/30 text-ink hover:border-purple hover:bg-lavender/20 font-bold"
                    : "bg-lavender/10 border-lavender/30 text-gray opacity-60"
              }`}
            >
              <span className="text-[10px] uppercase font-mono tracking-wider">
                {day.weekdayName}
              </span>
              <span className="text-xs">{day.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Conteúdo de Disponibilidade & Seleção de Horário */}
      {isLoadingAvailability ? (
        <div className="flex justify-center items-center h-48 bg-surface border border-lavender/30 rounded-sm">
          <div className="animate-spin text-purple">
            <Icon name="Loader2" size="xl" />
          </div>
        </div>
      ) : !availability || !availability.isOpenDay ? (
        <div className="bg-surface border border-lavender/30 rounded-sm p-6 sm:p-8 text-center space-y-2">
          <Icon name="CalendarX" size="xl" className="text-gray mx-auto" />
          <h4 className="font-heading font-black text-ink uppercase text-sm">
            {t("Espaço Encerrado na Data Selecionada")}
          </h4>
          <p className="text-gray text-xs max-w-md mx-auto">
            {t("A PlayStation funciona apenas nos dias de funcionamento ({days}). Escolhe outro dia no Passo 1.", { days: formatOpenWeekdays(openWeekdays, t) })}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* PASSO 2: Duração e Horário de Início */}
          <div className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender/20 pb-2">
              <h3 className="font-heading font-black text-xs text-ink uppercase flex items-center gap-2">
                <span className="w-5 h-5 shrink-0 rounded-full bg-purple text-white flex items-center justify-center text-[10px] font-mono">2</span>
                {t("Hora e Duração (Horário de Luanda)")}
              </h3>
              <span className="font-mono text-[11px] text-purple font-bold">
                {t("Horário:")} {availability.openTime} – {availability.closeTime}
              </span>
            </div>

            {/* Períodos Bloqueados */}
            {availability.blackouts && availability.blackouts.length > 0 && (
              <div className="border border-amber-400/40 bg-amber-400/10 rounded-sm p-3 text-xs text-amber-900 space-y-1">
                <span className="font-bold uppercase flex items-center gap-1.5">
                  <Icon name="AlertCircle" size="xs" /> {t("Períodos Bloqueados pelo Staff (Art. 4.º-e):")}
                </span>
                {availability.blackouts.map((b, i) => (
                  <p key={i} className="font-mono">
                    {t("{start} às {end}", { start: formatLuandaTime(b.startsAt), end: formatLuandaTime(b.endsAt) })} — {b.reason}
                  </p>
                ))}
              </div>
            )}

            {/* Duração */}
            <div>
              <label className="block text-[11px] font-mono text-gray uppercase mb-2">
                {t("Duração da Sessão (Máximo {n} min/dia)", { n: maxDaily })}
              </label>
              <div className="flex flex-wrap gap-2">
                {durationOptions.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setDurationMin(mins);
                        setSelectedTime("");
                      }}
                      className={`px-4 py-2 text-xs font-mono font-bold uppercase rounded-sm border transition-colors cursor-pointer ${
                        durationMin === mins
                          ? "bg-turquoise text-purple-deep border-turquoise font-black shadow-sm"
                          : "border-lavender/30 bg-lavender/10 text-ink hover:bg-lavender/20"
                      }`}
                    >
                      {t("{n} minutos", { n: mins })}
                    </button>
                  ))}
              </div>
            </div>

            {/* Seleção de Horários de Início */}
            <div>
              <label className="block text-[11px] font-mono text-gray uppercase mb-2">
                {t("Horário de Início Disponível ({n} livres)", { n: availableStartTimes.length })}
              </label>

              {availableStartTimes.length === 0 ? (
                <div className="p-4 bg-lavender/5 border border-lavender/20 rounded-sm text-center">
                  <p className="text-xs text-coral font-medium italic">
                    {t("Não existem horários livres para esta duração na data selecionada. Tenta reduzir a duração ou escolher outro dia.")}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {morningSlots.length > 0 && (
                    <div>
                      <span className="text-[10px] font-mono uppercase text-gray block mb-1.5 font-bold">
                        {t("Manhã ({n})", { n: morningSlots.length })}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {morningSlots.map((timeStr) => (
                          <button
                            key={timeStr}
                            type="button"
                            onClick={() => setSelectedTime(timeStr)}
                            className={`px-3 py-1.5 rounded-sm border text-xs font-mono font-bold transition-all cursor-pointer ${
                              selectedTime === timeStr
                                ? "bg-purple text-white border-purple shadow-md scale-105"
                                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 hover:bg-emerald-500 hover:text-white"
                            }`}
                          >
                            {timeStr}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {afternoonSlots.length > 0 && (
                    <div>
                      <span className="text-[10px] font-mono uppercase text-gray block mb-1.5 font-bold">
                        {t("Tarde ({n})", { n: afternoonSlots.length })}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {afternoonSlots.map((timeStr) => (
                          <button
                            key={timeStr}
                            type="button"
                            onClick={() => setSelectedTime(timeStr)}
                            className={`px-3 py-1.5 rounded-sm border text-xs font-mono font-bold transition-all cursor-pointer ${
                              selectedTime === timeStr
                                ? "bg-purple text-white border-purple shadow-md scale-105"
                                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-800 hover:bg-emerald-500 hover:text-white"
                            }`}
                          >
                            {timeStr}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* PASSO 3: Jogo, Participantes e Confirmação */}
          <div className="bg-surface border border-lavender/30 rounded-sm p-5 shadow-sm space-y-4">
            <div className="border-b border-lavender/20 pb-2">
              <h3 className="font-heading font-black text-xs text-ink uppercase flex items-center gap-2">
                <span className="w-5 h-5 shrink-0 rounded-full bg-purple text-white flex items-center justify-center text-[10px] font-mono">3</span>
                {t("Jogo, Colegas e Confirmação")}
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Jogo */}
              <div>
                <label className="block text-[11px] font-mono text-gray uppercase mb-1">
                  {t("Jogo do Catálogo (Opcional)")}
                </label>
                <select
                  value={selectedGameId}
                  onChange={(e) => setSelectedGameId(e.target.value)}
                  className="w-full bg-lavender/5 border border-lavender/30 rounded-sm px-3 py-2 text-xs text-ink focus:outline-none focus:border-turquoise"
                >
                  <option value="">{t("Nenhum especificado (escolher na recepção)")}</option>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} {g.category ? `• ${g.category}` : ""} ({t("máx. {n}P", { n: g.maxPlayers })})
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-gray mt-1 block">
                  {t("Podes alterar o jogo na recepção ao levantar a consola.")}
                </span>
              </div>

              {/* Colegas Participantes */}
              <div>
                <label className="block text-[11px] font-mono text-gray uppercase mb-1">
                  {t("Colegas Participantes (Logins)")}
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    placeholder={t("ex: ateca, mfreitas...")}
                    value={participantInput}
                    onChange={(e) => setParticipantInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddParticipant();
                      }
                    }}
                    className="min-w-0 flex-1 bg-lavender/5 border border-lavender/30 rounded-sm px-3 py-2 text-xs text-ink focus:outline-none focus:border-turquoise placeholder:text-gray/40 font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleAddParticipant}
                    className="px-3 py-2 bg-purple text-white text-xs font-bold uppercase rounded-sm hover:bg-purple-dark transition-colors"
                  >
                    {t("+ Adicionar")}
                  </button>
                </div>

                {participants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {participants.map((login) => (
                      <span
                        key={login}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-purple/10 border border-purple/30 text-purple text-[11px] font-mono font-bold"
                      >
                        @{login}
                        <button
                          type="button"
                          onClick={() => handleRemoveParticipant(login)}
                          aria-label={t("Remover @{login}", { login })}
                          className="hover:text-coral transition-colors"
                        >
                          <Icon name="X" size="xs" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Resumo da Reserva */}
            {selectedTime && (
              <div className="bg-lavender/10 border border-lavender/30 rounded-sm p-4 text-xs space-y-2">
                <span className="font-heading font-black text-purple uppercase text-[11px] block">
                  {t("Resumo da Reserva:")}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-ink">
                  <div>
                    <span className="font-mono text-[10px] text-gray uppercase block">{t("Data:")}</span>
                    <strong className="text-xs">{formatLuandaDate(`${selectedDate}T00:00:00`)}</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-gray uppercase block">{t("Horário:")}</span>
                    <strong className="text-xs">{selectedTime} ({durationMin} min)</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-gray uppercase block">{t("Consola:")}</span>
                    <strong className="text-xs text-purple">{t("Atribuída pelo sistema")}</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-gray uppercase block">{t("Jogadores:")}</span>
                    <strong className="text-xs">{t("Tu")} {participants.length > 0 ? `+ ${participants.length}` : ""}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Mensagem de Feedback de Erro ou Sucesso */}
            {formSuccess && (
              <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-sm text-emerald-800 text-xs space-y-2">
                <div className="flex items-center gap-2 font-black uppercase">
                  <Icon name="CheckCircle" size="sm" className="text-emerald-600" />
                  {t("Reserva confirmada com sucesso!")}
                </div>
                <p>
                  {t("Dirige-te à recepção 5 minutos antes do horário e apresenta o teu Passe de Identificação de Cadete com QR Code.")}
                </p>
                {onBookingSuccess && (
                  <button
                    type="button"
                    onClick={onBookingSuccess}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-sm text-[11px] font-bold uppercase hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <span>{t("Ver as Minhas Reservas")}</span>
                    <Icon name="ArrowRight" size="xs" />
                  </button>
                )}
              </div>
            )}

            {formError && (
              <div className="p-4 bg-coral/15 border border-coral/40 rounded-sm text-coral text-xs space-y-2">
                <div className="flex items-center gap-2 font-black uppercase">
                  <Icon name="AlertCircle" size="sm" />
                  {formError}
                </div>

                {failingCriteria.length > 0 && (
                  <div className="pl-6 space-y-1">
                    <span className="font-bold uppercase text-[10px] block">{t("Critérios em falta:")}</span>
                    {failingCriteria.map((c, i) => (
                      <p key={i} className="text-ink">
                        • <strong>{c.article} ({c.label}):</strong> {c.detail}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Botão de Confirmação */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-lavender/20">
              <span className="text-[11px] text-gray">
                {t("Tolerância de comparência: {n} minutos após o início (Art. 5.º-d).", { n: rules.noShowGraceMin })}
              </span>

              <button
                type="submit"
                disabled={isCreating || !selectedTime}
                className="px-6 py-3 bg-purple text-white font-black uppercase text-xs rounded-sm hover:bg-purple-dark transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {isCreating && <Icon name="Loader2" size="xs" className="animate-spin" />}
                {t("Confirmar Reserva")}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
