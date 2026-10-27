import { apiClient } from "@/lib/http/client";
import type {
  AccessCatalog,
  AccessAuditResponse,
  StaffUser,
  UpdatePermissionsPayload,
  UpdateRolePayload,
} from "./types";

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface FetchStaffParams {
  search?: string;
}

export interface FetchAuditParams {
  page?: number;
  perPage?: number;
  login?: string;
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/**
 * GET /access/catalog — Áreas do painel e níveis disponíveis (VIEW/MANAGE).
 */
export async function fetchAccessCatalog(): Promise<AccessCatalog> {
  const res = await apiClient<ApiResponse<AccessCatalog>>("/access/catalog");
  return res.data;
}

/**
 * GET /access/staff — Lista o staff com acesso ao painel e respectivas permissões.
 */
export async function fetchStaffList(params: FetchStaffParams = {}): Promise<StaffUser[]> {
  const qs = toQueryString({ search: params.search });
  const res = await apiClient<ApiResponse<StaffUser[]>>(`/access/staff${qs}`);
  return res.data;
}

/**
 * GET /access/users/:login — Devolve os dados e permissões de um utilizador.
 */
export async function fetchStaffUser(login: string): Promise<StaffUser> {
  const res = await apiClient<ApiResponse<StaffUser>>(`/access/users/${encodeURIComponent(login)}`);
  return res.data;
}

/**
 * PUT /access/users/:login/permissions — Substitui as permissões de um utilizador STAFF.
 * Envia a lista completa de permissões; áreas omitidas ficam sem acesso.
 */
export async function updateUserPermissions(
  login: string,
  payload: UpdatePermissionsPayload,
): Promise<{ user: StaffUser; message?: string }> {
  const res = await apiClient<ApiResponse<StaffUser>>(
    `/access/users/${encodeURIComponent(login)}/permissions`,
    {
      method: "PUT",
      body: payload,
    },
  );
  return { user: res.data, message: res.message };
}

/**
 * PATCH /access/users/:login/role — Promove a ADMIN (acesso total) ou despromove a STAFF.
 */
export async function updateUserRole(
  login: string,
  payload: UpdateRolePayload,
): Promise<{ user: StaffUser; message?: string }> {
  const res = await apiClient<ApiResponse<StaffUser>>(
    `/access/users/${encodeURIComponent(login)}/role`,
    {
      method: "PATCH",
      body: payload,
    },
  );
  return { user: res.data, message: res.message };
}

/**
 * GET /access/audit — Histórico de alterações de acesso e permissões.
 */
export async function fetchAccessAudit(params: FetchAuditParams = {}): Promise<AccessAuditResponse> {
  const qs = toQueryString({
    page: params.page ?? 1,
    perPage: params.perPage ?? 30,
    login: params.login,
  });
  return apiClient<AccessAuditResponse>(`/access/audit${qs}`);
}
