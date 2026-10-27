import { apiClient } from "../http/client";
import { ApiError } from "../http/errors";
import { INTRA_REQUEST_DELAY_MS, mapSequential, withRetry } from "../http/throttle";
import type {
  BlockStudentPayload,
  BlockStudentResult,
  FindStudentResponse,
  Student,
  StudentProfile,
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
 * O backend procura o perfil em `/v2/users/:login` do Intra e, no catch,
 * reembrulha **qualquer** erro do Axios num `UnauthorizedException`
 * (`intra.client.ts`, getUserProfileByUser). O 404 do Intra chega aqui como
 * 401 e com o corpo original do Intra, sem `message` — daí a mensagem genérica
 * "A requisição falhou com o status 401" que aparecia na caixa de pesquisa.
 *
 * Por isso o 401 conta como "não encontrado" nesta chamada e não como sessão
 * expirada: uma sessão realmente inválida já foi tratada antes de chegar aqui
 * — o `apiClient` renova-a e repete o pedido, e o proxy do Next expulsa o
 * utilizador de /backoffice quando o cookie deixa de ser válido.
 *
 * A correcção definitiva é do lado do backend: lançar `NotFoundException`
 * quando o Intra responde 404, em vez de `UnauthorizedException`.
 */
function isStudentNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 401);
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

/** Percorre todas as páginas de estudantes de um curso (exportações e agregados). */
export async function fetchAllCourseStudents(
  cursusId: number,
  query: Omit<StudentQuery, "page" | "perPage"> = {},
): Promise<Student[]> {
  const first = await fetchCourseStudents(cursusId, {
    ...query,
    page: 1,
    perPage: FETCH_ALL_PER_PAGE,
  });
  const all = [...first.data];
  const totalPages = first.pagination?.totalPages ?? 1;
  const remaining = Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => index + 2);

  // Em série: um curso grande tem várias páginas e o Intra recusa pedidos
  // simultâneos com 429, que o backend reexpõe como 500.
  const pages = await mapSequential(
    remaining,
    (page) => fetchCourseStudents(cursusId, { ...query, page, perPage: FETCH_ALL_PER_PAGE }),
    hitsIntra(query) ? INTRA_REQUEST_DELAY_MS : 0,
  );
  for (const result of pages) all.push(...result.data);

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

/** PATCH /users/:userId/unblock — remove a restrição de acesso. */
export function unblockStudent(userId: string): Promise<BlockStudentResult> {
  return apiClient<BlockStudentResult>(`/users/${userId}/unblock`, { method: "PATCH" });
}
