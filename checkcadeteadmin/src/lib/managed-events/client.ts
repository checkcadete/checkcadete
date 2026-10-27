import { apiClient } from "@/lib/http/client";
import { ApiError } from "@/lib/http/errors";
import { CSV_COLUNAS } from "./types";
import type {
  AttendanceActionResult,
  AttendanceListResponse,
  AttendanceQuery,
  AttendanceRow,
  AttendanceSummary,
  CsvRowError,
  ImportFailure,
  ImportParticipantsResult,
  CreateManagedEventPayload,
  CreateParticipantPayload,
  ManagedEvent,
  ManagedEventListResponse,
  ManagedEventParticipant,
  ManagedEventParticipantListResponse,
  ManagedEventParticipantQuery,
  ManagedEventQuery,
  UpdateManagedEventPayload,
  UpdateParticipantPayload,
} from "./types";

function buildQuery(
  query: ManagedEventQuery | ManagedEventParticipantQuery | AttendanceQuery,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : "";
}

export function fetchManagedEvents(
  query: ManagedEventQuery = {},
): Promise<ManagedEventListResponse> {
  return apiClient<ManagedEventListResponse>(`/managed-events${buildQuery(query)}`);
}

/**
 * Traz todos os eventos, percorrendo as páginas.
 *
 * A gestão de eventos mostra a lista inteira de uma vez — é um número de
 * eventos que cabe no ecrã de um ano lectivo, e o separador de escolha não
 * tem paginação. O limite de 100 por página é do backend.
 */
export async function fetchAllManagedEvents(
  query: Omit<ManagedEventQuery, "page" | "perPage"> = {},
): Promise<ManagedEvent[]> {
  const perPage = 100;
  const first = await fetchManagedEvents({ ...query, page: 1, perPage });
  const all = [...first.data];

  const totalPages = first.pagination?.totalPages ?? 1;
  if (totalPages > 1) {
    const restantes = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        fetchManagedEvents({ ...query, page: i + 2, perPage }),
      ),
    );
    restantes.forEach((pagina) => all.push(...pagina.data));
  }

  return all;
}

export function fetchManagedEvent(id: string): Promise<ManagedEvent> {
  return apiClient<ManagedEvent>(`/managed-events/${id}`);
}

export function createManagedEvent(payload: CreateManagedEventPayload): Promise<ManagedEvent> {
  return apiClient<ManagedEvent>("/managed-events", { method: "POST", body: payload });
}

export function updateManagedEvent(
  id: string,
  payload: UpdateManagedEventPayload,
): Promise<ManagedEvent> {
  return apiClient<ManagedEvent>(`/managed-events/${id}`, { method: "PATCH", body: payload });
}

/** O backend recusa com 409 se o evento ainda tiver participantes. */
export function deleteManagedEvent(id: string): Promise<{ message: string }> {
  return apiClient<{ message: string }>(`/managed-events/${id}`, { method: "DELETE" });
}

/* ==========================================================================
   PARTICIPANTES
   ========================================================================== */

export function fetchEventParticipants(
  eventId: string,
  query: ManagedEventParticipantQuery = {},
): Promise<ManagedEventParticipantListResponse> {
  return apiClient<ManagedEventParticipantListResponse>(
    `/managed-events/${eventId}/participants${buildQuery(query)}`,
  );
}

/**
 * Traz os participantes todos de um evento.
 *
 * O módulo trabalha sobre a lista completa — filtros, contagens de presença,
 * credenciais e relatórios — por isso não há paginação no ecrã.
 */
export async function fetchAllEventParticipants(
  eventId: string,
  query: Omit<ManagedEventParticipantQuery, "page" | "perPage"> = {},
): Promise<ManagedEventParticipant[]> {
  const perPage = 100;
  const first = await fetchEventParticipants(eventId, { ...query, page: 1, perPage });
  const all = [...first.data];

  const totalPages = first.pagination?.totalPages ?? 1;
  if (totalPages > 1) {
    const restantes = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        fetchEventParticipants(eventId, { ...query, page: i + 2, perPage }),
      ),
    );
    restantes.forEach((pagina) => all.push(...pagina.data));
  }

  return all;
}

export function createEventParticipant(
  eventId: string,
  payload: CreateParticipantPayload,
): Promise<ManagedEventParticipant> {
  return apiClient<ManagedEventParticipant>(`/managed-events/${eventId}/participants`, {
    method: "POST",
    body: payload,
  });
}

export function updateEventParticipant(
  eventId: string,
  participantId: string,
  payload: UpdateParticipantPayload,
): Promise<ManagedEventParticipant> {
  return apiClient<ManagedEventParticipant>(
    `/managed-events/${eventId}/participants/${participantId}`,
    { method: "PATCH", body: payload },
  );
}

/** Recusa com 409 se o participante já tiver presença ou avaliação. */
export function deleteEventParticipant(
  eventId: string,
  participantId: string,
): Promise<{ message: string }> {
  return apiClient<{ message: string }>(
    `/managed-events/${eventId}/participants/${participantId}`,
    { method: "DELETE" },
  );
}

/* ==========================================================================
   IMPORTAÇÃO POR CSV
   ========================================================================== */

/** Template com as seis colunas esperadas, tal como o servidor o gera. */
export function downloadParticipantsCsvTemplate(eventId: string): Promise<Blob> {
  return apiClient<Blob>(`/managed-events/${eventId}/participants/template`, {
    responseType: "blob",
  });
}

