import { fetchAllCourseStudents } from "../users/client";
import { isBlockActive } from "../users/block";
import type { Student } from "../users/types";
import { fetchAllMealReceptions } from "./client";
import type { MealReception } from "./types";

/**
 * Uma linha da lista de uma refeição: todos os estudantes do curso, marcados
 * com quem já levantou. O backend não expõe isto num único endpoint — junta-se
 * GET /users/courses/:cursusId/students com GET /meals/:mealId/receptions.
 */
export interface MealRosterRow {
  intraId: number;
  /** ID interno; ausente enquanto o estudante nunca interagiu com o CheckCadete. */
  id?: string | null;
  login: string;
  displayName: string;
  imageUrl?: string | null;
  isBlocked: boolean;
  blockedUntil?: string | null;
  blockedReason?: string | null;
  /** ISO do levantamento, ou null se ainda não recebeu. */
  receivedAt: string | null;
}

export type MealRosterFilter = "all" | "received" | "pending";

function toRow(student: Student, receivedAt: string | null): MealRosterRow {
  return {
    intraId: student.intraId,
    id: student.id,
    login: student.login,
    displayName: student.displayName,
    imageUrl: student.imageUrl,
    // Um bloqueio temporário já expirado não impede o levantamento (a API aceita o scan).
    isBlocked: isBlockActive(student),
    blockedUntil: student.blockedUntil,
    blockedReason: student.blockedReason,
    receivedAt,
  };
}

/**
 * Uma recepção sem estudante correspondente na lista do curso (por exemplo,
 * alguém que mudou de cursus depois de levantar) não pode desaparecer do
 * relatório — entra na lista a partir dos dados da própria recepção.
 */
function fromReception(reception: MealReception): MealRosterRow {
  return {
    intraId: reception.student.intraId,
    id: reception.student.id,
    login: reception.student.login,
    displayName: reception.student.displayName,
    imageUrl: reception.student.imageUrl,
    isBlocked: false,
    blockedUntil: null,
    blockedReason: null,
    receivedAt: reception.receivedAt,
  };
}

export function buildMealRoster(students: Student[], receptions: MealReception[]): MealRosterRow[] {
  const receivedAtByIntraId = new Map(
    receptions.map((reception) => [reception.student.intraId, reception.receivedAt]),
  );

  const rows = students.map((student) =>
    toRow(student, receivedAtByIntraId.get(student.intraId) ?? null),
  );

  const listed = new Set(rows.map((row) => row.intraId));
  for (const reception of receptions) {
    if (!listed.has(reception.student.intraId)) rows.push(fromReception(reception));
  }

  return rows.sort((a, b) => a.displayName.localeCompare(b.displayName, "pt"));
}

/**
 * Estudantes de cada curso, guardados em memória durante a sessão.
 *
 * A lista vem do Intra, página a página e com pausas para não levar 429 —
 * demora segundos num curso grande e quase nunca muda durante o serviço de
 * uma refeição. Por isso pede-se uma vez; as leituras de QR Code só voltam a
 * pedir as recepções (base de dados local, rápido).
 */
const STUDENTS_TTL_MS = 10 * 60 * 1000;
const studentsCache = new Map<number, { at: number; students: Promise<Student[]> }>();

export interface MealRosterOptions {
  /** Ignora a memória e volta a pedir os estudantes ao Intra. */
  refreshStudents?: boolean;
  /** Recebe a lista parcial à medida que chegam as páginas de estudantes. */
  onProgress?: (rows: MealRosterRow[], loaded: number, total: number | null) => void;
}

function courseStudents(
  cursusId: number,
  refresh: boolean,
  onPage?: (loaded: Student[], total: number | null) => void,
): Promise<Student[]> {
  const cached = studentsCache.get(cursusId);
  if (!refresh && cached && Date.now() - cached.at < STUDENTS_TTL_MS) return cached.students;

  const students = fetchAllCourseStudents(cursusId, { status: "all" }, onPage);
  studentsCache.set(cursusId, { at: Date.now(), students });
  // Uma falha não fica guardada: o próximo pedido tenta de novo.
  students.catch(() => {
    if (studentsCache.get(cursusId)?.students === students) studentsCache.delete(cursusId);
  });
  return students;
}

/** Carrega a lista completa de uma refeição (alunos do curso + recepções). */
export async function fetchMealRoster(
  mealId: string,
  cursusId: number,
  options: MealRosterOptions = {},
): Promise<MealRosterRow[]> {
  // As recepções vêm primeiro (são rápidas) para a lista parcial já as marcar.
  const receptions = await fetchAllMealReceptions(mealId);
  const students = await courseStudents(
    cursusId,
    options.refreshStudents ?? false,
    options.onProgress
      ? (loaded, total) =>
          options.onProgress?.(buildMealRoster(loaded, receptions), loaded.length, total)
      : undefined,
  );

  return buildMealRoster(students, receptions);
}

/** Marca um estudante como tendo levantado, sem esperar por novo fetch. */
export function markReceived(
  rows: MealRosterRow[],
  intraId: number,
  receivedAt: string,
): MealRosterRow[] {
  return rows.map((row) => (row.intraId === intraId ? { ...row, receivedAt } : row));
}

export function filterRoster(
  rows: MealRosterRow[],
  filter: MealRosterFilter,
  search: string,
): MealRosterRow[] {
  const term = search.trim().toLowerCase();

  return rows.filter((row) => {
    if (filter === "received" && !row.receivedAt) return false;
    if (filter === "pending" && row.receivedAt) return false;
    if (!term) return true;
    return row.displayName.toLowerCase().includes(term) || row.login.toLowerCase().includes(term);
  });
}
