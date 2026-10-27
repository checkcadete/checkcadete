import { apiClient } from "../http/client";
import type { Course, CourseListResponse } from "./types";

/**
 * GET /courses — lista os cursos visíveis para o utilizador autenticado.
 * Para STAFF/ADMIN o backend devolve os cursus do campus 42 Luanda.
 */
export async function fetchCourses(): Promise<Course[]> {
  const response = await apiClient<CourseListResponse>("/courses");
  return response.data ?? [];
}
