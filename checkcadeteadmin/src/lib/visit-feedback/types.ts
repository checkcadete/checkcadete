// ---------------------------------------------------------------------------
// Contrato dos módulos `visit-feedback` e `managed-events/:id/feedback-invites`
// do backend.
//
// O 42Ping é o site público onde as organizações convidadas avaliam a visita.
// O backend gera o link de avaliação (através do 42Ping) e sincroniza as
// respostas de hora a hora — este ficheiro descreve o que ele devolve.
// ---------------------------------------------------------------------------

import type { ManagedEventStatus } from "@/lib/managed-events/types";

export interface Pagination {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/* ==========================================================================
   LINKS DE AVALIAÇÃO (convites)
   ========================================================================== */

/**
 * NOT_SENT -> ainda sem link gerado
 * PENDING  -> link válido, à espera de resposta
 * USED     -> avaliação submetida
 * EXPIRED  -> link caducou sem resposta
 */
export type FeedbackInviteStatus = "NOT_SENT" | "PENDING" | "USED" | "EXPIRED";

export const FEEDBACK_INVITE_STATUSES: FeedbackInviteStatus[] = [
  "NOT_SENT",
  "PENDING",
  "USED",
  "EXPIRED",
];

/** Uma linha da lista: participante externo e o estado do seu link. */
export interface FeedbackInviteRow {
  participantId: string;
  participantName: string;
  email: string | null;
  status: FeedbackInviteStatus;
  sentAt: string | null;
  expiresAt: string | null;
  usedAt: string | null;
}

export interface FeedbackInviteListResponse {
  data: FeedbackInviteRow[];
  pagination: Pagination;
}

export interface FeedbackInviteQuery {
  page?: number;
  perPage?: number;
  search?: string;
  status?: FeedbackInviteStatus;
}

/**
 * O link gerado. O `url` só existe nesta resposta — a listagem não o devolve,
 * por isso tem de ser copiado no momento ou gerado de novo.
 */
export interface GeneratedFeedbackInvite {
  id: string;
  participantId?: string;
  email: string;
  sentAt: string;
  expiresAt: string;
  url: string;
}

export interface BulkFeedbackInviteResult {
  participantId: string;
  status: "created" | "skipped" | "failed";
  message?: string;
  invite?: GeneratedFeedbackInvite;
}

export interface BulkFeedbackInviteResponse {
  requested: number;
  created: number;
  skipped: number;
  failed: number;
  results: BulkFeedbackInviteResult[];
}

/* ==========================================================================
   AVALIAÇÕES
   ========================================================================== */

export type NpsCategoria = "promotor" | "neutro" | "detrator";

export interface VisitFeedbackFilter {
  managedEventId?: string;
  participantId?: string;
  search?: string;
  /** ISO 8601; uma data sem hora inclui o dia inteiro. */
  from?: string;
  to?: string;
  setor?: string;
  interessadoParceria?: "sim" | "nao" | "talvez";
  nivelUrgencia?: string;
  prazoInicio?: string;
  aceitaSeguimento?: boolean;
  autorizaDivulgacao?: boolean;
  npsCategoria?: NpsCategoria;
}

export interface VisitFeedbackQuery extends VisitFeedbackFilter {
  page?: number;
  perPage?: number;
  sortBy?: "submittedAt" | "notaGeral" | "recomendacaoNps" | "nomeEmpresa";
  sortOrder?: "asc" | "desc";
  /**
   * `"details"` faz cada linha trazer todos os campos do formulário
   * (`VisitFeedbackWithDetails`), dispensando um `GET /visit-feedback/:id`
   * por avaliação.
   */
  include?: "details";
}

/** Linha da listagem por omissão — sem textos livres nem as notas detalhadas. */
export interface VisitFeedbackListItem {
  id: string;
  inviteId: string | null;
  participantId: string | null;
  managedEventId: string | null;
  submittedAt: string;
  nomeEmpresa: string;
  setor: string;
  nomeRepresentante: string;
  cargo: string;
  email: string;
  telefone: string;
  dataVisita: string;
  duracaoVisita: string;
  numeroParticipantes: number;
  nivelUrgencia: string;
  notaGeral: number;
  recomendacaoNps: number;
  interessadoParceria: string;
  prazoInicio: string | null;
  numeroVagas: number | null;
  aceitaSeguimento: boolean;
  autorizaDivulgacao: boolean;
  managedEvent: { id: string; name: string; date: string } | null;
}

export interface VisitFeedbackListResponse {
  data: VisitFeedbackListItem[];
  pagination: Pagination;
}

/** Avaliação completa, tal como `GET /visit-feedback/:id` a devolve. */
export interface VisitFeedbackDetail extends Omit<VisitFeedbackListItem, "managedEvent"> {
  areasInteresse: string[];
  objectivosParceria: string[];
  perfilProcurado: string | null;