/**
 * Lê o corpo de erro da importação e diz de que tipo de falha se trata.
 *
 * O backend usa o mesmo 400 para dois casos com formas diferentes (colunas
 * erradas vs. linhas inválidas) e um 409 para duplicados. Separar aqui é o
 * que permite ao ecrã mostrar a lista de linhas em vez de uma só frase.
 */
export function interpretarFalhaDeImportacao(erro: unknown): ImportFailure {
  if (!(erro instanceof ApiError)) {
    return {
      tipo: "simples",
      message: erro instanceof Error ? erro.message : "Não foi possível importar o ficheiro.",
    };
  }

  const payload = erro.payload as Record<string, unknown> | null;
  const message =
    typeof payload?.message === "string" ? payload.message : erro.message || "Importação falhou.";

  if (Array.isArray(payload?.missingColumns) || Array.isArray(payload?.unexpectedColumns)) {
    return {
      tipo: "estrutura",
      message,
      missingColumns: (payload?.missingColumns as string[]) ?? [],
      unexpectedColumns: (payload?.unexpectedColumns as string[]) ?? [],
      expectedColumns: (payload?.expectedColumns as string[]) ?? [...CSV_COLUNAS],
    };
  }

  if (Array.isArray(payload?.errors)) {
    const errors = payload.errors as CsvRowError[];
    return { tipo: erro.status === 409 ? "duplicados" : "validacao", message, errors };
  }

  return { tipo: "simples", message };
}

/**
 * Importa um CSV de participantes externos.
 *
 * É tudo-ou-nada: o servidor cria as linhas dentro de uma única transação, por
 * isso um único erro deixa o evento exactamente como estava. Vale a pena
 * dizê-lo no ecrã — quem vê "3 linhas com erro" costuma assumir que as outras
 * entraram.
 */
export function importParticipantsCsv(
  eventId: string,
  file: File,
): Promise<ImportParticipantsResult> {
  const form = new FormData();
  form.append("file", file);

  return apiClient<ImportParticipantsResult>(`/managed-events/${eventId}/participants/import`, {
    method: "POST",
    body: form,
  });
}

/* ==========================================================================
   CREDENCIAL (QR)
   ========================================================================== */

/**
 * PNG do QR Code do participante, gerado pelo servidor.
 *
 * Tem de vir daqui: o QR codifica o `qrToken` da base de dados, que nenhuma
 * rota de leitura devolve. Desenhá-lo no browser a partir do `id` produziria
 * um código que o check-in recusa.
 */
export function fetchParticipantQrPng(eventId: string, participantId: string): Promise<Blob> {
  return apiClient<Blob>(`/managed-events/${eventId}/participants/${participantId}/qr`, {
    responseType: "blob",
  });
}

/* ==========================================================================
   PRESENÇAS
   ========================================================================== */

/** 404 se o token não for deste evento; 409 se já tiver entrado. */
export function checkInParticipant(
  eventId: string,
  token: string,
): Promise<AttendanceActionResult> {
  return apiClient<AttendanceActionResult>(`/managed-events/${eventId}/attendance/checkin`, {
    method: "POST",
    body: { token },
  });
}

/** 409 se ainda não tiver entrado, ou se já tiver saído. */
export function checkOutParticipant(
  eventId: string,
  token: string,
): Promise<AttendanceActionResult> {
  return apiClient<AttendanceActionResult>(`/managed-events/${eventId}/attendance/checkout`, {
    method: "POST",
    body: { token },
  });
}

export function fetchAttendance(
  eventId: string,
  query: AttendanceQuery = {},
): Promise<AttendanceListResponse> {
  return apiClient<AttendanceListResponse>(
    `/managed-events/${eventId}/attendance${buildQuery(query)}`,
  );
}

/** Percorre as páginas; o `perPage` está limitado a 100 pelo DTO. */
export async function fetchAllAttendance(
  eventId: string,
  query: Omit<AttendanceQuery, "page" | "perPage"> = {},
): Promise<AttendanceRow[]> {
  const perPage = 100;
  const first = await fetchAttendance(eventId, { ...query, page: 1, perPage });
  const all = [...first.data];

  const totalPages = first.pagination?.totalPages ?? 1;
  if (totalPages > 1) {
    const restantes = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        fetchAttendance(eventId, { ...query, page: i + 2, perPage }),
      ),
    );
    restantes.forEach((pagina) => all.push(...pagina.data));
  }

  return all;
}

export function fetchAttendanceSummary(eventId: string): Promise<AttendanceSummary> {
  return apiClient<AttendanceSummary>(`/managed-events/${eventId}/attendance/summary`);
}

/* ==========================================================================
   CONVITES
   ========================================================================== */

/** PDF do convite de um participante, com o QR Code lá dentro. */
export function downloadInvitePdf(eventId: string, participantId: string): Promise<Blob> {
  return apiClient<Blob>(`/managed-events/${eventId}/invites/${participantId}/pdf`, {
    responseType: "blob",
  });
}

/** PDF único com os convites de todos os participantes do evento. */
export function downloadAllInvitesPdf(eventId: string): Promise<Blob> {
  return apiClient<Blob>(`/managed-events/${eventId}/invites/pdf`, { responseType: "blob" });
}
