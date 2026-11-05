import { apiClient } from "@/lib/http/client";
import type {
  AssignTicketInput,
  BulkCreateWorkstationsInput,
  CreateClusterInput,
  CreateWorkstationInput,
  PaginatedResult,
  SetMaintenanceInput,
  TicketCommentInput,
  UpdateClusterInput,
  UpdateTicketStatusInput,
  UpdateWorkstationInput,
  WsCluster,
  WsDiscoveredHost,
  WsMutationResult,
  WsOverview,
  WsReportAvailabilityPoint,
  WsReportBacklog,
  WsReportCategories,
  WsReportCluster,
  WsReportHeatmapDay,
  WsReportQuery,
  WsReportStaff,
  WsReportSummary,
  WsReportTimelinePoint,
  WsReportTopWorkstation,
  WsSession,
  WsSyncLocationsResult,
  WsTicket,
  WsTicketStatus,
  WsWorkstation,
  WsWorkstationHistory,
} from "./types";

const BASE = "/workstations/admin";

type ApiEnvelope<T> = { success: boolean; message?: string; data: T };

// Mutações: devolve a mensagem da API (para o toast) junto com os dados
async function mutate<T>(
  path: string,
  options: { method: "POST" | "PATCH" | "PUT"; body?: unknown },
): Promise<WsMutationResult<T>> {
  const res = await apiClient<ApiEnvelope<T>>(path, options);
  return { message: res.message ?? "", data: res.data };
}

function buildQuery(query: object): string {
  const params = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(query) as [string, unknown][]) {
    if (rawValue !== undefined && rawValue !== null && rawValue !== "") {
      let value = rawValue;
      if (key === "perPage" && Number(value) > 100) {
        value = 100;
      }
      params.set(key, String(value));
    }
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}

/* ==========================================================================
   RESUMO / OVERVIEW
   ========================================================================== */

export async function fetchOverview(): Promise<WsOverview> {
  const res = await apiClient<ApiEnvelope<WsOverview>>(`${BASE}/overview`);
  return res.data;
}

/* ==========================================================================
   CLUSTERS
   ========================================================================== */

export async function fetchAdminClusters(): Promise<WsCluster[]> {
  const res = await apiClient<ApiEnvelope<WsCluster[]>>(`${BASE}/clusters`);
  return res.data;
}

export function createCluster(data: CreateClusterInput): Promise<WsMutationResult<WsCluster>> {
  return mutate<WsCluster>(`${BASE}/clusters`, { method: "POST", body: data });
}

export function updateCluster(
  clusterId: string,
  data: UpdateClusterInput,
): Promise<WsMutationResult<WsCluster>> {
  return mutate<WsCluster>(`${BASE}/clusters/${clusterId}`, { method: "PATCH", body: data });
}

/* ==========================================================================
   POSTOS (WORKSTATIONS)
   ========================================================================== */

export async function fetchWorkstations(
  query: {
    clusterId?: string;
    health?: string;
    suspect?: "true" | "false";
    search?: string;
    page?: number;
    perPage?: number;
  } = {},
): Promise<PaginatedResult<WsWorkstation>> {
  return apiClient<PaginatedResult<WsWorkstation>>(`${BASE}/workstations${buildQuery(query)}`);
}

export async function fetchWorkstation(workstationId: string): Promise<WsWorkstation> {
  const res = await apiClient<ApiEnvelope<WsWorkstation>>(`${BASE}/workstations/${workstationId}`);
  return res.data;
}

export function createWorkstation(
  data: CreateWorkstationInput,
): Promise<WsMutationResult<WsWorkstation>> {
  return mutate<WsWorkstation>(`${BASE}/workstations`, { method: "POST", body: data });
}

export function bulkCreateWorkstations(
  data: BulkCreateWorkstationsInput,
): Promise<WsMutationResult<{ created: number; skippedHosts: string[] }>> {
  return mutate<{ created: number; skippedHosts: string[] }>(`${BASE}/workstations/bulk`, {
    method: "POST",
    body: data,
  });
}

