import { SetMetadata } from '@nestjs/common';
import { AccessLevel, StaffArea } from '../../../../generated/prisma/enums';

export const PERMISSION_KEY = 'requiredPermission';

export interface RequiredPermission {
  area: StaffArea;
  level: AccessLevel;
}

// Exige uma permissão do painel. Verificado pelo RolesGuard (o mesmo do @Roles):
// ADMIN e super admins passam sempre, STAFF só com a permissão, estudantes nunca.
// Ex.: @RequirePermission(StaffArea.MEALS, AccessLevel.MANAGE)
export const RequirePermission = (
  area: StaffArea,
  level: AccessLevel = AccessLevel.VIEW,
) => SetMetadata(PERMISSION_KEY, { area, level } satisfies RequiredPermission);

export const SUPER_ADMIN_KEY = 'superAdminOnly';

// Só super admins (gestão de acessos)
export const SuperAdminOnly = () => SetMetadata(SUPER_ADMIN_KEY, true);
