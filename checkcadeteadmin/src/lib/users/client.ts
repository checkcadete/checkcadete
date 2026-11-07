import { apiClient } from "../http/client";
import { ApiError } from "../http/errors";
import { delay, INTRA_REQUEST_DELAY_MS, withRetry } from "../http/throttle";
import type {
  BlockedStudentQuery,
  BlockedStudentsResponse,
  BlockStudentPayload,
  BlockStudentResult,
  DecodedStudentQr,
  FindStudentResponse,
  Student,
  StudentProfile,
  StudentQr,
  StudentQuery,
  StudentsResponse,
} from "./types";

function buildQuery(query: StudentQuery): string {
  const params = new URLSearchParams();
  // O backend corre com forbidNonWhitelisted: enviar chaves fora do
  // StudentQueryDto (page, perPage, search, status) devolve 400.
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.perPage !== undefined) params.set("perPage", String(query.perPage));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.rangeBegin) params.set("rangeBegin", query.rangeBegin);
  const search = params.toString();
  return search ? `?${search}` : "";
}

/**
 * Identifica o estudante na rota. Enquanto o estudante nunca interagiu com o
 * CheckCadete não tem `id` local — o backend aceita o intraId como alternativa
 * (no unblock procura por ambos; no block cria o registo a partir do corpo).
 */
export function studentRouteId(student: Pick<Student, "id" | "intraId">): string {
  return student.id ?? String(student.intraId);
}

/**
 * Indica se a consulta é servida pelo Intra. Só o estado "all" vai à API do 42;
 * "blocked" e "active" saem da base de dados local, sem limite de débito.
 */
function hitsIntra(query: StudentQuery): boolean {
  return (query.status ?? "all") === "all";
}

/** GET /users/courses/:cursusId/students — uma página de estudantes do curso. */
export function fetchCourseStudents(
  cursusId: number,
  query: StudentQuery = {},
): Promise<StudentsResponse> {
  return withRetry(() =>
    apiClient<StudentsResponse>(`/users/courses/${cursusId}/students${buildQuery(query)}`),
  );
}

/**
 * Distingue "este login não existe" de uma falha real.
 *
 * O backend responde 404 ("Estudante não encontrado na Intra." ou "... no
 * curso especificado.") e 400 para um login com caracteres que nenhum login
 * tem. 401 é sessão expirada e 502 é falha da Intra: esses são erros reais e
 * chegam a quem chama.
 */
function isStudentNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}

/**
 * GET /users/courses/:cursusId/students/find?login=...
 *
 * Procura **um** estudante do curso pelo login exacto (é um `/v2/users/:login`
 * do Intra, não uma pesquisa por prefixo) e devolve o perfil completo, com
 * `cursusName`, `active` e o estado de bloqueio local.
 *
 * Devolve `null` quando o login não existe ou não pertence ao curso — quem
 * chama trata isso como "sem resultados", não como erro.
 */
export async function findCourseStudentByLogin(
  cursusId: number,
  login: string,
  signal?: AbortSignal,
): Promise<StudentProfile | null> {
  const trimmed = login.trim();
  if (!trimmed) return null;

  try {
    const result = await apiClient<FindStudentResponse>(
      `/users/courses/${cursusId}/students/find?login=${encodeURIComponent(trimmed)}`,
      { signal },
    );
    return result.data ?? null;
  } catch (error) {
    if (isStudentNotFound(error)) return null;
    throw error;
  }
}

const FETCH_ALL_PER_PAGE = 100;
/** Travão de segurança (10 000 estudantes) caso o servidor repita páginas. */
const MAX_PAGES = 100;

/**
 * Percorre todas as páginas de estudantes de um curso (exportações e agregados).
 *
 * Não confia só em `totalPages`: o total vem do cabeçalho X-Total do Intra e,
 * se vier errado ou em falta, a lista ficava cortada na primeira página. Por
 * isso continua enquanto as páginas vierem cheias e pára na primeira página
 * incompleta (ou vazia).
 *
 * `onPage` recebe os estudantes acumulados a cada página, para quem quiser
 * mostrar a lista à medida que chega.
 */
export async function fetchAllCourseStudents(
  cursusId: number,
  query: Omit<StudentQuery, "page" | "perPage"> = {},
  onPage?: (loaded: Student[], total: number | null) => void,
): Promise<Student[]> {
  const fetchPage = (page: number) =>
    fetchCourseStudents(cursusId, { ...query, page, perPage: FETCH_ALL_PER_PAGE });

  const first = await fetchPage(1);
  const all = [...first.data];
  const total = first.pagination?.total ?? null;
  const totalPages = first.pagination?.totalPages ?? 1;
  onPage?.(all, total);

  // Em série: um curso grande tem várias páginas e o Intra recusa pedidos
  // simultâneos com 429, que o backend reexpõe como 500.
  const throttleMs = hitsIntra(query) ? INTRA_REQUEST_DELAY_MS : 0;
  let lastSize = first.data.length;
  for (
    let page = 2;
    page <= MAX_PAGES && (page <= totalPages || lastSize === FETCH_ALL_PER_PAGE);
    page++
  ) {
    if (throttleMs) await delay(throttleMs);
    const result = await fetchPage(page);
    if (result.data.length === 0) break;
    all.push(...result.data);
    lastSize = result.data.length;
    onPage?.(all, total);
  }

  return all;
}

