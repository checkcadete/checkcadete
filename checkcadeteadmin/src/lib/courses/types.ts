/** Curso (cursus) devolvido por GET /api/v1/courses — dados oficiais do Intra. */
export interface Course {
  id: number;
  name: string;
  slug: string;
  created_at: string;
}

export interface CourseListResponse {
  success: boolean;
  data: Course[];
}
