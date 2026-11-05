import { apiClient } from "../http/client";
import type { PaginatedResponse, PaginationMeta } from "../http/pagination";
import type {
  Meal,
  MealPayload,
  MealQuery,
  MealReception,
  MealReceptionQrPayload,
  MealReceptionResult,
  MealReview,
  MealReviewsSummary,
  UpdateMealPayload,
} from "./types";

function buildQuery(query: MealQuery | { page?: number; perPage?: number }): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : "";
}

function buildMealFormData(payload: MealPayload | UpdateMealPayload): FormData {
  const formData = new FormData();
  if (payload.name !== undefined) formData.set("name", payload.name);
  if (payload.type !== undefined) formData.set("type", payload.type);
  if (payload.quantity !== undefined) formData.set("quantity", String(payload.quantity));
  if (payload.cursusId !== undefined) formData.set("cursusId", String(payload.cursusId));
  if (payload.image !== undefined) {
    const filename = payload.image instanceof File ? payload.image.name : "refeicao.jpg";
    formData.set("image", payload.image, filename);
  }
  return formData;
}

export function fetchMeals(query: MealQuery = {}): Promise<PaginatedResponse<Meal>> {
  return apiClient<PaginatedResponse<Meal>>(`/meals${buildQuery(query)}`);
}

const FETCH_ALL_PER_PAGE = 100;

/** Percorre todas as páginas de /meals para um curso — usado pela listagem e pelo painel. */
export async function fetchAllMeals(query: Omit<MealQuery, "page" | "perPage"> = {}): Promise<Meal[]> {
  const first = await fetchMeals({ ...query, page: 1, perPage: FETCH_ALL_PER_PAGE });
  const totalPages = first.pagination?.totalPages ?? 1;
  const remaining = Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) => i + 2);
  // Junta pela ordem das páginas (os pedidos correm em paralelo e podem chegar fora de ordem).
  const rest = await Promise.all(
    remaining.map(async (page) => (await fetchMeals({ ...query, page, perPage: FETCH_ALL_PER_PAGE })).data),
  );
  return [...first.data, ...rest.flat()];
}

export function fetchMeal(id: string): Promise<Meal> {
  return apiClient<Meal>(`/meals/${id}`);
}

export function createMeal(payload: MealPayload): Promise<Meal> {
  return apiClient<Meal>("/meals", {
    method: "POST",
    body: buildMealFormData(payload),
  });
}

export function updateMeal(id: string, payload: UpdateMealPayload): Promise<Meal> {
  return apiClient<Meal>(`/meals/${id}`, {
    method: "PATCH",
    body: buildMealFormData(payload),
  });
}

export function deleteMeal(id: string): Promise<{ message: string }> {
  return apiClient<{ message: string }>(`/meals/${id}`, { method: "DELETE" });
}

/**
 * POST /meals/:mealId/receptions com o texto lido do QR Code (sem o decifrar:
 * isso é feito no servidor). As recusas trazem `code` e, quando o estudante foi
 * identificado, `student` — ver `MealReceptionRejection`.
 */
export function registerMealReception(
  mealId: string,
  qrCode: string,
): Promise<MealReceptionResult> {
  const body: MealReceptionQrPayload = { qrCode: qrCode.trim() };
  return apiClient<MealReceptionResult>(`/meals/${mealId}/receptions`, {
    method: "POST",
    body,
  });
}

export interface MealReceptionsResponse {
  success: boolean;
  data: MealReception[];
  pagination: PaginationMeta & { hasNextPage: boolean; hasPreviousPage: boolean };
}

export function fetchMealReceptions(
  mealId: string,
  query: { page?: number; perPage?: number } = {},
): Promise<MealReceptionsResponse> {
  return apiClient<MealReceptionsResponse>(`/meals/${mealId}/receptions${buildQuery(query)}`);
}

export interface MealReviewsResponse {
  success: boolean;
  data: MealReview[];
  summary: MealReviewsSummary;
  pagination: PaginationMeta & { hasNextPage: boolean; hasPreviousPage: boolean };
}

export function fetchMealReviews(
  mealId: string,
  query: { page?: number; perPage?: number } = {},
): Promise<MealReviewsResponse> {
  return apiClient<MealReviewsResponse>(`/meals/${mealId}/reviews${buildQuery(query)}`);
}

/** Percorre todas as páginas de recepções — usado para exportar a lista completa em PDF. */
export async function fetchAllMealReceptions(mealId: string): Promise<MealReception[]> {
  const first = await fetchMealReceptions(mealId, { page: 1, perPage: FETCH_ALL_PER_PAGE });
  const totalPages = first.pagination?.totalPages ?? 1;
  const remaining = Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) => i + 2);
  // Junta pela ordem das páginas (os pedidos correm em paralelo e podem chegar fora de ordem).
  const rest = await Promise.all(
    remaining.map(async (page) => (await fetchMealReceptions(mealId, { page, perPage: FETCH_ALL_PER_PAGE })).data),
  );
  return [...first.data, ...rest.flat()];
}

/** Percorre todas as páginas de avaliações — usado para exportar a lista completa em PDF. */
export async function fetchAllMealReviews(mealId: string): Promise<MealReview[]> {
  const first = await fetchMealReviews(mealId, { page: 1, perPage: FETCH_ALL_PER_PAGE });
  const totalPages = first.pagination?.totalPages ?? 1;
  const remaining = Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) => i + 2);
  // Junta pela ordem das páginas (os pedidos correm em paralelo e podem chegar fora de ordem).
  const rest = await Promise.all(
    remaining.map(async (page) => (await fetchMealReviews(mealId, { page, perPage: FETCH_ALL_PER_PAGE })).data),
  );
  return [...first.data, ...rest.flat()];
}
