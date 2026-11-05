import type { PermissionLevel, PermissionArea, Role } from "@/lib/auth/types";

export interface CatalogArea {
  area: PermissionArea;
  label: string;
  view: string | null;
  manage: string | null;
  levels: PermissionLevel[];
}

export interface AccessCatalog {
  levels: PermissionLevel[];
  areas: CatalogArea[];
}

export interface StaffUser {
  id: string;
  intraId: number;
  login: string;
  displayName: string;
  email: string;
  imageUrl: string | null;
  role: Role;
  lastLoginAt: string | null;
  isSuperAdmin: boolean;
  canAccessAdmin: boolean;
  editable: boolean;
  permissions: Record<string, PermissionLevel>;
  storedPermissions: Record<string, PermissionLevel>;
}

export interface UserPermissionItem {
  area: PermissionArea | string;
  level: PermissionLevel;
}

export interface UpdatePermissionsPayload {
  permissions: UserPermissionItem[];
}

export interface UpdateRolePayload {
  role: "STAFF" | "ADMIN";
}

export type AccessAuditAction = "PERMISSIONS_CHANGED" | "ROLE_CHANGED";

export interface AccessAuditEntry {
  id: string;
  action: AccessAuditAction;
  actorId: string | null;
  actorLogin: string;
  targetUserId: string;
  targetLogin: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: string;
}

export interface AccessAuditPagination {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AccessAuditResponse {
  data: AccessAuditEntry[];
  pagination: AccessAuditPagination;
}
