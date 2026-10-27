"use client";

import React from "react";
import { Icon } from "@/components/common/Icon";
import { usePaceStatus } from "@/shared/hooks/usePaceStatus";

/* Momentos mostram-se sempre em hora de Luanda, seja qual for o fuso do telemóvel. */
const LUANDA_TZ = "Africa/Luanda";

const formatLuandaDay = (date: Date) =>
  new Intl.DateTimeFormat("pt-PT", { timeZone: LUANDA_TZ, dateStyle: "short" }).format(date);

const formatLuanda = (iso: string) =>
  new Intl.DateTimeFormat("pt-PT", {
    timeZone: LUANDA_TZ,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));

/**
 * "até ao fim do dia 05/11/2026" quando o prazo é à meia-noite (é assim que o
 * staff marca o fim de um dia); caso contrário "até 06/11/2026, 14:00".
 */
function describeDeadline(iso: string): string {
  const date = new Date(iso);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: LUANDA_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  if (time === "00:00" || time === "24:00") {
    return `até ao fim do dia ${formatLuandaDay(new Date(date.getTime() - 60_000))}`;
  }
  return `até ${formatLuanda(iso)}`;
}

/**
 * Aviso de pace no ecrã inicial: vermelho quando os benefícios (refeições e
 * eventos) estão suspensos, laranja quando o estudante está acima do pace mas
 * ainda não foi suspenso. Nos restantes casos não mostra nada.
 */
export const PaceBanner: React.FC = () => {
  const { paceStatus } = usePaceStatus();

  if (!paceStatus?.tracked) return null;

  const { situation, rule, pace, suspendedReason, suspendedAt, dataUpdatedAt, deadlinePending } =
    paceStatus;
  const updated = dataUpdatedAt ? (
    <p className="mt-2 text-[11px] opacity-70">Dados de {formatLuanda(dataUpdatedAt)}</p>
  ) : null;

  if (situation === "SUSPENDED") {
    return (
      <div
        role="alert"
        className="flex items-start gap-4 rounded-sm border-l-4 border-l-red-600 bg-red-50 p-5 text-red-900 shadow-sm"
      >
        <div className="rounded-full bg-red-600/10 p-2.5 text-red-600">
          <Icon name="ShieldAlert" size="lg" />
        </div>
        <div className="text-sm leading-relaxed">
          <h2 className="font-heading text-base font-black uppercase">
            Os teus benefícios estão suspensos.
          </h2>
          {suspendedReason && <p className="mt-1 font-bold">{suspendedReason}</p>}
          <p className="mt-1">
            {suspendedAt && <>Desde {formatLuanda(suspendedAt)}. </>}
            Os benefícios voltam automaticamente quando cumprires o pace
            {rule ? ` ${rule.maxPace}` : ""}.
          </p>
          {updated}
        </div>
      </div>
    );
  }

  if (situation === "AT_RISK" && rule) {
    return (
      <div
        role="status"
        className="flex items-start gap-4 rounded-sm border-l-4 border-l-orange-500 bg-orange-50 p-5 text-orange-950 shadow-sm"
      >
        <div className="rounded-full bg-orange-500/10 p-2.5 text-orange-600">
          <Icon name="Gauge" size="lg" />
        </div>
        <div className="text-sm leading-relaxed">
          <h2 className="font-heading text-base font-black uppercase">
            Atenção: estás acima do Pace {rule.maxPace}.
          </h2>
          {/* A regra pode estar em simulação depois do prazo: aí não se promete data. */}
          {deadlinePending ? (
            <p className="mt-1">
              O teu pace actual é <strong>{pace ?? "—"}</strong>. Se não cumprires{" "}
              {describeDeadline(rule.enforceFrom)} (hora de Luanda), perdes o acesso aos
              benefícios (refeições).
            </p>
          ) : (
            <p className="mt-1">
              O teu pace actual é <strong>{pace ?? "—"}</strong>. Os teus benefícios podem ser
              suspensos.
            </p>
          )}
          {updated}
        </div>
      </div>
    );
  }

  if (situation === "COMPLIANT" && pace !== null && pace !== undefined) {
    return (
      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
        <Icon name="CheckCircle2" size="sm" />
        Pace {pace}: em dia
      </div>
    );
  }

  return null;
};
