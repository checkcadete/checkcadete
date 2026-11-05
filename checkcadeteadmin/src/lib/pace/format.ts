import type {
  EnforcementSummary,
  PaceAuditAction,
  PaceAuditLog,
  PaceAuditTrigger,
  PaceRule,
  PaceRuleMode,
  PaceSource,
  SkipReason,
} from "./types";

/* ==========================================================================
   LABELS
   ========================================================================== */

export const RULE_MODE_LABEL: Record<PaceRuleMode, string> = {
  DRY_RUN: "Simulação",
  ENFORCE: "Activa",
};

export const SKIP_REASON_LABEL: Record<SkipReason, string> = {
  NO_RULE: "Sem regra activa",
  OTHER_CAMPUS: "Outro campus",
  EXEMPT: "Isento pelo staff",
  BLACKHOLED: "Em blackhole",
  CLOSED: "Conta fechada",
  FROZEN: "Em freeze",
  PACE_NOT_ACTIVATED: "Pace não activado",
  NO_PACE_DATA: "Sem dados de pace",
};

export const AUDIT_ACTION_LABEL: Record<PaceAuditAction, string> = {
  SUSPENDED: "Suspenso",
  RESTORED: "Reposto",
  EXEMPTED: "Isento",
  EXEMPTION_REMOVED: "Isenção removida",
};

export const AUDIT_TRIGGER_LABEL: Record<PaceAuditTrigger, string> = {
  WEBHOOK: "Aviso da Intra",
  CSV: "Importação de CSV",
  CRON: "Verificação automática",
  RULE_CHANGE: "Alteração de regra",
  MANUAL: "Acção manual",
};

export const PACE_SOURCE_LABEL: Record<PaceSource, string> = {
  WEBHOOK: "Aviso da Intra",
  CSV: "CSV do SMT",
};

export const BLACKHOLE_STATUS_LABEL: Record<string, string> = {
  still_running: "Activo",
  blackholed: "Blackhole",
};

/** Colunas que o SMT tem de exportar para a importação ser aceite. */
export const SMT_REQUIRED_COLUMNS = [
  "login",
  "blackhole_status",
  "closed",
  "campus_name",
  "start_cursus",
  "pace",
  "milestone",
  "deadline",
];

/* ==========================================================================
   DATAS
   ==========================================================================
   Há dois tipos de data na API e misturá-los mostra o dia errado:
   - dias do calendário (cursusStart*, cursusBeginDate, deadline) chegam como
     meia-noite UTC e lêem-se em UTC;
   - momentos (enforceFrom, *At, oldestPaceData) mostram-se em hora de Luanda,
     seja qual for o fuso do computador. Luanda é UTC+01:00 todo o ano. */

const LUANDA_TZ = "Africa/Luanda";
const LUANDA_OFFSET = "+01:00";

/** "2025-06-09T00:00:00.000Z" → "09/06/2025". */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  return iso.slice(0, 10).split("-").reverse().join("/");
}

/** "2026-11-05T23:00:00.000Z" → "06/11/2026, 00:00". */
export function formatLuanda(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LUANDA_TZ,
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

/** Valor de um <input type="date"> a partir de um dia do calendário. */
export function dayInputValue(iso: string): string {
  return iso.slice(0, 10);
}

/** Data e hora de Luanda de um momento, para preencher os pickers. */
export function luandaInputParts(iso: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LUANDA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  // Alguns motores devolvem "24" para a meia-noite com hour12: false.
  const hour = get("hour") === "24" ? "00" : get("hour");
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${hour}:${get("minute")}` };
}

/** Junta os pickers num enforceFrom com o fuso de Luanda explícito. */
export function toEnforceFrom(date: string, time: string): string {
  return `${date}T${time || "00:00"}:00${LUANDA_OFFSET}`;
}

/** Dia seguinte de um AAAA-MM-DD ("até ao fim do dia D" = D+1 às 00:00). */
export function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** "2025-06-09" → "9 de junho de 2025" (sem ambiguidade dia/mês). */
export function formatLongDay(date: string): string {
  if (!date) return "";
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

/** Data de hoje (AAAA-MM-DD) em Luanda. */
export function todayLuanda(): string {
  return luandaInputParts(new Date().toISOString()).date;
}

/** Dados com mais de 3 dias já não servem para decidir uma activação. */
export function isStale(iso: string | null | undefined, days = 3): boolean {
  if (!iso) return true;
  return Date.now() - new Date(iso).getTime() > days * 24 * 60 * 60 * 1000;
}

/* ==========================================================================
   REGRAS
   ========================================================================== */

export type RuleState = "DISABLED" | "DRY_RUN" | "WAITING" | "ENFORCED";

export function ruleState(rule: PaceRule): RuleState {
  if (!rule.active) return "DISABLED";
  if (rule.mode === "DRY_RUN") return "DRY_RUN";
  return new Date(rule.enforceFrom).getTime() > Date.now() ? "WAITING" : "ENFORCED";
}

export const RULE_STATE_LABEL: Record<RuleState, string> = {
  DISABLED: "Desactivada",
  DRY_RUN: "Simulação",
  WAITING: "Activa: aguarda o prazo",
  ENFORCED: "Em vigor",
};

/** "09/06/2025" ou "09/06/2025 – 15/06/2025". */
export function formatCohort(rule: Pick<PaceRule, "cursusStartFrom" | "cursusStartTo">): string {
  const from = formatDay(rule.cursusStartFrom);
  const to = formatDay(rule.cursusStartTo);
  return from === to ? from : `${from} – ${to}`;
}

export function studentLabel(row: { login: string | null; intraId: number | null }): string {
  return row.login ?? (row.intraId !== null ? `#${row.intraId}` : "—");
}

/* ==========================================================================
   RESUMOS
   ========================================================================== */

/** "2 suspenso(s), 1 reposto(s)." — ou que nada mudou. */
export function describeEnforcement(summary: EnforcementSummary | null | undefined): string {
  if (!summary) return "";
  const parts: string[] = [];
  if (summary.suspended > 0) parts.push(`${summary.suspended} suspenso(s)`);
  if (summary.restored > 0) parts.push(`${summary.restored} reposto(s)`);
  return parts.length ? `${parts.join(", ")}.` : "Nenhuma suspensão alterada.";
}

/**
 * A regra foi gravada mas a reavaliação falhou (`enforcement: null`): o toast
 * deve ser um aviso com a `message` do backend, que já explica o que fazer.
 */
export function evaluationFailed(result: { enforcement?: EnforcementSummary | null }): boolean {
  return result.enforcement === null;
}

export function performedByLabel(log: PaceAuditLog): string {
  if (log.performedById === null) return "Automático";
  return log.performedBy?.displayName ?? "Staff (removido)";
}
