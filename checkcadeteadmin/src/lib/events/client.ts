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

export function fetchEventParticipants(
  eventId: number,
  query: EventUsersQuery = {},
): Promise<PaginatedResponse<EventParticipant>> {
  return apiClient<PaginatedResponse<EventParticipant>>(
    `/events/${eventId}/users${buildQuery(query)}`,
  );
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
  user: {
    intraId: number;
    displayName: string;
    // Campos opcionais: nem todas as versões do backend os devolvem.
    login?: string;
    imageUrl?: string | null;
    /** null quando não há dados de pace; ausente se o backend não o enviar. */
    pace?: {
      pace: number | null;
      milestone: number | null;
      isFrozen: boolean;
      exempt: boolean;
    } | null;
  };
  attendance: { checkedInAt: string | null; checkedOutAt: string | null };
}

export function checkInParticipant(eventId: number, intraId: number): Promise<AttendanceResult> {
  return apiClient<AttendanceResult>(`/events/${eventId}/attendance/check-in`, {
    method: "POST",
    body: { intraId },
  });
}

export function checkOutParticipant(eventId: number, intraId: number): Promise<AttendanceResult> {
  return apiClient<AttendanceResult>(`/events/${eventId}/attendance/check-out`, {
    method: "POST",
    body: { intraId },
  });
}
