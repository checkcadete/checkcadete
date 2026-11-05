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

/** Carrega a lista completa de uma refeição (alunos do curso + recepções). */
export async function fetchMealRoster(mealId: string, cursusId: number): Promise<MealRosterRow[]> {
  const [students, receptions] = await Promise.all([
    fetchAllCourseStudents(cursusId, { status: "all" }),
    fetchAllMealReceptions(mealId),
  ]);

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