/**
 * Monta o corpo do bloqueio a partir de um estudante da listagem.
 * A identidade do Intra vai sempre incluída porque o backend precisa dela para
 * criar o registo local quando o estudante ainda não existe.
 */
export function blockPayloadFromStudent(
  student: Student,
  reason: string,
  blockedUntil?: string | null,
): BlockStudentPayload {
  const payload: BlockStudentPayload = {
    reason: reason.trim(),
    intraId: student.intraId,
    login: student.login,
    email: student.email,
    displayName: student.displayName,
  };

  if (student.firstName) payload.firstName = student.firstName;
  if (student.lastName) payload.lastName = student.lastName;
  if (student.imageUrl) payload.imageUrl = student.imageUrl;
  if (student.cursusId !== undefined && student.cursusId !== null) {
    payload.cursusId = student.cursusId;
  }
  if (blockedUntil) payload.blockedUntil = blockedUntil;

  return payload;
}

/** PATCH /users/:userId/block — bloqueia temporária ou permanentemente. */
export function blockStudent(
  userId: string,
  payload: BlockStudentPayload,
): Promise<BlockStudentResult> {
  return apiClient<BlockStudentResult>(`/users/${userId}/block`, {
    method: "PATCH",
    body: payload,
  });
}

/**
 * GET /users/courses/:cursusName/:cursusId/students/qr-pdf
 *
 * O backend gera o PDF com os QR Codes de TODOS os estudantes do curso
 * (percorre as páginas do Intra do lado dele) e cifra cada payload com a sua
 * própria chave. Devolve um PDF, não JSON.
 */
export function fetchStudentsQrPdf(
  cursusName: string,
  cursusId: number,
  rangeBegin?: string,
): Promise<Blob> {
  const params = new URLSearchParams();
  if (rangeBegin) params.set("rangeBegin", rangeBegin);
  const search = params.toString();

  // O nome do curso vai no caminho e traz espaços ("42 Cursus", "C Piscine").
  return apiClient<Blob>(
    `/users/courses/${encodeURIComponent(cursusName)}/${cursusId}/students/qr-pdf${
      search ? `?${search}` : ""
    }`,
    { responseType: "blob" },
  );
}

/**
 * GET /users/courses/:cursusId/students/:login/qr
 *
 * Valor cifrado do QR Code de credencial do cadete (o mesmo de GET /users/me/qr
 * e do PDF da turma). A identidade vem do Intra e a cifra é feita no servidor:
 * o admin só desenha a imagem (lib/qrcode.ts).
 */
export async function fetchStudentQr(cursusId: number, login: string): Promise<StudentQr> {
  const result = await apiClient<{ success: boolean; data: StudentQr }>(
    `/users/courses/${cursusId}/students/${encodeURIComponent(login.trim())}/qr`,
  );
  return result.data;
}

/**
 * POST /users/qr/decode — o servidor decifra e valida o texto lido de um QR
 * Code de estudante. Lança ApiError 400 (`code: "INVALID_QR"`) se não for uma
 * credencial CheckCadete válida.
 */
export async function decodeStudentQr(qrCode: string): Promise<DecodedStudentQr> {
  const result = await apiClient<{ success: boolean; data: DecodedStudentQr }>("/users/qr/decode", {
    method: "POST",
    body: { qrCode },
  });
  return result.data;
}

function buildBlockedQuery(query: BlockedStudentQuery): string {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.perPage !== undefined) params.set("perPage", String(query.perPage));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.includeExpired) params.set("includeExpired", "true");
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** GET /users/blocked — bloqueios manuais de todos os cursos (base de dados local). */
export function fetchBlockedStudents(
  query: BlockedStudentQuery = {},
): Promise<BlockedStudentsResponse> {
  return apiClient<BlockedStudentsResponse>(`/users/blocked${buildBlockedQuery(query)}`);
}

/** Percorre todas as páginas de GET /users/blocked (sem limite de débito: não vai ao Intra). */
export async function fetchAllBlockedStudents(
  query: Omit<BlockedStudentQuery, "page" | "perPage"> = {},
): Promise<BlockedStudentsResponse["data"]> {
  const first = await fetchBlockedStudents({ ...query, page: 1, perPage: FETCH_ALL_PER_PAGE });
  const totalPages = first.pagination?.totalPages ?? 1;
  const remaining = Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => index + 2);
  const rest = await Promise.all(
    remaining.map(
      async (page) =>
        (await fetchBlockedStudents({ ...query, page, perPage: FETCH_ALL_PER_PAGE })).data,
    ),
  );
  return [...first.data, ...rest.flat()];
}

/** PATCH /users/:userId/unblock — remove a restrição de acesso. */
export function unblockStudent(userId: string): Promise<BlockStudentResult> {
  return apiClient<BlockStudentResult>(`/users/${userId}/unblock`, { method: "PATCH" });
}
