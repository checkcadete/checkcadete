export type WsHealth = "OK" | "DEGRADED" | "DOWN" | "MAINTENANCE" | "RETIRED";

export type WsTicketImpact = "PARTIAL" | "BLOCKING";

export type WsTicketStatus =
  "OPEN" | "ACKNOWLEDGED" | "IN_PROGRESS" | "WAITING_PARTS" | "RESOLVED" | "CLOSED" | "REJECTED";

export type WsTicketCategory =
  | "PERIPHERALS"
  | "DISPLAY"
  | "NETWORK"
  | "LOGIN_SESSION"
  | "SYSTEM_SOFTWARE"
  | "HARDWARE"
  | "FURNITURE_POWER"
  | "OTHER";

export type WsRootCause =
  | "CABLE_CONNECTION"
  | "PERIPHERAL_REPLACED"
  | "HARDWARE_REPAIRED"
  | "HARDWARE_REPLACED"
  | "OS_REINSTALLED"
  | "SOFTWARE_FIXED"
  | "NETWORK_INFRA"
  | "ACCOUNT_SESSION"
  | "FURNITURE_POWER"
  | "USER_ERROR"
  | "NO_FAULT_FOUND"
  | "OTHER";

export type WsSuspectReason = "SHORT_SESSIONS" | "IDLE_WHILE_BUSY";

export type WsTicketEventType =
  | "CREATED"
  | "STATUS_CHANGED"
  | "ASSIGNED"
  | "COMMENT"
  | "CONFIRMED"
  | "VERIFIED"
  | "REOPENED"
  | "AUTO_CLOSED";

