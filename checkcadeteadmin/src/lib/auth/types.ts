export type Role = "STUDENT" | "STAFF" | "ADMIN";

export type PermissionLevel = "VIEW" | "MANAGE";

export type PermissionArea =
  | "STUDENTS"
  | "MEALS"
  | "EVENTS"
  | "MANAGED_EVENTS"
  | "PACE"
  | "PLAYSTATION"
  | "WORKSTATIONS"
  | "VISIT_FEEDBACK"
  | "REPORTS";

export const ADMIN_ROLES: Role[] = ["STAFF", "ADMIN"];

export interface User {
  id: string;
  intraId: number;
  login: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string;
  imageUrl: string | null;
  role: Role;
  campusId: number | null;
  cursusId: number | null;
  isBlocked: boolean;
  blockedUntil: string | null;
  blockedReason: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Campos de controlo de acesso (o JwtStrategy junta-os sempre ao /auth/me e ao /auth/refresh)
  isSuperAdmin: boolean;
  canAccessAdmin: boolean;
  /** Permissões efectivas: ADMIN e super admins já vêm com todas as áreas preenchidas. */
  permissions: Record<string, PermissionLevel>;
}

export function isAdminRole(role: Role): boolean {
  return ADMIN_ROLES.includes(role);
}
