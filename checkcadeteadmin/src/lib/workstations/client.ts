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
  WsOverview,
  WsReportBacklog,
  WsReportSummary,
  WsReportTopWorkstation,
  WsSyncLocationsResult,
  WsTicket,
  WsWorkstation,
} from "./types";

const BASE = "/workstations/admin";

function buildQuery(query: Record<string, string | number | boolean | undefined | null>): string {
  const params = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(query)) {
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
  const res = await apiClient<{ success: boolean; data: WsOverview }>(`${BASE}/overview`);
  return res.data;
}

/* ==========================================================================
   CLUSTERS
   ========================================================================== */

export async function fetchAdminClusters(): Promise<WsCluster[]> {
  const res = await apiClient<{ success: boolean; data: WsCluster[] }>(`${BASE}/clusters`);
  return res.data;
}

export async function createCluster(data: CreateClusterInput): Promise<WsCluster> {
  const res = await apiClient<{ success: boolean; data: WsCluster }>(`${BASE}/clusters`, {
    method: "POST",
    body: data,
  });
  return res.data;
}

export async function updateCluster(
  clusterId: string,
  data: UpdateClusterInput,
): Promise<WsCluster> {
  const res = await apiClient<{ success: boolean; data: WsCluster }>(
    `${BASE}/clusters/${clusterId}`,
    {
      method: "PATCH",
      body: data,
    },
  );
  return res.data;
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
  const res = await apiClient<{ success: boolean; data: WsWorkstation }>(
    `${BASE}/workstations/${workstationId}`,
  );
  return res.data;
}

export async function createWorkstation(data: CreateWorkstationInput): Promise<WsWorkstation> {
  const res = await apiClient<{ success: boolean; data: WsWorkstation }>(`${BASE}/workstations`, {
    method: "POST",
    body: data,
  });
  return res.data;
}

export async function bulkCreateWorkstations(
  data: BulkCreateWorkstationsInput,
): Promise<{ created: number; skippedHosts: string[] }> {
  const res = await apiClient<{
    success: boolean;
    data: { created: number; skippedHosts: string[] };
  }>(`${BASE}/workstations/bulk`, {
    method: "POST",
    body: data,
  });
  return res.data;
}

export async function updateWorkstation(
  workstationId: string,
  data: UpdateWorkstationInput,
): Promise<WsWorkstation> {
  const res = await apiClient<{ success: boolean; data: WsWorkstation }>(
    `${BASE}/workstations/${workstationId}`,
    {
      method: "PATCH",
      body: data,
    },
  );
  return res.data;
}

export async function setWorkstationMaintenance(
  workstationId: string,
  data: SetMaintenanceInput,
): Promise<WsWorkstation> {
  const res = await apiClient<{ success: boolean; data: WsWorkstation }>(
    `${BASE}/workstations/${workstationId}/maintenance`,
    {
      method: "PUT",
      body: data,
    },
  );
  return res.data;
}

export async function regenerateWorkstationQr(
  workstationId: string,
): Promise<{ qrToken: string; qrUrl: string | null }> {
  const res = await apiClient<{
    success: boolean;
    data: { qrToken: string; qrUrl: string | null };
  }>(`${BASE}/workstations/${workstationId}/qr`, { method: "POST" });
  return res.data;
}

export async function fetchWorkstationHistory(
  workstationId: string,
  query: { page?: number; perPage?: number } = {},
): Promise<PaginatedResult<WsTicket>> {
  return apiClient<PaginatedResult<WsTicket>>(
    `${BASE}/workstations/${workstationId}/history${buildQuery(query)}`,
  );
}

export async function fetchWorkstationSessions(
  workstationId: string,
  query: { page?: number; perPage?: number } = {},
): Promise<
  PaginatedResult<{
    id: string;
    host: string;
    login: string;
    beginAt: string;
    endAt?: string | null;
  }>
> {
  return apiClient<
    PaginatedResult<{
      id: string;
      host: string;
      login: string;
      beginAt: string;
      endAt?: string | null;
    }>
  >(`${BASE}/workstations/${workstationId}/sessions${buildQuery(query)}`);
}

