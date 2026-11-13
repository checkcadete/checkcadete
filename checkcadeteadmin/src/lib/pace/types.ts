import type { PaginationMeta } from "@/lib/http/pagination";

/* Contrato de /pace-compliance — ver docs/guia-frontend-pace.md no backend. */

export type PaceRuleMode = "DRY_RUN" | "ENFORCE";

export interface PaceRule {
  id: string;
  name: string;
  /** Dia do calendário (ler em UTC). */
  cursusStartFrom: string;
  /** Dia do calendário, inclusivo (ler em UTC). */
  cursusStartTo: string;
  /** Suspende quem tiver pace > maxPace. */
  maxPace: number;
  /** Momento (mostrar em hora de Luanda). */
  enforceFrom: string;
  mode: PaceRuleMode;
  active: boolean;
  createdById: string | null;
  confirmedById: string | null;
  confirmedAt: string | null;
  confirmedSuspensionCount: number | null;
  createdAt: string;
  updatedAt: string;
}

export type PaceSource = "WEBHOOK" | "CSV";

export type SkipReason =
  | "NO_RULE"
  | "OTHER_CAMPUS"
  | "EXEMPT"
  | "BLACKHOLED"
  | "CLOSED"
  | "FROZEN"
  | "PACE_NOT_ACTIVATED"
  | "NO_PACE_DATA";

export interface StudentPaceStatus {
  id: string;
  intraId: number | null;
  login: string | null;
  campusId: number | null;
  cursusBeginDate: string | null;
  pace: number | null;
  milestone: number | null;
  deadline: string | null;
  cumulativeFreezeDays: number | null;
  paceActivated: boolean | null;
  isFrozen: boolean;
  blackholeStatus: string | null;
  closedKind: string | null;
  paceSource: PaceSource | null;
  paceUpdatedAt: string | null;
  freezeUpdatedAt: string | null;
  exempt: boolean;
  exemptReason: string | null;
  suspended: boolean;
  suspendedAt: string | null;
  suspendedReason: string | null;
  suspendedByRuleId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PaceAuditAction = "SUSPENDED" | "RESTORED" | "EXEMPTED" | "EXEMPTION_REMOVED";
export type PaceAuditTrigger = "WEBHOOK" | "CSV" | "CRON" | "RULE_CHANGE" | "MANUAL";

export interface PaceAuditLog {
  id: string;
  statusId: string;
  intraId: number | null;
  login: string | null;
  action: PaceAuditAction;
  trigger: PaceAuditTrigger;
  reason: string;
  pace: number | null;
  ruleId: string | null;
  /** null = acção automática. */
  performedById: string | null;
  /** null com performedById preenchido = utilizador apagado. */
  performedBy: { id: string; login: string; displayName: string } | null;
  createdAt: string;
}

export interface EnforcementSummary {
  evaluated: number;
  suspended: number;
  restored: number;
  blockedBySafetyLimit: number;
}

export interface PaceRuleInput {
  name: string;
  /** AAAA-MM-DD */
  cursusStartFrom: string;
  /** AAAA-MM-DD */
  cursusStartTo: string;
  maxPace?: number;
  /** ISO 8601 com fuso (ex.: "2026-11-06T00:00:00+01:00"). */
  enforceFrom: string;
}

export type PaceRuleUpdate = Partial<PaceRuleInput> & { active?: boolean };

export interface PaceRuleActionResponse {
  success: boolean;
  /** Já inclui o aviso quando a reavaliação falhou (enforcement === null). */
  message: string;
  data: PaceRule;
  /**
   * Ausente na criação (nasce em simulação, não há reavaliação). `null` quando a
   * regra foi gravada mas a reavaliação falhou: a avaliação automática de hora a
   * hora aplica-a. Um 409 "avaliação em curso" garante que nada foi alterado.
   */
  enforcement?: EnforcementSummary | null;
}

/** GET /rules/:id — a regra e contagens leves, sem calcular o relatório. */
export interface PaceRuleDetail {
  rule: PaceRule;
  counts: {
    /** Estudantes cuja data de início do cursus está no intervalo da regra. */
    students: number;
    /** Suspensos actualmente por esta regra (recuperam se for desactivada/simulação). */
    suspended: number;
    /** Isentos na turma da regra. */
    exempt: number;
  };
}

/** GET /cohorts — turmas (data de início do cursus) dos dados de pace deste campus. */
export interface PaceCohort {
  /** AAAA-MM-DD */
  date: string;
  students: number;
  /** Regra activa que já cobre a turma, se houver. */
  activeRule: { id: string; name: string; mode: PaceRuleMode } | null;
}

export interface PaceWouldSuspend {
  statusId: string;
  intraId: number | null;
  login: string | null;
  pace: number | null;
  milestone: number | null;
  deadline: string | null;
  paceSource: PaceSource | null;
  paceUpdatedAt: string | null;
  currentlySuspended: boolean;
}

export interface PaceRulePreview {
  rule: PaceRule;
  deadlinePassed: boolean;
  totals: {
    students: number;
    wouldSuspend: number;
    compliant: number;
    /** Transcender: suspensos sempre, à parte desta regra (não contam em wouldSuspend). */
    transcenders?: number;
    skipped: Partial<Record<SkipReason, number>>;
  };
  expectedSuspensions: number;
  oldestPaceData: string | null;
  wouldSuspend: PaceWouldSuspend[];
}

export interface PaceImportResult {
  success: boolean;
  message: string;
  totalRows: number;
  imported: number;
  skippedOtherCampus: number;
  enforcement: EnforcementSummary;
}

/** Corpo do 400 da importação: colunas em falta ou erros por linha. */
export interface PaceImportErrorPayload {
  message?: string;
  requiredColumns?: string[];
  errors?: { line: number; message: string }[];
}

export interface PaceStatusQuery {
  page?: number;
  perPage?: number;
  suspended?: "true" | "false";
  search?: string;
}

export interface PaceAuditQuery {
  page?: number;
  perPage?: number;
  login?: string;
}

export interface PaceListResponse<T> {
  success: boolean;
  data: T[];
  pagination: PaginationMeta & { hasNextPage?: boolean; hasPreviousPage?: boolean };
}

export interface PaceExemptionResponse {
  success: boolean;
  message: string;
  enforcement: EnforcementSummary;
}
