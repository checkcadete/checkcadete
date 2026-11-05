import { apiClient } from "@/lib/http/client";
import type {
  CancelReservationInput,
  CheckOutInput,
  CreateBlackoutInput,
  CreateConsoleInput,
  CreateGameInput,
  CreateIncidentInput,
  CreateSanctionInput,
  ExtendInput,
  IntraProjectItem,
  PaginatedResult,
  PsAuditLog,
  PsBlackout,
  PsConsole,
  PsDashboard,
  PsEligibility,
  PsGame,
  PsIncident,
  PsOverride,
  PsSettings,
  PsStaffReport,
  PsStaffReservation,
  PsStaffReservationDetail,
  PsUserSummary,
  PsSanction,
  ReturnInput,
  RevokeSanctionInput,
  SetOverrideInput,
  UpdateConsoleInput,
  UpdateGameInput,
  UpdateIncidentInput,
  UpdateReportInput,
  UpdateSettingsInput,
} from "./types";

const BASE = "/playstation/admin";

function buildQuery(query: Record<string, string | number | boolean | undefined | null>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}

/* ==========================================================================
   RECEPÇÃO & VISÃO DO DIA
   ========================================================================== */

export async function fetchDashboard(): Promise<PsDashboard> {
  const res = await apiClient<{ success: boolean; data: PsDashboard }>(`${BASE}/dashboard`);
  return res.data;
}

export async function fetchStaffReservations(
  query: {
    date?: string;
    status?: string;
    login?: string;
    page?: number;
    perPage?: number;
  } = {},
): Promise<PaginatedResult<PsStaffReservation>> {
  return apiClient<PaginatedResult<PsStaffReservation>>(`${BASE}/reservations${buildQuery(query)}`);
}

export async function fetchStaffReservation(
  reservationId: string,
): Promise<PsStaffReservationDetail> {
  const res = await apiClient<{ success: boolean; data: PsStaffReservationDetail }>(
    `${BASE}/reservations/${reservationId}`,
  );
  return res.data;
}

export async function checkOutReservation(
  reservationId: string,
  body: CheckOutInput,
): Promise<{ success: boolean; message: string; data: PsStaffReservation }> {
  return apiClient<{ success: boolean; message: string; data: PsStaffReservation }>(
    `${BASE}/reservations/${reservationId}/check-out`,
    {
      method: "POST",
      body,
    },
  );
}

export async function returnReservation(
  reservationId: string,
  body: ReturnInput,
): Promise<{
  success: boolean;
  message: string;
  data: PsStaffReservation;
  incident?: PsIncident | null;
}> {
  return apiClient<{
    success: boolean;
    message: string;
    data: PsStaffReservation;
    incident?: PsIncident | null;
  }>(`${BASE}/reservations/${reservationId}/return`, {
    method: "POST",
    body,
  });
}

export async function extendReservation(
  reservationId: string,
  body: ExtendInput,
): Promise<{ success: boolean; message: string; data: PsStaffReservation }> {
  return apiClient<{ success: boolean; message: string; data: PsStaffReservation }>(
    `${BASE}/reservations/${reservationId}/extend`,
    {
      method: "POST",
      body,
    },
  );
}

export async function cancelStaffReservation(
  reservationId: string,
  body?: CancelReservationInput,
): Promise<{ success: boolean; message: string; data: PsStaffReservation }> {
  return apiClient<{ success: boolean; message: string; data: PsStaffReservation }>(
    `${BASE}/reservations/${reservationId}/cancel`,
    {
      method: "POST",
      body: body || {},
    },
  );
}

export async function noShowReservation(
  reservationId: string,
): Promise<{ success: boolean; message: string; data: PsStaffReservation }> {
  return apiClient<{ success: boolean; message: string; data: PsStaffReservation }>(
    `${BASE}/reservations/${reservationId}/no-show`,
    {
      method: "POST",
    },
  );
}

/* ==========================================================================
   CADETES, ELEGIBILIDADE E EXCEPÇÕES
   ========================================================================== */

export async function fetchStudentEligibility(
  login: string,
  refresh: boolean = false,
): Promise<{ user: PsUserSummary } & PsEligibility> {
  const res = await apiClient<{
    success: boolean;
    data: { user: PsUserSummary } & PsEligibility;
  }>(
    `${BASE}/students/${login}/eligibility${buildQuery({ refresh: refresh ? "true" : undefined })}`,
  );
  return res.data;
}