export interface WsCluster {
  id: string;
  name: string;
  slug: string;
  hostPrefix?: string | null;
  location?: string | null;
  description?: string | null;
  sortOrder: number;
  active: boolean;
  layout?: Record<string, unknown> | null;
  totalWorkstations?: number;
  health?: {
    OK: number;
    DEGRADED: number;
    DOWN: number;
    MAINTENANCE: number;
  };
  occupied?: number;
  available?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface WsWorkstation {
  id: string;
  host: string;
  clusterId: string;
  label?: string | null;
  row?: number | null;
  seat?: number | null;
  posX?: number | null;
  posY?: number | null;
  health: WsHealth;
  inMaintenance: boolean;
  maintenanceNote?: string | null;
  active: boolean;
  qrToken: string;
  qrUrl?: string | null;
  assetTag?: string | null;
  notes?: string | null;
  suspect: boolean;
  suspectReason?: WsSuspectReason | null;
  suspectSince?: string | null;
  suspectDismissedAt?: string | null;
  cluster?: { id: string; name: string; location?: string | null };
  /** Quem está logado agora (lista, detalhe e respostas das mutações do admin) */
  occupancy?: { occupied: boolean; login: string | null; since: string | null };
  /** Nº de tickets activos (lista, detalhe e respostas das mutações do admin) */
  activeTickets?: number;
  /**
   * Problemas activos: no detalhe do admin (GET workstations/:id e respostas das mutações),
   * ordenados por prioridade e com o responsável; no mapa dos clusters, sem o responsável.
   */
  issues?: WsWorkstationIssue[];
  createdAt?: string;
  updatedAt?: string;
}

export interface WsWorkstationIssue {
  id: string;
  number: number;
  category: WsTicketCategory;
  subcategory?: string | null;
  impact: WsTicketImpact;
  status: WsTicketStatus;
  confirmationsCount: number;
  createdAt: string;
  /** Só no detalhe do admin */
  assigneeId?: string | null;
  assignee?: WsUserSummary | null;
}

/** Sessão da Intra num posto (GET workstations/:id/sessions) */
export interface WsSession {
  id: string;
  intraLocationId: number;
  host: string;
  userIntraId: number;
  login: string;
  beginAt: string;
  /** null = sessão a decorrer */
  endAt: string | null;
  /** O fim foi estimado (a sessão deixou de aparecer como activa na Intra) */
  endInferred: boolean;
  durationMin: number | null;
}

export interface WsTicketAttachment {
  id: string;
  ticketId: string;
  objectKey: string;
  /** URL temporário (pré-assinado) da foto */
  url?: string;
  contentType: string;
  sizeBytes: number;
  uploadedById: string;
  createdAt: string;
}

export interface WsUserSummary {
  id: string;
  login: string;
  displayName: string;
  imageUrl: string | null;
}

export interface WsTicketEvent {
  id: string;
  ticketId: string;
  type: WsTicketEventType;
  /** null = sistema (ex.: fecho automático) */
  actorId: string | null;
  actor?: WsUserSummary | null;
  fromStatus?: WsTicketStatus | null;
  toStatus?: WsTicketStatus | null;
  comment?: string | null;
  internal?: boolean;
  createdAt: string;
}

export interface WsTicket {
  id: string;
  number: number;
  workstationId: string;
  reporterId: string;
  assigneeId?: string | null;
  category: WsTicketCategory;
  subcategory?: string | null;
  impact: WsTicketImpact;
  description?: string | null;
  status: WsTicketStatus;
  recurrent: boolean;
  previousTicketId?: string | null;
  confirmationsCount: number;
  rootCause?: WsRootCause | null;
  resolutionNote?: string | null;
  rejectReason?: string | null;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
  resolvedById?: string | null;
  closedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  workstation?: {
    id: string;
    host: string;
    label?: string | null;
    health: WsHealth;
    cluster?: { id: string; name: string };
    assetTag?: string | null;
    notes?: string | null;
  };
  reporter?: WsUserSummary | null;
  assignee?: WsUserSummary | null;
  resolvedBy?: WsUserSummary | null;
  attachments?: WsTicketAttachment[];
  events?: WsTicketEvent[];
  _count?: { attachments: number };
  /** Só no detalhe (GET tickets/:id) */
  previousTicket?: {
    id: string;
    number: number;
    rootCause: WsRootCause | null;
    resolutionNote: string | null;
    resolvedAt: string | null;
  } | null;
  /** Só no detalhe: estados para onde o staff pode mudar o ticket agora */
  allowedTransitions?: WsTicketStatus[];
}

/** Resposta das mutações da API: a mensagem a mostrar e os dados */
export interface WsMutationResult<T> {
  message: string;
  data: T;
}

export interface WsOverview {
  workstations: {
    totalWorkstations: number;
    health: {
      OK: number;
      DEGRADED: number;
      DOWN: number;
      MAINTENANCE: number;
    };
    occupied: number;
    available: number;
    suspects: number;
    availabilityPercent: number | null;
  };
  activeTickets: Record<string, number>;
}

export interface WsDiscoveredHost {
  host: string;
  sessions: number;
  lastSeenAt: string;
  prefix?: string | null;
  row?: number | null;
  seat?: number | null;
  suggestedCluster?: { id: string; name: string } | null;
}

export interface Pagination {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  success: boolean;
  data: T[];
  pagination: Pagination;
}

/** Ficha do posto (GET workstations/:id/history) */
export interface WsWorkstationHistory extends PaginatedResult<WsTicket> {
  workstation: WsWorkstation;
  summary: {
    totalTickets: number;
    byCategory: Partial<Record<WsTicketCategory, number>>;
    byRootCause: Partial<Record<WsRootCause, number>>;
  };
}

export interface CreateClusterInput {
  name: string;
  slug: string;
  hostPrefix?: string;
  location?: string;
  description?: string;
  sortOrder?: number;
  layout?: Record<string, unknown>;
}

export interface UpdateClusterInput {
  name?: string;
  slug?: string;
  hostPrefix?: string;
  location?: string;
  description?: string;
  sortOrder?: number;
  layout?: Record<string, unknown>;
  active?: boolean;
}

export interface CreateWorkstationInput {
  clusterId: string;
  host: string;
  label?: string;
  row?: number;
  seat?: number;
  posX?: number;
  posY?: number;
  assetTag?: string;
  notes?: string;
}

export interface BulkCreateWorkstationsInput {
  clusterId: string;
  workstations: Array<{
    host: string;
    label?: string;
    row?: number;
    seat?: number;
    posX?: number;
    posY?: number;
    assetTag?: string;
  }>;
}

/** Campos ausentes não mudam; null apaga os opcionais */
export interface UpdateWorkstationInput {
  clusterId?: string;
  host?: string;
  label?: string | null;
  row?: number | null;
  seat?: number | null;
  posX?: number | null;
  posY?: number | null;
  assetTag?: string | null;
  notes?: string | null;
  active?: boolean;
}

export interface SetMaintenanceInput {
  inMaintenance: boolean;
  note?: string;
}

export interface UpdateTicketStatusInput {
  status: WsTicketStatus;
  comment?: string;
  rootCause?: WsRootCause;
  resolutionNote?: string;
  rejectReason?: string;
}

export interface AssignTicketInput {
  login?: string;
  unassign?: boolean;
}

export interface TicketCommentInput {
  comment: string;
  internal?: boolean;
}

export interface WsSlaHours {
  acknowledge: number;
  resolve: { BLOCKING: number; PARTIAL: number };
}

export interface WsReportQuery {
  from?: string;
  to?: string;
  clusterId?: string;
}

export interface WsReportSummary {
  period: { from: string; to: string; clusterId: string | null };
  sla: WsSlaHours;
  tickets: {
    created: number;
    blocking: number;
    resolved: number;
    rejected: number;
    stillActive: number;
    recurrent: number;
    reopened: number;
    confirmations: number;
  };
  times: {
    mttaAvgHours: number | null;
    mttaMedianHours: number | null;
    mttrAvgHours: number | null;
    mttrMedianHours: number | null;
  };
  rates: {
    acknowledgedWithinSlaPercent: number | null;
    resolvedWithinSlaPercent: number | null;
    recurrencePercent: number | null;
    rejectionPercent: number | null;
  };
}

export interface WsReportCategories {
  total: number;
  byCategory: Array<{
    category: WsTicketCategory;
    count: number;
    percent: number | null;
    subcategories: Array<{ subcategory: string; count: number }>;
  }>;
  byRootCause: Array<{ rootCause: WsRootCause; count: number; percent: number | null }>;
  matrix: Partial<Record<WsTicketCategory, Partial<Record<WsRootCause, number>>>>;
}

export interface WsReportCluster {
  id: string;
  name: string;
  workstations: number;
  tickets: number;
  blocking: number;
  mttrAvgHours: number | null;
  ticketsPerWorkstation: number | null;
  availabilityPercent: number | null;
  occupancyPercent: number | null;
}

export interface WsReportStaff {
  staffId: string;
  resolved: number;
  mttrAvgHours: number | null;
  activeAssigned: number;
  staff: WsUserSummary | null;
}

export interface WsReportTopWorkstation {
  id: string;
  host: string;
  label?: string | null;
  health: WsHealth;
  cluster: string;
  tickets: number;
  blocking: number;
  recurrent: number;
  blockingHours: number;
  topCategory: WsTicketCategory;
  lastTicketAt: string;
}

export interface WsReportBacklog {
  total: number;
  lessThan1Day: number;
  from1To3Days: number;
  from3To7Days: number;
  moreThan7Days: number;
  unacknowledgedOverSla: number;
  overdue: number;
  waitingParts: number;
  unassigned: number;
  sla: WsSlaHours;
}

/** Tickets criados e resolvidos por dia (dia em hora de Luanda, YYYY-MM-DD) */
export interface WsReportTimelinePoint {
  day: string;
  created: number;
  resolved: number;
}

/** Disponibilidade e ocupação por dia (null = sem fotografias horárias nesse dia) */
export interface WsReportAvailabilityPoint {
  day: string;
  availabilityPercent: number | null;
  avgDown: number | null;
  avgOccupied: number | null;
  peakOccupied: number | null;
  workstations: number | null;
}

/** Grelha 7 × 24: weekday 1 = segunda, hora de Luanda */
export interface WsReportHeatmapDay {
  weekday: number;
  hours: Array<{ hour: number; avgOccupied: number | null; occupancyPercent: number | null }>;
}

/* ==========================================================================
   SINCRONIZAÇÃO INTRA & EVENTOS EM TEMPO REAL (SSE)
   ========================================================================== */

export interface WsSyncLocationsResult {
  /** Sessões activas agora na Intra */
  active: number;
  /** Sessões novas registadas */
  created: number;
  /** Sessões terminadas */
  ended: number;
  /** Postos marcados como suspeitos nesta sincronização */
  newSuspects: number;
}

export type WsLiveEventType = "health" | "occupancy" | "ticket" | "suspect" | "heartbeat";

export interface WsLiveHealthEvent {
  type: "health";
  workstationId: string;
  clusterId: string;
  health: WsHealth;
  activeIssues: number;
}

export interface WsLiveOccupancyEvent {
  type: "occupancy";
  workstationId: string;
  clusterId: string;
  occupied: boolean;
  login?: string | null;
  since?: string | null;
}

export interface WsLiveTicketEvent {
  type: "ticket";
  ticketId: string;
  ticketNumber: number;
  workstationId: string;
  clusterId: string;
  action: WsTicketEventType;
  status: WsTicketStatus;
  confirmationsCount: number;
  assigneeId?: string | null;
}

export interface WsLiveSuspectEvent {
  type: "suspect";
  workstationId: string;
  clusterId: string;
  suspect: boolean;
  reason: WsSuspectReason | null;
}
