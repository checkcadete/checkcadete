import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { AccessLevel, StaffArea } from '../../../../generated/prisma/enums';
import { AccessService } from '../../access/access.service';
import { hasPermission } from '../../access/access.utils';

export interface WsUserSummary {
    id: string;
    login: string;
    displayName: string;
    imageUrl: string | null;
}

const summarySelect = {
    id: true,
    login: true,
    displayName: true,
    imageUrl: true,
} as const;

// Leitura dos utilizadores da CheckCadete (o módulo de utilizadores não é alterado)
@Injectable()
export class WsUsersService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly access: AccessService,
    ) { }

    async findStaffByLoginOrFail(login: string): Promise<WsUserSummary> {
        const user = await this.prisma.user.findUnique({
            where: { login: login.trim().toLowerCase() },
            select: { ...summarySelect, role: true },
        });

        if (!user) {
            throw new NotFoundException(`O utilizador ${login} não existe na CheckCadete (nunca fez login).`);
        }

        // Quem recebe o ticket tem de o poder tratar
        if (!hasPermission(await this.access.resolve(user), StaffArea.WORKSTATIONS, AccessLevel.MANAGE)) {
            throw new BadRequestException(`${login} não tem permissão para tratar tickets dos postos.`);
        }

        return {
            id: user.id,
            login: user.login,
            displayName: user.displayName,
            imageUrl: user.imageUrl,
        };
    }

    // Acrescenta a cada item o resumo do utilizador referido por item[idField]
    async attach<T extends object, K extends keyof T, N extends string>(
        items: T[],
        idField: K,
        targetField: N,
    ): Promise<(T & Record<N, WsUserSummary | null>)[]> {
        const ids = [...new Set(items.flatMap((item) => {
            const value = item[idField];
            return typeof value === 'string' ? [value] : [];
        }))];

        const users = ids.length > 0
            ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: summarySelect })
            : [];
        const byId = new Map(users.map((user) => [user.id, user]));

        return items.map((item) => {
            const value = item[idField];
            return {
                ...item,
                [targetField]: typeof value === 'string' ? byId.get(value) ?? null : null,
            } as T & Record<N, WsUserSummary | null>;
        });
    }
}
