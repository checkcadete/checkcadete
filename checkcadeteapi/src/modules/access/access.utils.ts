import { AccessLevel, Role, StaffArea } from '../../../generated/prisma/enums';

export type PermissionMap = Partial<Record<StaffArea, AccessLevel>>;

// Campos que o JwtStrategy junta ao utilizador autenticado (request.user)
export interface UserAccess {
  isSuperAdmin: boolean;
  canAccessAdmin: boolean; // Pode entrar no painel administrativo
  permissions: PermissionMap; // Permissões efectivas (ADMIN e super admins: tudo)
}

// Tem acesso de staff: conta STAFF/ADMIN da Intra ou super admin (mesmo que seja estudante)
export const hasStaffAccess = (user: {
  role: string;
  isSuperAdmin?: boolean;
}): boolean =>
  user.role === Role.STAFF ||
  user.role === Role.ADMIN ||
  user.isSuperAdmin === true;

// MANAGE inclui VIEW
export const levelSatisfies = (
  granted: AccessLevel | undefined,
  required: AccessLevel,
): boolean =>
  granted === AccessLevel.MANAGE ||
  (granted === AccessLevel.VIEW && required === AccessLevel.VIEW);

export const hasPermission = (
  user: { permissions?: PermissionMap },
  area: StaffArea,
  level: AccessLevel,
): boolean => levelSatisfies(user.permissions?.[area], level);
