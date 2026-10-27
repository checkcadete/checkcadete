import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';

export interface PsUserSummary {
    id: string;
    intraId: number;
    login: string;
    displayName: string;
    imageUrl: string | null;
}

const summarySelect = {
    id: true,
    intraId: true,
    login: true,
    displayName: true,
    imageUrl: true,
} as const;

// Leitura dos utilizadores da CheckCadete (só leitura: o módulo de utilizadores não é alterado)
@Injectable()
export class PsUsersService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    async findByLoginOrFail(login: string): Promise<PsUserSummary> {
        const user = await this.prisma.user.findUnique({
            where: { login: login.trim().toLowerCase() },
            select: summarySelect,
        });

        if (!user) {
            throw new NotFoundException(
                `O utilizador ${login} não existe na CheckCadete (nunca fez login).`,
            );
        }

        return user;
    }

    findByLogin(login: string): Promise<PsUserSummary | null> {
        return this.prisma.user.findUnique({
            where: { login: login.trim().toLowerCase() },
            select: summarySelect,
        });
    }

    // Acrescenta a cada item o resumo do utilizador referido por item[idField]
    async attach<T extends object, K extends keyof T, N extends string>(
        items: T[],
        idField: K,
        targetField: N,
    ): Promise<(T & Record<N, PsUserSummary | null>)[]> {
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
            } as T & Record<N, PsUserSummary | null>;
        });
    }
}
