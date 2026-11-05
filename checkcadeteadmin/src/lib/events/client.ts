import { apiClient } from "../http/client";
import type { PaginatedResponse } from "../http/pagination";
import type {
  Event,
  EventComment,
  EventCommentQuery,
  EventParticipant,
  EventQuery,
  EventRatingTotal,
  EventUsersQuery,
} from "./types";

function buildQuery(query: EventQuery | EventUsersQuery | EventCommentQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : "";
}

export function fetchEvents(query: EventQuery = {}): Promise<PaginatedResponse<Event>> {
  return apiClient<PaginatedResponse<Event>>(`/events${buildQuery(query)}`);
}

/** GET /events/:id — 404 ("Evento não encontrado.") se não existir ou for de outro campus. */
export function fetchEvent(eventId: number): Promise<Event> {
  return apiClient<Event>(`/events/${eventId}`);
}

/** Tamanho máximo de página aceite por GET /events/:id/users. */
const PARTICIPANTS_MAX_PER_PAGE = 100;

export function fetchEventParticipants(
  eventId: number,
  query: EventUsersQuery = {},
): Promise<PaginatedResponse<EventParticipant>> {
  return apiClient<PaginatedResponse<EventParticipant>>(
    `/events/${eventId}/users${buildQuery(query)}`,
  );
}

/**
 * Todos os inscritos do evento, percorrendo as páginas de GET /events/:id/users.
 *
 * Contagens, pesquisa, listas de presentes/ausentes e PDFs têm de cobrir o
 * evento inteiro, não só a página visível. As páginas são pedidas em série:
 * cada uma é um pedido à Intra, que limita o ritmo por aplicação.
 */
export async function fetchAllEventParticipants(eventId: number): Promise<EventParticipant[]> {
  const first = await fetchEventParticipants(eventId, {
    page: 1,
    perPage: PARTICIPANTS_MAX_PER_PAGE,
  });
  const all = [...first.data];

  const totalPages = first.pagination?.totalPages ?? 1;
  for (let page = 2; page <= totalPages; page++) {
    const result = await fetchEventParticipants(eventId, {
      page,
      perPage: PARTICIPANTS_MAX_PER_PAGE,
    });
    if (result.data.length === 0) break;
    all.push(...result.data);
  }

  // Uma inscrição feita entre dois pedidos desloca as páginas da Intra e pode
  // repetir alguém na fronteira: fica a primeira ocorrência de cada intraId.
  const seen = new Set<number>();
  return all.filter((participant) => {
    if (seen.has(participant.intraId)) return false;
    seen.add(participant.intraId);
    return true;
  });
}

export function fetchEventRating(eventId: number): Promise<EventRatingTotal> {
  return apiClient<EventRatingTotal>(`/events/${eventId}/rating`);
}

export function fetchEventComments(
  eventId: number,
  query: EventCommentQuery = {},
): Promise<PaginatedResponse<EventComment>> {
  return apiClient<PaginatedResponse<EventComment>>(
    `/events/${eventId}/comments${buildQuery(query)}`,
  );
}

export interface AttendanceResult {
  message: string;
  /** O backend só devolve isto; login e foto vêm da lista de inscritos da Intra. */
  user: {
    intraId: number;
    displayName: string;
  };
  attendance: { checkedInAt: string | null; checkedOutAt: string | null };
}

/**
 * Quem regista a presença: o texto lido do QR Code (decifrado no servidor — a chave
 * não existe no browser) ou o intraId escolhido no registo manual.
 */
export type AttendanceTarget = { qrCode: string } | { intraId: number };

export function checkInParticipant(eventId: number, target: AttendanceTarget): Promise<AttendanceResult> {
  return apiClient<AttendanceResult>(`/events/${eventId}/attendance/check-in`, {
    method: "POST",
    body: target,
  });
}

export function checkOutParticipant(eventId: number, target: AttendanceTarget): Promise<AttendanceResult> {
  return apiClient<AttendanceResult>(`/events/${eventId}/attendance/check-out`, {
    method: "POST",
    body: target,
  });
}
