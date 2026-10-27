import type { User, PermissionLevel, PermissionArea } from "./types";

/**
 * Verifica se o utilizador autenticado tem permissão para a área e nível indicados.
 * 
 * Regras:
 * - Super admin e ADMIN têm permissão total ("MANAGE" e "VIEW") para todas as áreas.
 * - STAFF só tem o que estiver explicitamente concedido em user.permissions[area].
 * - "MANAGE" inclui "VIEW".
 */
export const can = (
  user: User | null | undefined,
  area: PermissionArea | string,
  level: PermissionLevel = "VIEW",
): boolean => {
  if (!user) return false;
  if (user.isSuperAdmin || user.role === "ADMIN") return true;
  const granted = user.permissions?.[area];
  return granted === "MANAGE" || (granted === "VIEW" && level === "VIEW");
};

/**
 * Verifica se um utilizador STAFF tem pelo menos uma permissão atribuída.
 * Se for ADMIN ou Super Admin, devolve sempre true.
 * Um STAFF recém-criado sem permissões devolve false.
 */
export const hasAnyPermission = (user: User | null | undefined): boolean => {
  if (!user) return false;
  if (user.isSuperAdmin || user.role === "ADMIN") return true;
  return Boolean(user.permissions && Object.keys(user.permissions).length > 0);
};
