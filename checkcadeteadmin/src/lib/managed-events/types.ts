// ---------------------------------------------------------------------------
// Contrato do módulo `managed-events` do backend.
//
// São os eventos que a escola organiza no campus com convidados externos —
// não confundir com os eventos da Intra (`src/lib/events/`), que são os dos
// estudantes e têm `id` numérico.
// ---------------------------------------------------------------------------

export type ManagedEventStatus = "PLANNED" | "ACTIVE" | "CONCLUDED" | "CANCELLED";

export const MANAGED_EVENT_STATUSES: ManagedEventStatus[] = [
  "PLANNED",
  "ACTIVE",
  "CONCLUDED",
  "CANCELLED",
];

/** Um evento tal como o backend o devolve. */
export interface ManagedEvent {
  id: string;
  name: string;
  type: string;
  description: string | null;
  location: string;
  /** ISO 8601 com data e hora juntas. */
  date: string;
  organizer: string;
  intraEventId: number | null;
  status: ManagedEventStatus;
  createdAt: string;
  updatedAt: string;
  /** Só vem nas rotas de leitura (lista e detalhe), não no create/update. */
  _count?: { participants: number };
}

export interface ManagedEventQuery {
  page?: number;
  perPage?: number;
  search?: string;
  status?: ManagedEventStatus;
  type?: string;
  dateFrom?: string;
  dateTo?: string;
}

/**
 * A lista traz `success` e mais dois campos de paginação do que o envelope
 * usado nos outros módulos — daí não reutilizar `PaginatedResponse`.
 */
