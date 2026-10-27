import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../../../generated/prisma/client';
import {
  AccessAuditAction,
  AccessLevel,
  Role,
  StaffArea,
} from '../../../generated/prisma/enums';
import { ALL_STAFF_AREAS, maxLevel, STAFF_AREAS } from './access.catalog';
import { PermissionMap, UserAccess } from './access.utils';
import {
  AccessAuditQueryDto,
  SetPermissionsDto,
  SetRoleDto,
} from './dto/access.dto';

interface Actor {
  id: string;
  login: string;
}

const userSummarySelect = {
  id: true,
  intraId: true,
  login: true,
  displayName: true,
  email: true,
  imageUrl: true,
  role: true,
  lastLoginAt: true,
  permissions: { select: { area: true, level: true, updatedAt: true } },
} as const;

type UserSummary = Prisma.UserGetPayload<{ select: typeof userSummarySelect }>;

const fullAccess = (): PermissionMap =>
  Object.fromEntries(ALL_STAFF_AREAS.map((area) => [area, maxLevel(area)]));

const toMap = (
  permissions: { area: StaffArea; level: AccessLevel }[],
): PermissionMap =>
  Object.fromEntries(permissions.map((p) => [p.area, p.level]));

@Injectable()
export class AccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private get superAdmins(): string[] {
    return this.config.get<string[]>('access.superAdmins') ?? [];
  }

  isSuperAdmin(login: string): boolean {
    return this.superAdmins.includes(login.toLowerCase());
  }

  // Acesso efectivo de um utilizador. Os estudantes não fazem consulta à BD (a app não usa permissões).
  async resolve(user: {
    id: string;
    login: string;
    role: Role;
  }): Promise<UserAccess> {
    const isSuperAdmin = this.isSuperAdmin(user.login);

    if (isSuperAdmin || user.role === Role.ADMIN) {
      return { isSuperAdmin, canAccessAdmin: true, permissions: fullAccess() };
    }

    if (user.role === Role.STAFF) {
      const permissions = await this.prisma.userPermission.findMany({
        where: { userId: user.id },
        select: { area: true, level: true },
      });
      return {
        isSuperAdmin: false,
        canAccessAdmin: true,
        permissions: toMap(permissions),
      };
    }

    return { isSuperAdmin: false, canAccessAdmin: false, permissions: {} };
  }

  // IDs de quem tem acesso a uma área: ADMIN, super admins e STAFF com a permissão (para notificações)
  async userIdsWithAccess(
    area: StaffArea,
    level: AccessLevel = AccessLevel.VIEW,
    exceptUserId?: string | null,
  ): Promise<string[]> {
    const levels =
      level === AccessLevel.MANAGE
        ? [AccessLevel.MANAGE]
        : [AccessLevel.VIEW, AccessLevel.MANAGE];

    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { role: Role.ADMIN },
          { login: { in: this.superAdmins } },
          {
            role: Role.STAFF,
            permissions: { some: { area, level: { in: levels } } },
          },
        ],
        ...(exceptUserId ? { id: { not: exceptUserId } } : {}),
      },
      select: { id: true },
    });

    return users.map((user) => user.id);
  }

  catalog() {
    return {
      success: true,
      data: {
        levels: [AccessLevel.VIEW, AccessLevel.MANAGE],
        areas: ALL_STAFF_AREAS.map((area) => ({
          area,
          ...STAFF_AREAS[area],
          levels: STAFF_AREAS[area].manage
            ? [AccessLevel.VIEW, AccessLevel.MANAGE]
            : [AccessLevel.VIEW],
        })),
      },
    };
  }

  // Staff com acesso ao painel: contas STAFF/ADMIN e os super admins (mesmo que sejam estudantes)
  async listStaff(search?: string) {
    const term = search?.trim();

    const users = await this.prisma.user.findMany({
      where: {
        AND: [
          {
            OR: [
              { role: { in: [Role.STAFF, Role.ADMIN] } },
              { login: { in: this.superAdmins } },
            ],
          },
          term
            ? {
                OR: [
                  { login: { contains: term, mode: 'insensitive' } },
                  { displayName: { contains: term, mode: 'insensitive' } },
                ],
              }
            : {},
        ],
      },
      orderBy: { displayName: 'asc' },
      select: userSummarySelect,
    });

    return { success: true, data: users.map((user) => this.present(user)) };
  }

  async getUser(login: string) {
    return { success: true, data: this.present(await this.findByLogin(login)) };
  }

  // Substitui todas as permissões de um membro do staff (áreas omitidas ficam sem acesso)
  async setPermissions(actor: Actor, login: string, dto: SetPermissionsDto) {
    const target = await this.findByLogin(login);
    this.assertEditable(actor, target);

    if (target.role !== Role.STAFF) {
      throw new BadRequestException(
        target.role === Role.ADMIN
          ? 'Este utilizador é ADMIN e já tem acesso total. Para limitar o acesso, despromova-o primeiro a STAFF.'
          : 'Só contas staff da Intra podem receber permissões do painel.',
      );
    }

    const next = new Map<StaffArea, AccessLevel>();
    for (const { area, level } of dto.permissions) {
      if (next.has(area)) {
        throw new BadRequestException(
          `A área "${STAFF_AREAS[area].label}" aparece mais do que uma vez.`,
        );
      }
      if (
        level === AccessLevel.MANAGE &&
        maxLevel(area) !== AccessLevel.MANAGE
      ) {
        throw new BadRequestException(
          `A área "${STAFF_AREAS[area].label}" só tem o nível VIEW.`,
        );
      }
      next.set(area, level);
    }

    const before = toMap(target.permissions);
    const after = Object.fromEntries(next) as PermissionMap;

    if (
      JSON.stringify(this.sorted(before)) === JSON.stringify(this.sorted(after))
    ) {
      return {
        success: true,
        message: 'Sem alterações.',
        data: this.present(target),
      };
    }

    await this.prisma.$transaction([
      this.prisma.userPermission.deleteMany({
        where: { userId: target.id, area: { notIn: [...next.keys()] } },
      }),
      ...[...next].map(([area, level]) =>
        this.prisma.userPermission.upsert({
          where: { userId_area: { userId: target.id, area } },
          create: { userId: target.id, area, level, grantedById: actor.id },
          update:
            before[area] === level ? {} : { level, grantedById: actor.id },
        }),
      ),
      this.prisma.accessAuditLog.create({
        data: {
          action: AccessAuditAction.PERMISSIONS_CHANGED,
          actorId: actor.id,
          actorLogin: actor.login,
          targetUserId: target.id,
          targetLogin: target.login,
          before: this.sorted(before),
          after: this.sorted(after),
        },
      }),
    ]);

    return {
      success: true,
      message: 'Permissões actualizadas.',
      data: this.present(await this.findByLogin(login)),
    };
  }

  // Promove um STAFF a ADMIN (acesso total) ou despromove de volta. As permissões guardadas
  // mantêm-se, por isso ao despromover o utilizador volta a ter as que tinha.
  async setRole(actor: Actor, login: string, dto: SetRoleDto) {
    const target = await this.findByLogin(login);
    this.assertEditable(actor, target);

    if (target.role === Role.STUDENT) {
      throw new BadRequestException(
        'Contas de estudante não podem ser promovidas no painel.',
      );
    }

    if (target.role === dto.role) {
      return {
        success: true,
        message: 'Sem alterações.',
        data: this.present(target),
      };
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: target.id },
        data: { role: dto.role },
      }),
      this.prisma.accessAuditLog.create({
        data: {
          action: AccessAuditAction.ROLE_CHANGED,
          actorId: actor.id,
          actorLogin: actor.login,
          targetUserId: target.id,
          targetLogin: target.login,
          before: { role: target.role },
          after: { role: dto.role },
        },
      }),
    ]);

    return {
      success: true,
      message:
        dto.role === Role.ADMIN
          ? 'Promovido a ADMIN.'
          : 'Despromovido a STAFF.',
      data: this.present(await this.findByLogin(login)),
    };
  }

  async listAudit(query: AccessAuditQueryDto) {
    const { page, perPage } = query;
    const where: Prisma.AccessAuditLogWhereInput = query.login
      ? { OR: [{ targetLogin: query.login }, { actorLogin: query.login }] }
      : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.accessAuditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.accessAuditLog.count({ where }),
    ]);

    const totalPages = Math.ceil(total / perPage);

    return {
      success: true,
      data: items,
      pagination: {
        page,
        perPage,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  private async findByLogin(login: string): Promise<UserSummary> {
    const user = await this.prisma.user.findUnique({
      where: { login: login.trim().toLowerCase() },
      select: userSummarySelect,
    });

    if (!user) {
      throw new NotFoundException(
        'Utilizador não encontrado. A pessoa tem de entrar no sistema pelo menos uma vez.',
      );
    }

    return user;
  }

  private assertEditable(actor: Actor, target: UserSummary) {
    if (target.id === actor.id) {
      throw new ForbiddenException('Não podes alterar o teu próprio acesso.');
    }
    if (this.isSuperAdmin(target.login)) {
      throw new ForbiddenException(
        'O acesso de um super admin só se altera na variável SUPER_ADMINS.',
      );
    }
  }

  private sorted(map: PermissionMap): PermissionMap {
    return Object.fromEntries(
      ALL_STAFF_AREAS.filter((a) => map[a]).map((a) => [a, map[a]]),
    );
  }

  private present(user: UserSummary) {
    const isSuperAdmin = this.isSuperAdmin(user.login);
    const full = isSuperAdmin || user.role === Role.ADMIN;

    return {
      id: user.id,
      intraId: user.intraId,
      login: user.login,
      displayName: user.displayName,
      email: user.email,
      imageUrl: user.imageUrl,
      role: user.role,
      lastLoginAt: user.lastLoginAt,
      isSuperAdmin,
      canAccessAdmin: full || user.role === Role.STAFF,
      // Só se editam as permissões de contas STAFF que não sejam super admin
      editable: !isSuperAdmin && user.role !== Role.STUDENT,
      permissions: full
        ? fullAccess()
        : user.role === Role.STAFF
          ? toMap(user.permissions)
          : {},
      storedPermissions: this.sorted(toMap(user.permissions)),
    };
  }
}
