import { ApiError } from "./errors";

/**
 * A API do Intra limita a ~2 pedidos por segundo. Os endpoints do backend que
 * a consultam (lista de estudantes de um curso, por exemplo) não apanham o 429
 * do Axios — ele sobe em cru e chega aqui como 500. Por isso os pedidos em
 * série têm de ser espaçados a partir do frontend.
 */
export const INTRA_REQUEST_DELAY_MS = 600;

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Erros que valem uma nova tentativa: limite de débito ou falha transitória. */
function isRetriable(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  // 500 entra na lista porque é assim que o backend expõe o 429 do Intra.
  return error.status === 429 || error.status === 500 || error.status === 503;
}

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
}

/** Repete a operação com recuo exponencial enquanto o erro for recuperável. */
export async function withRetry<T>(
  operation: () => Promise<T>,
  { retries = 3, baseDelayMs = 800 }: RetryOptions = {},
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetriable(error) || attempt === retries) break;
      await delay(baseDelayMs * 2 ** attempt);
    }
  }

  throw lastError;
}

/**
 * Percorre os itens **em série**, espaçando os pedidos. Substitui o
 * `Promise.all` onde o destino é o Intra: em paralelo, o 42 devolve 429.
 */
export async function mapSequential<T, R>(
  items: T[],
  operation: (item: T, index: number) => Promise<R>,
  delayMs = 0,
): Promise<R[]> {
  const results: R[] = [];

  for (const [index, item] of items.entries()) {
    if (index > 0 && delayMs > 0) await delay(delayMs);
    results.push(await operation(item, index));
  }

  return results;
}
