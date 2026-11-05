export interface PsUserSummary {
  id: string;
  intraId: number;
  login: string;
  displayName: string;
  imageUrl: string | null;
}

export type PsReservationStatus = "RESERVED" | "CHECKED_OUT" | "RETURNED" | "CANCELLED" | "NO_SHOW";

export type PsReturnCondition = "GOOD" | "DAMAGED";

export interface PsReservationParticipant {
  id: string;
  reservationId: string;
  userId: string;
  user: PsUserSummary;
}

export interface PsStaffReservation {
  id: string;
  userId: string;
  consoleId: string;
  gameId: string | null;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  extendedMin: number;
  status: PsReservationStatus;
  cancelReason: string | null;
  returnCondition: PsReturnCondition | null;
  returnNotes: string | null;
  identityVerified: boolean;
  checkedOutAt: string | null;
  checkedOutById: string | null;
  returnedAt: string | null;
  returnedById: string | null;
  cancelledAt: string | null;
  cancelledById: string | null;
  createdAt: string;
  updatedAt: string;
  user: PsUserSummary | null;
  console?: { id: string; name: string; active?: boolean };
  game?: { id: string; title: string } | null;
  participants?: PsReservationParticipant[];
  overdue: boolean;
}

export interface PsStaffReservationDetail extends PsStaffReservation {
  incidents: PsIncident[];
  eligibility: PsEligibility | null;
  participantEligibilities: {
    participantId: string;
    user: PsUserSummary;
    eligibility: PsEligibility;
  }[];
}

export interface PsDashboard {
  now: string;
  consoles: {
    id: string;
    name: string;
    status: "IN_USE" | "AVAILABLE";
    currentReservation: PsStaffReservation | null;
  }[];
  overdueReturns: PsStaffReservation[];
  upcomingToday: PsStaffReservation[];
  awaitingNoShow: PsStaffReservation[];
  openReports: number;
  openIncidents: number;
}

