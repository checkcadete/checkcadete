import { randomBytes } from 'node:crypto';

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

// Serializa as alterações aos tickets de um posto dentro de uma transacção
// (evita dois tickets activos iguais e estados do posto desactualizados)
export async function lockWorkstation(
  tx: Prisma.TransactionClient,
  workstationId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`workstation:${workstationId}`}))`;
}

// Token aleatório que vai no QR Code colado no posto (não é adivinhável a partir do host)
export function newQrToken(): string {
  return randomBytes(16).toString('base64url');
}

export function normalizeHost(host: string): string {
  return host.trim().toLowerCase();
}

// Hosts da 42 Luanda: c<cluster>r<fila>s<lugar> (ex.: c2r5s7)
const HOST_LAYOUT = /^([a-z][a-z0-9]*?)r(\d+)s(\d+)$/;

export function parseHost(
  host: string,
): { prefix: string; row: number; seat: number } | null {
  const match = HOST_LAYOUT.exec(normalizeHost(host));
  return match
    ? { prefix: match[1], row: Number(match[2]), seat: Number(match[3]) }
    : null;
}

// Texto opcional num PATCH: undefined = não mexer; null ou só espaços = apagar (null)
export function optionalText(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