/** Excepção em vigor do cadete; null se não existir ou já tiver expirado. */
export async function fetchStudentOverride(login: string): Promise<PsOverride | null> {
  const res = await apiClient<{ success: boolean; data: PsOverride | null }>(
    `${BASE}/students/${login}/override`,
  );
  return res.data;
}

export async function setStudentOverride(
  login: string,
  body: SetOverrideInput,
): Promise<{
  success: boolean;
  message: string;
  data: PsOverride & { cancelledReservations: number };
}> {
  return apiClient<{
    success: boolean;
    message: string;
    data: PsOverride & { cancelledReservations: number };
  }>(`${BASE}/students/${login}/override`, {
    method: "PUT",
    body,
  });
}

export async function removeStudentOverride(
  login: string,
): Promise<{ success: boolean; message: string }> {
  return apiClient<{ success: boolean; message: string }>(`${BASE}/students/${login}/override`, {
    method: "DELETE",
  });
}

export async function fetchStudentIntraProjects(login: string): Promise<IntraProjectItem[]> {
  const res = await apiClient<{ success: boolean; data: IntraProjectItem[] }>(
    `${BASE}/students/${login}/intra-projects`,
  );
  return res.data;
}

export async function fetchCursusProjects(): Promise<IntraProjectItem[]> {
  const res = await apiClient<{ success: boolean; data: IntraProjectItem[] }>(
    `${BASE}/intra/cursus-projects`,
  );
  return res.data;
}

/* ==========================================================================
   CATÁLOGO: CONSOLAS, JOGOS E PERÍODOS BLOQUEADOS
   ========================================================================== */

export async function fetchConsoles(): Promise<PsConsole[]> {
  const res = await apiClient<{ success: boolean; data: PsConsole[] }>(`${BASE}/consoles`);
  return res.data;
}

export async function createConsole(body: CreateConsoleInput): Promise<PsConsole> {
  const res = await apiClient<{ success: boolean; data: PsConsole }>(`${BASE}/consoles`, {
    method: "POST",
    body,
  });
  return res.data;
}

export async function updateConsole(
  id: string,
  body: UpdateConsoleInput,
): Promise<PsConsole & { cancelledReservations: number }> {
  const res = await apiClient<{
    success: boolean;
    data: PsConsole & { cancelledReservations: number };
  }>(`${BASE}/consoles/${id}`, {
    method: "PATCH",
    body,
  });
  return res.data;
}

export async function fetchGames(): Promise<PsGame[]> {
  const res = await apiClient<{ success: boolean; data: PsGame[] }>(`${BASE}/games`);
  return res.data;
}

export async function createGame(body: CreateGameInput): Promise<PsGame> {
  const res = await apiClient<{ success: boolean; data: PsGame }>(`${BASE}/games`, {
    method: "POST",
    body,
  });
  return res.data;
}

export async function updateGame(id: string, body: UpdateGameInput): Promise<PsGame> {
  const res = await apiClient<{ success: boolean; data: PsGame }>(`${BASE}/games/${id}`, {
    method: "PATCH",
    body,
  });
  return res.data;
}

export async function fetchBlackouts(): Promise<PsBlackout[]> {
  const res = await apiClient<{ success: boolean; data: PsBlackout[] }>(`${BASE}/blackouts`);
  return res.data;
}

export async function createBlackout(
  body: CreateBlackoutInput,
): Promise<PsBlackout & { cancelledReservations: number }> {
  const res = await apiClient<{
    success: boolean;
    data: PsBlackout & { cancelledReservations: number };
  }>(`${BASE}/blackouts`, {
    method: "POST",
    body,
  });
  return res.data;
}

export async function deleteBlackout(id: string): Promise<void> {
  await apiClient<void>(`${BASE}/blackouts/${id}`, {
    method: "DELETE",
  });
}

/* ==========================================================================
   DISCIPLINA: DENÚNCIAS, MEDIDAS E INCIDENTES
   ========================================================================== */

export async function fetchReports(
  query: {
    status?: string;
    page?: number;
    perPage?: number;
  } = {},
): Promise<PaginatedResult<PsStaffReport>> {
  return apiClient<PaginatedResult<PsStaffReport>>(`${BASE}/reports${buildQuery(query)}`);
}