  notaInstalacoes: number;
  notaEquipamentos: number;
  notaAmbiente: number;
  notaMetodologia: number;
  notaOrganizacao: number;
  conheciaMetodologia: string;
  comentarioInfra: string | null;

  notaReceptividade: number;
  notaApresentacao: number;
  notaConhecimento: number;
  notaProfissionalismo: number;
  notaAutonomia: number;
  destaquePositivo: string | null;

  tiposColaboracao: string[];
  observacoesParceria: string | null;

  pontosFortes: string | null;
  sugestoesMelhoria: string | null;

  createdAt: string;

  managedEvent: {
    id: string;
    name: string;
    type: string;
    date: string;
    location: string;
    organizer: string;
  } | null;
  managedEventParticipant: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    institution: string | null;
    role: string | null;
    category: string;
  } | null;
  invite: {
    id: string;
    externalInviteId: string;
    sentAt: string;
    expiresAt: string;
    usedAt: string | null;
  } | null;
}

/**
 * Linha da listagem com `include=details`: todos os campos do formulário, mas
 * sem o participante nem o convite (esses só vêm em `GET /visit-feedback/:id`).
 */
export type VisitFeedbackWithDetails = Omit<
  VisitFeedbackDetail,
  "managedEvent" | "managedEventParticipant" | "invite"
> & {
  managedEvent: VisitFeedbackListItem["managedEvent"];
};

export interface VisitFeedbackWithDetailsListResponse {
  data: VisitFeedbackWithDetails[];
  pagination: Pagination;
}

/* ==========================================================================
   EVENTOS DO PAINEL (GET /visit-feedback/events)
   ========================================================================== */

/**
 * Evento gerido tal como o painel do 42Ping o vê. Vem de
 * `GET /visit-feedback/events`, que só exige VISIT_FEEDBACK — quem vê as
 * avaliações não precisa de acesso à gestão de eventos.
 */
export interface VisitFeedbackEvent {
  id: string;
  name: string;
  type: string;
  date: string;
  location: string;
  organizer: string;
  status: ManagedEventStatus;
  /** Avaliações associadas ao evento (independente dos filtros do painel). */
  feedbackCount: number;
}

/** Os mesmos filtros de `GET /managed-events`. */
export interface VisitFeedbackEventQuery {
  page?: number;
  perPage?: number;
  /** Nome, organização ou local. */
  search?: string;
  status?: ManagedEventStatus;
  type?: string;
  /** ISO 8601. */
  dateFrom?: string;
  dateTo?: string;
}

export interface VisitFeedbackEventListResponse {
  data: VisitFeedbackEvent[];
  pagination: Pagination;
}

/** Taxa de resposta aos links — só depende do `managedEventId`. */
export interface VisitFeedbackInviteStats {
  sent: number;
  answered: number;
  pending: number;
  expired: number;
  /** Percentagem com duas casas; `null` quando ainda não houve envios. */
  responseRate: number | null;
}

/**
 * Resumo estatístico. Só tipamos o que o painel usa; o resto vem na resposta
 * e pode ser acrescentado aqui quando for preciso.
 */
export interface VisitFeedbackSummary {
  total: number;
  invites: VisitFeedbackInviteStats;
}

export interface VisitFeedbackSyncResult {
  found: number;
  synced: number;
  failed: number;
}