/* As mutações dos postos devolvem o posto completo (igual a fetchWorkstation) */

/** Campos ausentes não mudam; null apaga os opcionais (nome, fila, lugar, ...) */
export function updateWorkstation(
  workstationId: string,
  data: UpdateWorkstationInput,
): Promise<WsMutationResult<WsWorkstation>> {
  return mutate<WsWorkstation>(`${BASE}/workstations/${workstationId}`, {
    method: "PATCH",
    body: data,
  });
}

export function setWorkstationMaintenance(
  workstationId: string,
  data: SetMaintenanceInput,
): Promise<WsMutationResult<WsWorkstation>> {
  return mutate<WsWorkstation>(`${BASE}/workstations/${workstationId}/maintenance`, {
    method: "PUT",
    body: data,
  });
}

export function regenerateWorkstationQr(
  workstationId: string,
): Promise<WsMutationResult<WsWorkstation>> {
  return mutate<WsWorkstation>(`${BASE}/workstations/${workstationId}/qr`, { method: "POST" });
}

export async function fetchWorkstationHistory(
  workstationId: string,
  query: { page?: number; perPage?: number } = {},
): Promise<WsWorkstationHistory> {
  return apiClient<WsWorkstationHistory>(
    `${BASE}/workstations/${workstationId}/history${buildQuery(query)}`,
  );
}

export async function fetchWorkstationSessions(
  workstationId: string,
  query: { page?: number; perPage?: number } = {},
): Promise<PaginatedResult<WsSession>> {
  return apiClient<PaginatedResult<WsSession>>(
    `${BASE}/workstations/${workstationId}/sessions${buildQuery(query)}`,
  );
}

export function dismissSuspect(workstationId: string): Promise<WsMutationResult<WsWorkstation>> {
  return mutate<WsWorkstation>(`${BASE}/workstations/${workstationId}/suspect/dismiss`, {
    method: "POST",
  });
}

/* ==========================================================================
   DESCOBERTA & SINC DA INTRA
   ========================================================================== */

export async function fetchDiscoveredHosts(): Promise<WsDiscoveredHost[]> {
  const res = await apiClient<ApiEnvelope<WsDiscoveredHost[]>>(`${BASE}/discovered-hosts`);
  return res.data;
}

export function importDiscovered(
  clusterId: string,
): Promise<WsMutationResult<{ created: number; hosts: string[] }>> {
  return mutate<{ created: number; hosts: string[] }>(
    `${BASE}/clusters/${clusterId}/import-discovered`,
    { method: "POST" },
  );
}

export async function syncLocations(): Promise<WsSyncLocationsResult> {
  const res = await apiClient<ApiEnvelope<WsSyncLocationsResult>>(`${BASE}/locations/sync`, {
    method: "POST",
  });
  return res.data;
}

/* ==========================================================================
   TICKETS (FILA DE ATENDIMENTO)
   ========================================================================== */

export async function fetchStaffTickets(
  query: {
    status?: WsTicketStatus;
    active?: "true" | "false";
    clusterId?: string;
    workstationId?: string;
    category?: string;
    impact?: string;
    assigned?: "me" | "none";
    sort?: "priority" | "oldest" | "newest";
    page?: number;
    perPage?: number;
  } = {},
): Promise<PaginatedResult<WsTicket>> {
  return apiClient<PaginatedResult<WsTicket>>(`${BASE}/tickets${buildQuery(query)}`);
}

export async function fetchTicket(ticketId: string): Promise<WsTicket> {
  const res = await apiClient<ApiEnvelope<WsTicket>>(`${BASE}/tickets/${ticketId}`);
  return res.data;
}

/* As mutações dos tickets devolvem o ticket completo (igual a fetchTicket) */

export function updateTicketStatus(
  ticketId: string,
  data: UpdateTicketStatusInput,
): Promise<WsMutationResult<WsTicket>> {
  return mutate<WsTicket>(`${BASE}/tickets/${ticketId}/status`, { method: "PATCH", body: data });
}