export async function updateReport(
  id: string,
  body: UpdateReportInput,
): Promise<{ success: boolean; message: string; data: PsStaffReport }> {
  return apiClient<{ success: boolean; message: string; data: PsStaffReport }>(
    `${BASE}/reports/${id}`,
    {
      method: "PATCH",
      body,
    },
  );
}

export async function fetchSanctions(
  query: {
    login?: string;
    // true = só em vigor; false = só fora de vigor (terminadas, revogadas ou por começar)
    inForce?: boolean;
    page?: number;
    perPage?: number;
  } = {},
): Promise<PaginatedResult<PsSanction>> {
  return apiClient<PaginatedResult<PsSanction>>(`${BASE}/sanctions${buildQuery(query)}`);
}

export async function createSanction(body: CreateSanctionInput): Promise<{
  success: boolean;
  message: string;
  data: PsSanction & { user: PsUserSummary; cancelledReservations: number };
}> {
  return apiClient<{
    success: boolean;
    message: string;
    data: PsSanction & { user: PsUserSummary; cancelledReservations: number };
  }>(`${BASE}/sanctions`, {
    method: "POST",
    body,
  });
}

export async function revokeSanction(
  id: string,
  body: RevokeSanctionInput,
): Promise<{ success: boolean; message: string; data: PsSanction }> {
  return apiClient<{ success: boolean; message: string; data: PsSanction }>(
    `${BASE}/sanctions/${id}/revoke`,
    {
      method: "POST",
      body,
    },
  );
}

export async function fetchIncidents(
  query: {
    status?: string;
    page?: number;
    perPage?: number;
  } = {},
): Promise<PaginatedResult<PsIncident>> {
  return apiClient<PaginatedResult<PsIncident>>(`${BASE}/incidents${buildQuery(query)}`);
}

export async function createIncident(
  body: CreateIncidentInput,
): Promise<{ success: boolean; message: string; data: PsIncident }> {
  return apiClient<{ success: boolean; message: string; data: PsIncident }>(`${BASE}/incidents`, {
    method: "POST",
    body,
  });
}

export async function updateIncident(
  id: string,
  body: UpdateIncidentInput,
): Promise<{ success: boolean; message: string; data: PsIncident }> {
  return apiClient<{ success: boolean; message: string; data: PsIncident }>(
    `${BASE}/incidents/${id}`,
    {
      method: "PATCH",
      body,
    },
  );
}

/* ==========================================================================
   CONFIGURAÇÃO & AUDITORIA
   ========================================================================== */

export async function fetchSettings(): Promise<PsSettings> {
  const res = await apiClient<{ success: boolean; data: PsSettings }>(`${BASE}/settings`);
  return res.data;
}

// Cache curta da configuração, partilhada pelos ecrãs que só precisam de a ler
// (fuso horário, granularidade e limite de prolongamento)
const SETTINGS_CACHE_TTL_MS = 5 * 60_000;
let settingsCache: { promise: Promise<PsSettings>; at: number } | null = null;

export function fetchSettingsCached(): Promise<PsSettings> {
  if (settingsCache && Date.now() - settingsCache.at <= SETTINGS_CACHE_TTL_MS) {
    return settingsCache.promise;
  }
  const promise = fetchSettings();
  settingsCache = { promise, at: Date.now() };
  // Um erro não fica em cache: a próxima leitura tenta outra vez
  promise.catch(() => {
    if (settingsCache?.promise === promise) settingsCache = null;
  });
  return promise;
}

export async function updateSettings(body: UpdateSettingsInput): Promise<PsSettings> {
  const res = await apiClient<{ success: boolean; data: PsSettings }>(`${BASE}/settings`, {
    method: "PATCH",
    body,
  });
  settingsCache = { promise: Promise.resolve(res.data), at: Date.now() };
  return res.data;
}

export async function fetchAuditLog(
  query: {
    entityType?: string;
    entityId?: string;
    page?: number;
    perPage?: number;
  } = {},
): Promise<PaginatedResult<PsAuditLog>> {
  return apiClient<PaginatedResult<PsAuditLog>>(`${BASE}/audit${buildQuery(query)}`);
}