export interface PsConsole {
  id: string;
  name: string;
  notes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PsGame {
  id: string;
  title: string;
  category: string | null;
  pegiRating: number | null;
  maxPlayers: number | null;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PsBlackout {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string;
  createdById: string | null;
  createdAt: string;
}

export interface PsSettings {
  id: "default";
  timezone: string;
  openWeekdays: number[];
  openTime: string;
  closeTime: string;
  minAdvanceMin: number;
  maxDailyMin: number;
  slotStepMin: number;
  maxAdvanceDays: number;
  maxUpcomingPerUser: number;
  noShowGraceMin: number;
  maxExtensionMin: number;
  campusId: number;
  cursusId: number;
  requiredProjectSlugs: string[];
  maxPace: number;
  minEvaluations: number;
  evaluationWindowDays: number;
  checkMilestoneDeadline: boolean;
  intraCacheMinutes: number;
  updatedById: string | null;
  updatedAt: string;
}

export interface PsCriterion {
  id?: string;
  code?: string;
  label?: string;
  name?: string;
  article: string;
  passed: boolean;
  detail: string;
}

export interface PsEligibility {
  eligible: boolean;
  blockedBy?: string | null;
  override?: {
    mode: "ALLOW" | "DENY";
    reason: string;
    expiresAt: string | null;
  } | null;
  checkedAt?: string;
  intraDataAt?: string | null;
  intraUnavailable?: boolean;
  criteria: PsCriterion[];
}

export type PsReportCategory = "CONDUCT" | "DAMAGE" | "RULES" | "CONTENT" | "OTHER";
export type PsReportStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";

export interface PsStaffReport {
  id: string;
  reporterId: string | null;
  isAnonymous: boolean;
  reportedLogin: string | null;
  reportedUserId: string | null;
  reservationId: string | null;
  category: PsReportCategory;
  description: string;
  status: PsReportStatus;
  resolutionNote: string | null;
  handledById: string | null;
  handledAt: string | null;
  createdAt: string;
  updatedAt: string;
  reporter: PsUserSummary | null;
  reportedUser: PsUserSummary | null;
  handledBy: PsUserSummary | null;
}

export type PsSanctionType = "ACCESS_SUSPENSION" | "WARNING" | "COMPENSATION" | "OTHER";
export type PsSanctionSeverity = "MINOR" | "SERIOUS";

export interface PsSanction {
  id: string;
  userId: string;
  type: PsSanctionType;
  severity: PsSanctionSeverity;
  reason: string;
  articleViolated: string | null;
  startsAt: string;
  endsAt: string | null;
  approvedByCommission: boolean;
  reportId: string | null;
  incidentId: string | null;
  issuedById: string;
  revokedAt: string | null;
  revokedById: string | null;
  revokeReason: string | null;
  createdAt: string;
  updatedAt: string;
  user?: PsUserSummary | null;
  issuedBy?: PsUserSummary | null;
  inForce?: boolean;
}

export type PsIncidentType = "DAMAGE" | "LOSS" | "MISUSE" | "TECHNICAL";
export type PsIncidentStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";
export type PsCompensationStatus = "NOT_APPLICABLE" | "PENDING" | "PAID" | "WAIVED";

export interface PsIncident {
  id: string;
  reservationId: string | null;
  consoleId: string | null;
  responsibleUserId: string | null;
  type: PsIncidentType;
  description: string;
  status: PsIncidentStatus;
  estimatedCost: string | null;
  compensationStatus: PsCompensationStatus;
  reportedById: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
  console?: { id: string; name: string } | null;
  responsible?: PsUserSummary | null;
  reportedBy?: PsUserSummary | null;
}

export interface PsOverride {
  userId: string;
  mode: "ALLOW" | "DENY";
  reason: string;
  expiresAt: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface PsAuditLog {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  data: Record<string, unknown> | null;
  createdAt: string;
  actor: PsUserSummary | null;
}

export interface PsPagination {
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
  pagination: PsPagination;
}

export interface IntraProjectItem {
  slug: string;
  name: string;
  status?: string;
  validated?: boolean;
}

/* ==========================================================================
   INPUTS / DTOS
   ========================================================================== */

export interface CheckOutInput {
  identityVerified: boolean;
}

export interface ReturnInput {
  condition: PsReturnCondition;
  notes?: string;
  incidentType?: PsIncidentType;
  estimatedCost?: number;
}

export interface ExtendInput {
  minutes: number;
}

export interface CancelReservationInput {
  reason?: string;
}

export interface SetOverrideInput {
  mode: "ALLOW" | "DENY";
  reason: string;
  expiresAt?: string;
}

export interface CreateConsoleInput {
  name: string;
  notes?: string;
}

// PATCH: undefined = não alterar; null = limpar (só nos campos anuláveis)
export interface UpdateConsoleInput {
  name?: string;
  notes?: string | null;
  active?: boolean;
}

export interface CreateGameInput {
  title: string;
  category?: string;
  pegiRating?: number;
  maxPlayers?: number;
  description?: string;
}

export interface UpdateGameInput {
  title?: string;
  category?: string | null;
  pegiRating?: number | null;
  maxPlayers?: number;
  description?: string | null;
  active?: boolean;
}

export interface CreateBlackoutInput {
  startsAt: string;
  endsAt: string;
  reason: string;
}

export interface UpdateReportInput {
  status: PsReportStatus;
  resolutionNote?: string;
}

export interface CreateSanctionInput {
  login: string;
  type: PsSanctionType;
  severity: PsSanctionSeverity;
  reason: string;
  articleViolated?: string;
  startsAt?: string;
  endsAt?: string;
  approvedByCommission?: boolean;
  reportId?: string;
  incidentId?: string;
}

export interface RevokeSanctionInput {
  reason: string;
}

export interface CreateIncidentInput {
  type: PsIncidentType;
  description: string;
  reservationId?: string;
  consoleId?: string;
  responsibleLogin?: string;
  estimatedCost?: number;
  compensationStatus?: PsCompensationStatus;
}

export interface UpdateIncidentInput {
  status?: PsIncidentStatus;
  description?: string;
  estimatedCost?: number | null;
  compensationStatus?: PsCompensationStatus;
  resolutionNote?: string | null;
}

export interface UpdateSettingsInput {
  timezone?: string;
  openWeekdays?: number[];
  openTime?: string;
  closeTime?: string;
  minAdvanceMin?: number;
  maxDailyMin?: number;
  slotStepMin?: number;
  maxAdvanceDays?: number;
  maxUpcomingPerUser?: number;
  noShowGraceMin?: number;
  maxExtensionMin?: number;
  campusId?: number;
  cursusId?: number;
  requiredProjectSlugs?: string[];
  maxPace?: number;
  minEvaluations?: number;
  evaluationWindowDays?: number;
  checkMilestoneDeadline?: boolean;
  intraCacheMinutes?: number;
}
