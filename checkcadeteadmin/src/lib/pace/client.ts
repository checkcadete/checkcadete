import { apiClient } from "@/lib/http/client";
import { ApiError } from "@/lib/http/errors";
import type {
  EnforcementSummary,
  PaceAuditLog,
  PaceCohort,
  PaceAuditQuery,
  PaceExemptionResponse,
  PaceImportErrorPayload,
  PaceImportResult,
  PaceListResponse,
  PaceRule,
  PaceRuleActionResponse,
  PaceRuleDetail,
  PaceRuleInput,
  PaceRulePreview,
  PaceRuleUpdate,
  PaceStatusQuery,
  StudentPaceStatus,
} from "./types";

const BASE = "/pace-compliance";

function buildQuery(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : "";
}

/* ==========================================================================
   REGRAS
   ========================================================================== */

/** Activas primeiro, depois pela data de início mais recente. */
export async function fetchPaceRules(): Promise<PaceRule[]> {
  const res = await apiClient<{ data: PaceRule[] }>(`${BASE}/rules`);
  return res.data;
}

/** A regra e contagens leves (estudantes, suspensos por ela, isentos), sem calcular o relatório. */
export async function fetchPaceRule(ruleId: string): Promise<PaceRuleDetail> {
  const res = await apiClient<{ data: PaceRuleDetail }>(`${BASE}/rules/${ruleId}`);
  return res.data;
}

/** Turmas presentes nos dados de pace, da mais recente para a mais antiga. */
export async function fetchPaceCohorts(): Promise<PaceCohort[]> {
  const res = await apiClient<{ data: PaceCohort[] }>(`${BASE}/cohorts`);
  return res.data;
}

/** A regra nasce sempre em simulação (DRY_RUN). 409 se sobrepuser uma activa. */
export function createPaceRule(input: PaceRuleInput): Promise<PaceRuleActionResponse> {
  return apiClient<PaceRuleActionResponse>(`${BASE}/rules`, { method: "POST", body: input });
}

/**
 * Em ENFORCE só aceita `{ active: false }` (409 para o resto). Desactivar
 * levanta as suspensões da regra; reactivar deixa-a em DRY_RUN.
 *
 * Alterar, activar e voltar à simulação: um 409 "avaliação em curso" garante
 * que nada foi alterado; `enforcement: null` significa regra gravada mas
 * reavaliação falhada (ver `PaceRuleActionResponse`).
 */
export function updatePaceRule(
  ruleId: string,
  update: PaceRuleUpdate,
): Promise<PaceRuleActionResponse> {
  return apiClient<PaceRuleActionResponse>(`${BASE}/rules/${ruleId}`, {
    method: "PATCH",
    body: update,
  });
}

export async function fetchPaceRulePreview(ruleId: string): Promise<PaceRulePreview> {
  const res = await apiClient<{ data: PaceRulePreview }>(`${BASE}/rules/${ruleId}/preview`);
  return res.data;
}

/**
 * 409 com `expectedSuspensions` se os dados mudaram desde o relatório — ver
 * `readExpectedSuspensionsConflict`. Nunca reenviar com o número novo sem o
 * staff o voltar a confirmar.
 */
export function enforcePaceRule(
  ruleId: string,
  expectedSuspensions: number,
): Promise<PaceRuleActionResponse> {
  return apiClient<PaceRuleActionResponse>(`${BASE}/rules/${ruleId}/enforce`, {
    method: "POST",
    body: { expectedSuspensions },
  });
}

/** Levanta todas as suspensões da regra. */
export function setPaceRuleDryRun(ruleId: string): Promise<PaceRuleActionResponse> {
  return apiClient<PaceRuleActionResponse>(`${BASE}/rules/${ruleId}/dry-run`, { method: "POST" });
}

/** Devolve o resumo directamente (sem envelope). 409 se já houver uma a correr. */
export function evaluatePaceNow(): Promise<EnforcementSummary> {
  return apiClient<EnforcementSummary>(`${BASE}/evaluate`, { method: "POST" });
}

/** Número actual devolvido no 409 do enforce, ou null se o erro for outro. */
export function readExpectedSuspensionsConflict(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const value = (error.payload as { expectedSuspensions?: unknown } | null)?.expectedSuspensions;
  return typeof value === "number" ? value : null;
}

/* ==========================================================================
   DADOS
   ========================================================================== */

/** Se alguma linha tiver erros, nada é importado (400). */
export function importPaceCsv(file: File): Promise<PaceImportResult> {
  const form = new FormData();
  form.append("file", file);
  return apiClient<PaceImportResult>(`${BASE}/import`, { method: "POST", body: form });
}

/** Corpo detalhado do 400 da importação, ou null se o erro for outro. */
export function readImportError(error: unknown): PaceImportErrorPayload | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  const payload = (error.payload ?? {}) as PaceImportErrorPayload;
  return {
    message: error.message,
    requiredColumns: Array.isArray(payload.requiredColumns) ? payload.requiredColumns : undefined,
    errors: Array.isArray(payload.errors) ? payload.errors : undefined,
  };
}

/** Suspensos primeiro, depois por login. */
export function fetchPaceStudents(
  query: PaceStatusQuery = {},
): Promise<PaceListResponse<StudentPaceStatus>> {
  return apiClient<PaceListResponse<StudentPaceStatus>>(`${BASE}/students${buildQuery(query)}`);
}

/** `reason` é obrigatório ao isentar. A resposta não traz o estudante. */
export function setPaceExemption(
  statusId: string,
  exempt: boolean,
  reason?: string,
): Promise<PaceExemptionResponse> {
  return apiClient<PaceExemptionResponse>(`${BASE}/students/${statusId}/exemption`, {
    method: "PATCH",
    body: { exempt, ...(reason?.trim() ? { reason: reason.trim() } : {}) },
  });
}

/** Do mais recente para o mais antigo. `login` é filtro exacto. */
export function fetchPaceAudit(
  query: PaceAuditQuery = {},
): Promise<PaceListResponse<PaceAuditLog>> {
  return apiClient<PaceListResponse<PaceAuditLog>>(`${BASE}/audit${buildQuery(query)}`);
}