export function assignTicket(
  ticketId: string,
  data: AssignTicketInput,
): Promise<WsMutationResult<WsTicket>> {
  return mutate<WsTicket>(`${BASE}/tickets/${ticketId}/assign`, { method: "POST", body: data });
}

export function commentTicket(
  ticketId: string,
  data: TicketCommentInput,
): Promise<WsMutationResult<WsTicket>> {
  return mutate<WsTicket>(`${BASE}/tickets/${ticketId}/comments`, {
    method: "POST",
    body: data,
  });
}

/* ==========================================================================
   RELATÓRIOS (período por defeito na API: últimos 30 dias)
   ========================================================================== */

export async function fetchReportSummary(query: WsReportQuery = {}): Promise<WsReportSummary> {
  const res = await apiClient<ApiEnvelope<WsReportSummary>>(
    `${BASE}/reports/summary${buildQuery(query)}`,
  );
  return res.data;
}

/** Um ponto por dia do período (dias sem tickets vêm a 0) */
export async function fetchReportTimeline(
  query: WsReportQuery = {},
): Promise<WsReportTimelinePoint[]> {
  const res = await apiClient<ApiEnvelope<WsReportTimelinePoint[]>>(
    `${BASE}/reports/timeline${buildQuery(query)}`,
  );
  return res.data;
}

/** Um ponto por dia do período, a partir das fotografias horárias dos clusters */
export async function fetchReportAvailability(
  query: WsReportQuery = {},
): Promise<WsReportAvailabilityPoint[]> {
  const res = await apiClient<ApiEnvelope<WsReportAvailabilityPoint[]>>(
    `${BASE}/reports/availability${buildQuery(query)}`,
  );
  return res.data;
}

/** Ocupação média por dia da semana e hora (7 × 24) */
export async function fetchReportOccupancyHeatmap(
  query: WsReportQuery = {},
): Promise<WsReportHeatmapDay[]> {
  const res = await apiClient<ApiEnvelope<WsReportHeatmapDay[]>>(
    `${BASE}/reports/occupancy-heatmap${buildQuery(query)}`,
  );
  return res.data;
}

export async function fetchReportCategories(
  query: WsReportQuery = {},
): Promise<WsReportCategories> {
  const res = await apiClient<ApiEnvelope<WsReportCategories>>(
    `${BASE}/reports/categories${buildQuery(query)}`,
  );
  return res.data;
}

export async function fetchTopWorkstations(
  query: WsReportQuery & { limit?: number } = {},
): Promise<WsReportTopWorkstation[]> {
  const res = await apiClient<ApiEnvelope<WsReportTopWorkstation[]>>(
    `${BASE}/reports/top-workstations${buildQuery(query)}`,
  );
  return res.data;
}

/** clusterId é ignorado pela API (compara todos os clusters activos) */
export async function fetchReportClusters(
  query: Omit<WsReportQuery, "clusterId"> = {},
): Promise<WsReportCluster[]> {
  const res = await apiClient<ApiEnvelope<WsReportCluster[]>>(
    `${BASE}/reports/clusters${buildQuery(query)}`,
  );
  return res.data;
}

export async function fetchReportStaff(query: WsReportQuery = {}): Promise<WsReportStaff[]> {
  const res = await apiClient<ApiEnvelope<WsReportStaff[]>>(
    `${BASE}/reports/staff${buildQuery(query)}`,
  );
  return res.data;
}

/** Tickets em aberto agora (from/to são ignorados pela API) */
export async function fetchReportBacklog(
  query: { clusterId?: string } = {},
): Promise<WsReportBacklog> {
  const res = await apiClient<ApiEnvelope<WsReportBacklog>>(
    `${BASE}/reports/backlog${buildQuery(query)}`,
  );
  return res.data;
}

export async function downloadTicketsCsv(query: WsReportQuery = {}): Promise<Blob> {
  return apiClient<Blob>(`${BASE}/reports/tickets.csv${buildQuery(query)}`, {
    responseType: "blob",
  });
}
