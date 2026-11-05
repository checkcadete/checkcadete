export interface Event {
  id: number;
  name: string;
  description: string;
  location: string;
  beginAt: string;
  endAt: string;
  kind: string;
  /** A Intra devolve `null` quando o evento não tem limite de vagas. */
  maxPeople?: number | null;
  subscribers?: number;
}

export interface EventQuery {
  page?: number;
  perPage?: number;
  /**
   * Intervalo de datas de início, no formato `inicio,fim` em ISO-8601.
   * Vai directo para o `range[begin_at]` do Intra — o mesmo formato usado no
   * filtro de estudantes. Use `buildEventRangeBegin()` para o construir.
   */
  rangeBegin?: string;
}

/**
 * Constrói o `rangeBegin` de GET /events a partir de dois <input type="date">.
 *
 * O Intra exige as duas pontas do intervalo; devolve `undefined` se faltar
 * alguma ou se as datas forem inválidas. Um intervalo invertido também devolve
 * `undefined`: o Intra aceita-o com 200 e zero resultados, o que na listagem
 * parecia não haver eventos em vez de um filtro mal preenchido.
 */
export function buildEventRangeBegin(from: string, to: string): string | undefined {
  if (!from || !to) return undefined;
  const begin = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T23:59:59`);
  if (Number.isNaN(begin.getTime()) || Number.isNaN(end.getTime())) return undefined;
  if (begin.getTime() > end.getTime()) return undefined;
  return `${begin.toISOString()},${end.toISOString()}`;
}

export interface EventParticipant {
  intraId: number;
  login: string;
  displayName: string;
  imageUrl: string | null;
  checkedIn: boolean;
  checkedOut: boolean;
  checkedInAt: string | null;
  checkedOutAt: string | null;
}

export interface EventRatingTotal {
  average: number;
  total: number;
  distribution: Record<number, number>;
}

export interface EventCommentAuthor {
  id: string;
  login: string;
  displayName: string;
}

export interface EventComment {
  id: string;
  content: string;
  isAnonymous: boolean;
  author: EventCommentAuthor | null;
  createdAt: string;
}

export interface EventUsersQuery {
  page?: number;
  perPage?: number;
}

export interface EventCommentQuery {
  page?: number;
  perPage?: number;
}
