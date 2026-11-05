import { Prisma } from '../../../generated/prisma/client';

export function paginate<T>(
  data: T[],
  total: number,
  page: number,
  perPage: number,
) {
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
export async function lockReservations(
  tx: Prisma.TransactionClient,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('playstation:reservations'))`;
}

export function parseIsoWithOffset(value: string, field: string): Date {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`${field} não é uma data válida.`);
  }

  return date;
}

// Normaliza texto opcional anulável: undefined = não alterar; null ou só espaços = limpar
export function nullableText(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  return value?.trim() || null;
}

// Filtro de vigência das medidas disciplinares; espelha isSanctionInForce (domain/eligibility)
export function sanctionInForceWhere(
  inForce: boolean,
  now: Date,
): Prisma.PsSanctionWhereInput {
  if (inForce) {
    return {
      revokedAt: null,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    };
  }

  // Complemento exacto: revogada, ainda por começar ou já terminada
  return {
    OR: [
      { revokedAt: { not: null } },
      { startsAt: { gt: now } },
      { endsAt: { lte: now } },
    ],
  };
}
