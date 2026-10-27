import { Prisma } from '../../../generated/prisma/client';

export function paginate<T>(data: T[], total: number, page: number, perPage: number) {
    const totalPages = Math.ceil(total / perPage);

    return {
        success: true,
        data,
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

// Serializa o acesso às reservas dentro de uma transacção (evita duas reservas no mesmo horário)
export async function lockReservations(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('playstation:reservations'))`;
}

export function parseIsoWithOffset(value: string, field: string): Date {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        throw new Error(`${field} não é uma data válida.`);
    }

    return date;
}
