import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';

import { PsUsersService } from './ps-users.service';
import { paginate } from '../playstation.utils';

@Injectable()
export class PsAuditService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly users: PsUsersService,
    ) { }

    // actorId null = acção automática do sistema
    async log(
        actorId: string | null,
        action: string,
        entityType: string,
        entityId: string | null,
        data?: Record<string, unknown>,
        tx: Prisma.TransactionClient = this.prisma,
    ): Promise<void> {
        await tx.psAuditLog.create({
            data: {
                actorId,
                action,
                entityType,
                entityId,
                data: data ? (JSON.parse(JSON.stringify(data)) as Prisma.InputJsonValue) : undefined,
            },
        });
    }

    async list(query: { page: number; perPage: number; entityType?: string; entityId?: string }) {
        const where: Prisma.PsAuditLogWhereInput = {
            ...(query.entityType ? { entityType: query.entityType } : {}),
            ...(query.entityId ? { entityId: query.entityId } : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.psAuditLog.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.psAuditLog.count({ where }),
        ]);

        const withActor = await this.users.attach(data, 'actorId', 'actor');

        return paginate(withActor, total, query.page, query.perPage);
    }
}
