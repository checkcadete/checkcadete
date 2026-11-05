import { ApiError } from "../http/errors";

export type BlockKind = "permanent" | "temporary";

/**
 * Data de hoje no formato de um <input type="date">, em hora **local**.
 * `toISOString()` converteria para UTC e, num fuso a leste de Greenwich como
 * o de Luanda (UTC+1), devolveria o dia anterior durante a madrugada.
 */
export function todayInputValue(): string {
  const now = new Date();
  const localMs = now.getTime() - now.getTimezoneOffset() * 60000;
  return new Date(localMs).toISOString().split("T")[0];
}

/** Converte um ISO vindo da API para o valor de um <input type="date">. */
export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const localMs = date.getTime() - date.getTimezoneOffset() * 60000;
  return new Date(localMs).toISOString().split("T")[0];
}

/**
 * Converte a data escolhida para o ISO enviado ao backend, fixando o fim do
 * dia: um bloqueio "até 20/09" deve durar todo o dia 20.
 */
export function toBlockedUntilIso(date: string): string | undefined {
  if (!date) return undefined;
  const parsed = new Date(`${date}T23:59:59`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/**
 * Uma data já passada tornaria o bloqueio inútil: o backend só considera
 * bloqueado enquanto `blockedUntil > now`, por isso expiraria de imediato.
 */
export function isPastDateInput(date: string): boolean {
  const iso = toBlockedUntilIso(date);
  if (!iso) return false;
  return new Date(iso).getTime() <= Date.now();
}

/**
 * Mesma regra do backend (`isManualBlockActive` em users/utils/block.util.ts):
 * um bloqueio temporário cuja data já passou deixa de contar, mesmo que o
 * registo continue com `isBlocked = true` até alguém o levantar.
 */
export function isBlockActive(
  student: { isBlocked: boolean; blockedUntil?: string | null },
  now: number = Date.now(),
): boolean {
  if (!student.isBlocked) return false;
  if (!student.blockedUntil) return true;
  const until = new Date(student.blockedUntil).getTime();
  return Number.isNaN(until) || until > now;
}

/** Valida a escolha do modal de bloqueio. Devolve o erro ou null se estiver ok. */
export function validateBlockInput(kind: BlockKind, reason: string, until: string): string | null {
  if (!reason.trim()) return "Indique o motivo do bloqueio.";
  if (kind === "permanent") return null;
  if (!until) return "Escolha a data até à qual o estudante fica bloqueado.";
  if (isPastDateInput(until)) return "A data tem de ser hoje ou uma data futura.";
  return null;
}

export interface BlockedRejection {
  reason: string | null;
  blockedUntil: string | null;
  /**
   * Suspensão automática por incumprimento do pace (não é um bloqueio
   * manual): não tem data de fim e termina quando o estudante cumprir o pace.
   */
  paceSuspended: boolean;
  /** Estudante em freeze: sem benefícios enquanto durar. */
  frozen: boolean;
}

/**
 * Lê a rejeição por bloqueio devolvida pelo backend ao registar uma recepção
 * de refeição (403 com `reason` e `blockedUntil` no corpo, e `paceSuspended`
 * quando a causa é o pace). Devolve null se o erro não for esse — um 403 por
 * falta de permissão do staff não traz `reason` nem `blockedUntil`.
 */
export function readBlockedRejection(error: unknown): BlockedRejection | null {
  if (!(error instanceof ApiError) || error.status !== 403) return null;

  const payload = error.payload as {
    reason?: unknown;
    blockedUntil?: unknown;
    paceSuspended?: unknown;
    frozen?: unknown;
  } | null;
  if (!payload || !("reason" in payload || "blockedUntil" in payload)) return null;

  return {
    reason: typeof payload?.reason === "string" ? payload.reason : null,
    blockedUntil: typeof payload?.blockedUntil === "string" ? payload.blockedUntil : null,
    paceSuspended: payload?.paceSuspended === true,
    frozen: payload?.frozen === true,
  };
}
