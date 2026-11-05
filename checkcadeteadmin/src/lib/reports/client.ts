import { apiClient } from "@/lib/http/client";
import { delay, INTRA_REQUEST_DELAY_MS, withRetry } from "@/lib/http/throttle";
import type {
  EventAttendee,
  EventAttendeesResponse,
  EventsReport,
  MealsRatings,
  MealsReceptionsQuery,
  MealsReceptionsResponse,
  MealsRecipientsQuery,
  MealsRecipientsReport,
  MealsReport,
  MealsReportFilters,
  MealsTimeline,
  ReportRange,
  TimelineGroupBy,
  UsersActivityReport,
} from "./types";

type QueryValue = string | number | undefined;

function toQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/** GET /reports/events — relatório de participação em eventos terminados no período. */
export function fetchEventsReport(range: ReportRange): Promise<EventsReport> {
  return apiClient<EventsReport>(`/reports/events${toQueryString({ ...range })}`);
}

const ATTENDEES_PER_PAGE = 100;

/**
 * GET /reports/events/:eventId/attendees — percorre todas as páginas.
 * Cada pedido valida o evento na Intra, por isso as páginas vão em série e com
 * nova tentativa quando o limite de débito da Intra responde.
 */
export async function fetchAllEventAttendees(eventId: number): Promise<EventAttendee[]> {
  const load = (page: number) =>
    withRetry(() =>
      apiClient<EventAttendeesResponse>(
        `/reports/events/${eventId}/attendees${toQueryString({ page, perPage: ATTENDEES_PER_PAGE })}`,
      ),
    );

  const first = await load(1);
  const all = [...first.data];
  for (let page = 2; page <= first.pagination.totalPages; page += 1) {
    await delay(INTRA_REQUEST_DELAY_MS);
    all.push(...(await load(page)).data);
  }
  return all;
}

/** GET /reports/meals — totais, distribuição por tipo, top 5, destaques e lista. */
export function fetchMealsReport(
  range: ReportRange,
  filters: MealsReportFilters = {},
): Promise<MealsReport> {
  return apiClient<MealsReport>(`/reports/meals${toQueryString({ ...range, ...filters })}`);
}

/** GET /reports/meals/timeline — série temporal para os gráficos de consumo. */
export function fetchMealsTimeline(
  range: ReportRange,
  groupBy: TimelineGroupBy,
  filters: MealsReportFilters = {},
): Promise<MealsTimeline> {
  return apiClient<MealsTimeline>(
    `/reports/meals/timeline${toQueryString({ ...range, ...filters, groupBy })}`,
  );
}

/** GET /reports/meals/ratings — ranking por avaliação e distribuição das notas. */
export function fetchMealsRatings(
  range: ReportRange,
  limit = 10,
  filters: MealsReportFilters = {},
): Promise<MealsRatings> {
  return apiClient<MealsRatings>(
    `/reports/meals/ratings${toQueryString({ ...range, ...filters, limit })}`,
  );
}

/**
 * Agrupamento que mantém a linha legível: dias até um mês, semanas até meio
 * ano, meses a partir daí.
 */
export function suggestTimelineGroupBy(range: ReportRange): Exclude<TimelineGroupBy, "meal"> {
  const days = (new Date(range.to).getTime() - new Date(range.from).getTime()) / 86400000;
  if (days <= 31) return "day";
  if (days <= 186) return "week";
  return "month";
}

/** Rótulo curto de um ponto da timeline (o backend envia YYYY-MM-DD ou YYYY-MM). */
export function formatTimelineDate(date: string, groupBy: TimelineGroupBy): string {
  if (groupBy === "month") {
    const [year, month] = date.split("-").map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString("pt-BR", {
      month: "short",
      year: "2-digit",
    });
  }
  const [year, month, day] = date.split("-").map(Number);
  const label = new Date(year, month - 1, day).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });
  return groupBy === "week" ? `Sem. ${label}` : label;
}

/**
 * GET /reports/meals/recipients — resumo por estudante dos levantamentos de refeições no período.
 */
export function fetchMealsRecipientsReport(
  query: MealsRecipientsQuery,
): Promise<MealsRecipientsReport> {
  return apiClient<MealsRecipientsReport>(
    `/reports/meals/recipients${toQueryString({
      from: query.from,
      to: query.to,
      cursusId: query.cursusId,
      type: query.type,
    })}`,
  );
}

/**
 * GET /reports/meals/receptions — detalhe refeição a refeição das entregas no período.
 */
export function fetchMealsReceptions(
  query: MealsReceptionsQuery,
): Promise<MealsReceptionsResponse> {
  return apiClient<MealsReceptionsResponse>(
    `/reports/meals/receptions${toQueryString({
      from: query.from,
      to: query.to,
      cursusId: query.cursusId,
      type: query.type,
      login: query.login,
    })}`,
  );
}

/**
 * GET /reports/users/activity — check-ins em eventos, levantamentos e
 * avaliações de refeições por utilizador, já agregados no servidor.
 */
export function fetchUsersActivity(
  range: ReportRange,
  limit = 10,
): Promise<UsersActivityReport> {
  return apiClient<UsersActivityReport>(
    `/reports/users/activity${toQueryString({ ...range, limit })}`,
  );
}
