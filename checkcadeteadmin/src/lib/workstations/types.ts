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

export type WsSuspectReason = "SHORT_SESSIONS" | "CONSECUTIVE_REPORTS" | "PROLONGED_IDLE";

export type WsTicketEventType =
  | "CREATED"
  | "CONFIRMED"
  | "ASSIGNED"
  | "STATUS_CHANGED"
  | "COMMENT_ADDED"
  | "VERIFIED"
  | "REOPENED";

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
  cluster?: { id: string; name: string };
  occupancy?: { occupied: boolean; login?: string; since?: string };
  _count?: { tickets: number };
  /** Tickets activos (lista de postos do admin) */
  activeTickets?: number;
  issues?: Array<{
    id: string;
    category: WsTicketCategory;
    subcategory?: string | null;
    impact: WsTicketImpact;
    status: WsTicketStatus;
    createdAt: string;
    _count?: { confirmations: number };
  }>;
}

export interface WsTicketAttachment {
  id: string;
  ticketId: string;
  fileName: string;
  url?: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export interface WsTicketEvent {
  id: string;
  ticketId: string;
  type: WsTicketEventType;
  actorId: string;
  actor?: { id: string; login: string; displayName: string; imageUrl?: string | null };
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
  };
  reporter?: { id: string; login: string; displayName: string; imageUrl?: string | null };
  assignee?: { id: string; login: string; displayName: string; imageUrl?: string | null } | null;
  attachments?: WsTicketAttachment[];
  events?: WsTicketEvent[];
  _count?: { attachments: number };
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

export interface UpdateWorkstationInput {
  clusterId?: string;
  host?: string;
  label?: string;
  row?: number;
  seat?: number;
  posX?: number;
  posY?: number;
  assetTag?: string;
  notes?: string;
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

export interface WsReportSummary {
  ticketsCreated: number;
  ticketsResolved: number;
  ticketsRejected: number;
  recurrentCount: number;
  mttaHours: number | null;
  mttrHours: number | null;
  slaCompliancePercent: number | null;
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
  topCategory?: WsTicketCategory | null;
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
}

/* ==========================================================================
   SINCRONIZAÇÃO INTRA & EVENTOS EM TEMPO REAL (SSE)
   ========================================================================== */

export interface WsSyncLocationsResult {
  active?: number;
  created?: number;
  ended?: number;
  loggedIn?: number;
  newSessions?: number;
  closedSessions?: number;
  newSuspects?: number;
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
  action:
    | "CREATED"
    | "STATUS_CHANGED"
    | "ASSIGNED"
    | "COMMENT"
    | "CONFIRMED"
    | "VERIFIED"
    | "REOPENED"
    | "AUTO_CLOSED";
  status: WsTicketStatus;
  confirmationsCount: number;
  assigneeId?: string | null;
}

export interface WsLiveSuspectEvent {
  type: "suspect";
  workstationId: string;
  clusterId: string;
  suspect: boolean;
  reason?: string | null;
}
