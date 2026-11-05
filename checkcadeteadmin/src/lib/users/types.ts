/**
 * Estudante devolvido por GET /users/courses/:cursusId/students.
 *
 * O backend tem duas origens para esta lista:
 *  - status "all": dados do Intra enriquecidos com o estado de bloqueio local
 *    (traz `grade`/`level`/`beginAt`/`cursusName`/`active`; `id` só existe se o
 *    estudante já foi criado localmente);
 *  - status "blocked" | "active": apenas a base de dados local
 *    (traz sempre `id`, mas não traz `grade`/`level`/`beginAt`/`cursusName`/`active`).
 *    "blocked" só traz bloqueios com efeito; um temporário já expirado conta
 *    como "active" (mesma regra de `isManualBlockActive` no backend).
 *
 * `isBlocked` é o valor guardado: um bloqueio temporário já expirado continua
 * `true` até ser levantado. Use `isBlockActive()` (lib/users/block.ts) para
 * saber se o bloqueio ainda conta.
 */
export interface Student {
  /** ID interno (cuid). Ausente enquanto o estudante nunca interagiu com o CheckCadete. */
  id?: string | null;
  intraId: number;
  login: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  displayName: string;
  imageUrl?: string | null;
  cursusId?: number | null;
  /** Só presente quando os dados vêm do Intra (status "all"). */
  grade?: string | null;
  /** Só presente quando os dados vêm do Intra (status "all"). */
  level?: number | null;
  /** Data em que o estudante começou o cursus. Só vem do Intra (status "all"). */
  beginAt?: string | null;
  /** Nome do cursus. Só vem do Intra (status "all"). */
  cursusName?: string | null;
  /** `false` quando o estudante já terminou ou saiu do cursus. Só vem do Intra (status "all"). */
  active?: boolean;
  isBlocked: boolean;
  blockedUntil?: string | null;
  blockedReason?: string | null;
}

/**
 * Estudante devolvido por GET /users/courses/:cursusId/students/find.
 *
 * É o perfil completo do Intra (`/v2/users/:login`) cruzado com o estado de
 * bloqueio local, por isso traz dois campos que a listagem não tem:
 * `cursusName` e `active`. O `id` continua ausente enquanto o estudante nunca
 * interagiu com o CheckCadete.
 */
export interface StudentProfile extends Student {
  /** Nome do cursus onde o estudante foi encontrado (ex.: "42cursus"). */
  cursusName?: string | null;
  /** `false` quando o estudante já terminou ou saiu do cursus. */
  active: boolean;
}

export interface FindStudentResponse {
  success: boolean;
  data: StudentProfile;
}

export type StudentStatus = "all" | "blocked" | "active";

export interface StudentQuery {
  page?: number;
  perPage?: number;
  /** Ignorado pelo backend quando status é "all" (a origem é o Intra). */
  search?: string;
  status?: StudentStatus;
  /**
   * Intervalo de datas de início no cursus, no formato `inicio,fim` em ISO-8601.
   * Vai para o `range[begin_at]` do Intra, por isso só tem efeito quando o
   * estado é "all" — as listas locais não guardam a data de início.
   * Use `buildRangeBegin()` para o construir.
   */
  rangeBegin?: string;
}

/**
 * Constrói o `rangeBegin` a partir de dois <input type="date">.
 * O Intra espera as duas pontas; devolve undefined se faltar alguma.
 */
export function buildRangeBegin(from: string, to: string): string | undefined {
  if (!from || !to) return undefined;
  const begin = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T23:59:59`);
  if (Number.isNaN(begin.getTime()) || Number.isNaN(end.getTime())) return undefined;
  // Um intervalo invertido não dá erro no Intra: devolve 200 com zero
  // resultados, o que parece um curso vazio em vez de um filtro mal preenchido.
  if (begin.getTime() > end.getTime()) return undefined;
  return `${begin.toISOString()},${end.toISOString()}`;
}

export interface StudentPagination {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface StudentsResponse {
  success: boolean;
  data: Student[];
  pagination: StudentPagination;
}

/**
 * Corpo de PATCH /users/:userId/block.
 *
 * `reason` é obrigatório. Os campos de identidade do Intra são obrigatórios
 * quando o estudante ainda não existe localmente — o backend cria-o nesse caso
 * e rejeita com 400 se faltarem intraId, login, email ou displayName.
 * Enviar sempre a identidade é seguro: é ignorada quando o estudante já existe.
 */
export interface BlockStudentPayload {
  reason: string;
  /** ISO 8601. Omitir para um bloqueio permanente. */
  blockedUntil?: string;
  intraId?: number;
  login?: string;
  email?: string;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string;
  imageUrl?: string | null;
  cursusId?: number | null;
}

export interface BlockedStudent {
  id: string;
  intraId: number;
  login: string;
  displayName: string;
  isBlocked: boolean;
  blockedUntil: string | null;
  blockedReason: string | null;
}

export interface BlockStudentResult {
  success: boolean;
  message: string;
  data: BlockedStudent;
}

/** Estudante devolvido por GET /users/blocked. */
export interface BlockedStudentRow extends Student {
  id: string;
  /** O bloqueio ainda tem efeito (permanente, ou temporário com data futura). */
  isBlockActive: boolean;
  /** Bloqueio temporário cuja data já passou: já não tem efeito. */
  isExpired: boolean;
}

export interface BlockedStudentQuery {
  page?: number;
  perPage?: number;
  /** Login, nome, email ou motivo. */
  search?: string;
  /** Inclui os bloqueios temporários já expirados (por omissão só os activos). */
  includeExpired?: boolean;
}

export interface BlockedStudentsResponse {
  success: boolean;
  data: BlockedStudentRow[];
  pagination: StudentPagination;
}

/** GET /users/courses/:cursusId/students/:login/qr */
export interface StudentQr {
  /** Conteúdo do QR Code, já cifrado pelo backend. Só se desenha. */
  qrCode: string;
  intraId: number;
  login: string;
  displayName: string;
  cursusId: number;
  campusId: number;
}

/** POST /users/qr/decode */
export interface DecodedStudentQr {
  intraId: number;
  login: string;
  displayName: string;
  cursusId: number;
  campusId: number;
}