export async function dismissSuspect(workstationId: string): Promise<WsWorkstation> {
  const res = await apiClient<{ success: boolean; data: WsWorkstation }>(
    `${BASE}/workstations/${workstationId}/suspect/dismiss`,
    { method: "POST" },
  );
  return res.data;
}

/* ==========================================================================
   DESCOBERTA & SINC DA INTRA
   ========================================================================== */

export async function fetchDiscoveredHosts(): Promise<WsDiscoveredHost[]> {
  const res = await apiClient<{ success: boolean; data: WsDiscoveredHost[] }>(
    `${BASE}/discovered-hosts`,
  );
  return res.data;
}

export async function importDiscovered(
  clusterId: string,
): Promise<{ created: number; hosts: string[] }> {
  const res = await apiClient<{ success: boolean; data: { created: number; hosts: string[] } }>(
    `${BASE}/clusters/${clusterId}/import-discovered`,
    { method: "POST" },
  );
  return res.data;
}

export async function syncLocations(): Promise<WsSyncLocationsResult> {
  const res = await apiClient<{ success: boolean; data: any }>(`${BASE}/locations/sync`, {
    method: "POST",
  });
  const data = res?.data || {};
  const loggedIn = data.loggedIn ?? data.active ?? 0;
  const newSessions = data.newSessions ?? data.created ?? 0;
  const closedSessions = data.closedSessions ?? data.ended ?? 0;
  const newSuspects = data.newSuspects ?? 0;

  return {
    ...data,
    active: data.active ?? loggedIn,
    created: data.created ?? newSessions,
    ended: data.ended ?? closedSessions,
    loggedIn,
    newSessions,
    closedSessions,
    newSuspects,
  };
}

/* ==========================================================================
   TICKETS (FILA DE ATENDIMENTO)
   ========================================================================== */

export async function fetchStaffTickets(
  query: {
    status?: string;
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
  const res = await apiClient<{ success: boolean; data: WsTicket }>(`${BASE}/tickets/${ticketId}`);
  return res.data;
}

export async function updateTicketStatus(
  ticketId: string,
  data: UpdateTicketStatusInput,
): Promise<WsTicket> {
  const res = await apiClient<{ success: boolean; data: WsTicket }>(
    `${BASE}/tickets/${ticketId}/status`,
    {
      method: "PATCH",
      body: data,
    },
  );
  return res.data;
}

export async function assignTicket(ticketId: string, data: AssignTicketInput): Promise<WsTicket> {
  const res = await apiClient<{ success: boolean; data: WsTicket }>(
    `${BASE}/tickets/${ticketId}/assign`,
    {
      method: "POST",
      body: data,
    },
  );
  return res.data;
}

export async function commentTicket(ticketId: string, data: TicketCommentInput): Promise<WsTicket> {
  const res = await apiClient<{ success: boolean; data: WsTicket }>(
    `${BASE}/tickets/${ticketId}/comments`,
    {
      method: "POST",
      body: data,
    },
  );
  return res.data;
}

/* ==========================================================================
   RELATÓRIOS
   ========================================================================== */

export async function fetchReportSummary(
  query: { from?: string; to?: string; clusterId?: string } = {},
): Promise<WsReportSummary> {
  const res = await apiClient<{ success: boolean; data: WsReportSummary }>(
    `${BASE}/reports/summary${buildQuery(query)}`,
  );
  return res.data;
}

export async function fetchTopWorkstations(
  query: { from?: string; to?: string; clusterId?: string; limit?: number } = {},
): Promise<WsReportTopWorkstation[]> {
  const res = await apiClient<{ success: boolean; data: WsReportTopWorkstation[] }>(
    `${BASE}/reports/top-workstations${buildQuery(query)}`,
  );
  return res.data;
}

export async function fetchReportBacklog(): Promise<WsReportBacklog> {
  const res = await apiClient<{ success: boolean; data: WsReportBacklog }>(
    `${BASE}/reports/backlog`,
  );
  return res.data;
}

export async function downloadTicketsCsv(
  query: { from?: string; to?: string; clusterId?: string } = {},
): Promise<Blob> {
  return apiClient<Blob>(`${BASE}/reports/tickets.csv${buildQuery(query)}`, {
    responseType: "blob",
  });
}