export interface ManagedEventListResponse {
  success: boolean;
  data: ManagedEvent[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface CreateManagedEventPayload {
  name: string;
  type: string;
  description?: string;
  location: string;
  /** ISO 8601. */
  date: string;
  organizer: string;
  intraEventId?: number;
}

export type UpdateManagedEventPayload = Partial<CreateManagedEventPayload> & {
  status?: ManagedEventStatus;
};

/* ==========================================================================
   PARTICIPANTES
   ========================================================================== */

export type ManagedEventParticipantType = "STUDENT" | "EXTERNAL";

/**
 * Um participante tal como o backend o devolve.
 *
 * Note-se o que **não** vem: o `qrToken` é omitido de propósito em todas as
 * rotas — é o segredo da credencial e não deve chegar ao browser.
 */
export interface ManagedEventParticipant {
  id: string;
  managedEventId: string;
  type: ManagedEventParticipantType;
  userId: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  institution: string | null;
  role: string | null;
  category: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  emailInviteSentAt: string | null;
  whatsappInviteSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ManagedEventParticipantQuery {
  page?: number;
  perPage?: number;
  search?: string;
  type?: ManagedEventParticipantType;
  category?: string;
  attendance?: "all" | "present" | "absent";
}

export interface ManagedEventParticipantListResponse {
  success: boolean;
  data: ManagedEventParticipant[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface CreateParticipantPayload {
  type: ManagedEventParticipantType;
  /** Obrigatório quando `type` é `STUDENT`. */
  userId?: string;
  name: string;
  email?: string;
  phone?: string;
  institution?: string;
  role?: string;
  category: string;
}

/**
 * `null` limpa o campo; `undefined` deixa-o como está.
 *
 * O `email` tem de ser isto e não `""`: o DTO valida com `@IsEmail()`, que
 * rejeita a string vazia — mas `@IsOptional()` deixa passar `null`.
 */
export interface UpdateParticipantPayload {
  name?: string;
  email?: string | null;
  phone?: string | null;
  institution?: string | null;
  role?: string | null;
  category?: string;
}

/* ==========================================================================
   IMPORTAÇÃO POR CSV
   ========================================================================== */

/** As seis colunas que o template traz, por esta ordem. */
export const CSV_COLUNAS = ["name", "email", "phone", "institution", "role", "category"] as const;

/** Limite do `FileInterceptor` no backend. */
export const CSV_TAMANHO_MAXIMO = 5 * 1024 * 1024;

export interface ImportParticipantsResult {
  message: string;
  imported: number;
  data: Array<
    Pick<
      ManagedEventParticipant,
      "id" | "name" | "email" | "phone" | "institution" | "role" | "category" | "type" | "createdAt"
    >
  >;
}

/** Erro por linha, tal como o backend o devolve. `row` conta a partir de 2. */
export interface CsvRowError {
  row: number;
  field?: string;
  message: string;
}

/**
 * As três formas que uma falha de importação pode tomar. O backend responde
 * sempre com uma delas, e distingui-las é o que permite mostrar a tabela de
 * erros em vez de uma frase genérica.
 *
 *   estrutura  -> 400, colunas a mais ou a menos
 *   validacao  -> 400, linhas com campos inválidos ou repetidos no ficheiro
 *   duplicados -> 409, participantes que já estão inscritos no evento
 *   simples    -> tudo o resto (ficheiro vazio, não-CSV, evento inexistente)
 */
export type ImportFailure =
  | {
      tipo: "estrutura";
      message: string;
      missingColumns: string[];
      unexpectedColumns: string[];
      expectedColumns: string[];
    }
  | { tipo: "validacao"; message: string; errors: CsvRowError[] }
  | { tipo: "duplicados"; message: string; errors: CsvRowError[] }
  | { tipo: "simples"; message: string };

/* ==========================================================================
   PRESENÇAS
   ========================================================================== */

export type AttendanceAction = "CHECKIN" | "CHECKOUT";

export interface AttendanceEvent {
  id: string;
  action: AttendanceAction;
  occurredAt: string;
  /** Quem passou o leitor. Só vem na listagem, não na resposta do check-in. */
  performedBy?: { id: string; displayName: string | null; login: string | null } | null;
}

/**
 * Uma linha da lista de presenças: é o participante com o seu historial.
 *
 * `checkedInAt`/`checkedOutAt` são o estado actual; `attendance` é o registo
 * de tudo o que aconteceu, por ordem crescente de tempo.
 */
export interface AttendanceRow {
  id: string;
  type: ManagedEventParticipantType;
  name: string;
  email: string | null;
  phone: string | null;
  institution: string | null;
  role: string | null;
  category: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  attendance: AttendanceEvent[];
}

export interface AttendanceListResponse {
  data: AttendanceRow[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface AttendanceQuery {
  page?: number;
  perPage?: number;
  search?: string;
  status?: "all" | "present" | "absent";
}

export interface AttendanceSummary {
  event: { id: string; name: string; status: ManagedEventStatus };
  summary: {
    totalParticipants: number;
    totalPresent: number;
    totalAbsent: number;
    totalCheckedOut: number;
    /** `totalPresent - totalCheckedOut`. */
    totalStillPresent: number;
    /** Percentagem com duas casas, já calculada pelo servidor. */
    attendanceRate: number;
  };
}

/** Resposta do check-in e do check-out. */
export interface AttendanceActionResult {
  message: string;
  participant: {
    id: string;
    name: string;
    email: string | null;
    type: ManagedEventParticipantType;
    category: string;
    checkedInAt: string | null;
    checkedOutAt: string | null;
  };
  attendance: { id: string; action: AttendanceAction; occurredAt: string };
}

/**
 * O conteúdo do QR Code do participante, tal como o backend o codifica.
 *
 * O `token` é o `qrToken` da base de dados — que nenhuma rota de leitura
 * devolve. Por isso o admin não consegue construir este payload a partir da
 * lista de participantes: só o obtém lendo o QR com a câmara, e é esse token
 * que o check-in espera receber.
 */
export interface QrPayload {
  v: 1;
  type: "MANAGED_EVENT_PARTICIPANT";
  token: string;
}

/* ==========================================================================
   MODELO DO ECRÃ
   O que a página de Gestão de Eventos usa depois de passar pelo `mapper.ts`.
   ========================================================================== */

export type EventoEstado = "Planeado" | "Ativo" | "Concluído" | "Cancelado";

export interface GestaoEvento {
  id: string;
  nome: string;
  /**
   * Texto livre: o backend guarda o tipo como string. `EVENT_TYPES` é a lista
   * que o formulário oferece; eventos antigos podem ter outros valores.
   */
  tipo: string;
  descricao: string;
  local: string; // espaço dentro do campus 42 Luanda — os eventos acontecem sempre na escola
  data: string; // YYYY-MM-DD
  hora: string; // HH:MM
  organizador: string;
  estado: EventoEstado;
  /**
   * Total de participantes, vindo do `_count` da API. Evita ter de carregar
   * os participantes de todos os eventos só para mostrar um número na lista.
   */
  totalParticipantes?: number;
}

export interface GestaoParticipante {
  id: string;
  eventoId: string;
  /** `STUDENT` é um cadete com conta local (`userId`); `EXTERNAL` é um convidado. */
  tipo: ManagedEventParticipantType;
  userId: string | null;
  nome: string;
  email: string;
  telefone: string;
  instituicao: string;
  cargo: string;
  categoria: string;
  checkinAt: string | null;
  checkoutAt: string | null;
  convites: { email: boolean };
}
