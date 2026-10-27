import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { Role } from '../../../../generated/prisma/enums';
import {
  PERMISSION_KEY,
  RequiredPermission,
  SUPER_ADMIN_KEY,
} from '../../access/decorators/require-permission.decorator';
import { STAFF_AREAS } from '../../access/access.catalog';
import { hasPermission, PermissionMap } from '../../access/access.utils';

interface RequestUser {
  role?: Role;
  isSuperAdmin?: boolean;
  permissions?: PermissionMap;
}

// Verifica, por esta ordem, @SuperAdminOnly, @Roles e @RequirePermission (do método ou do controller).
// Sem nenhum deles, o endpoint fica aberto a qualquer utilizador autenticado.
@Injectable()
export class RolesGuard implements CanActivate {
  // O Reflector serve para ler os metadados dos decorators
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const superAdminOnly = this.reflector.getAllAndOverride<boolean>(
      SUPER_ADMIN_KEY,
      targets,
    );
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(
      ROLES_KEY,
      targets,
    );
    const permission = this.reflector.getAllAndOverride<RequiredPermission>(
      PERMISSION_KEY,
      targets,
    );

    if (!superAdminOnly && !requiredRoles && !permission) {
      return true;
    }

    // O utilizador vem do JwtStrategy (já com isSuperAdmin e permissions)
    const user = context
      .switchToHttp()
      .getRequest<{ user?: RequestUser }>().user;

    if (!user?.role) {
      return false;
    }

    if (superAdminOnly && !user.isSuperAdmin) {
      throw new ForbiddenException('Só o super admin pode gerir os acessos.');
    }

    // Um super admin conta como staff mesmo que a conta na Intra seja de estudante
    if (
      requiredRoles &&
      !requiredRoles.includes(user.role) &&
      !(
        user.isSuperAdmin &&
        (requiredRoles.includes(Role.STAFF) ||
          requiredRoles.includes(Role.ADMIN))
      )
    ) {
      return false;
    }

    if (permission && !hasPermission(user, permission.area, permission.level)) {
      const level = permission.level === 'MANAGE' ? 'gerir' : 'ver';
      throw new ForbiddenException(
        `Não tens permissão para ${level} "${STAFF_AREAS[permission.area].label}". Pede acesso ao super admin.`,
      );
    }

    return true;
  }
}
