import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';
import { hasPermission, PermissionMap } from '../access/access.utils';

// Utilizador autenticado (request.user, do JwtStrategy) nas leituras de refeições.
export interface MealViewer {
  cursusId: number | null;
  permissions?: PermissionMap;
}

// GET /meals, /meals/:id e /meals/:mealId/receptions são usados pelo admin e pela
// app dos estudantes. Com MEALS/VIEW (ADMIN e super admins têm tudo) vê-se todas
// as refeições; sem ela, só as do próprio cursus.
export const canViewAllMeals = (viewer: MealViewer): boolean =>
  hasPermission(viewer, StaffArea.MEALS, AccessLevel.VIEW);
