export type PsReservationStatus =
  | "RESERVED"
  | "CHECKED_OUT"
  | "RETURNED"
  | "CANCELLED"
  | "NO_SHOW";

export type PsReportCategory = "CONDUCT" | "DAMAGE" | "RULES" | "CONTENT" | "OTHER";
export type PsReportStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";

export type PsSanctionType = "ACCESS_SUSPENSION" | "WARNING" | "COMPENSATION" | "OTHER";
export type PsSanctionSeverity = "MINOR" | "SERIOUS";

export interface PsRulesData {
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
  maxPace: number;
  minEvaluations: number;
  evaluationWindowDays: number;
  requiredProjectSlugs: string[];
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

export interface PsConsoleSlot {
  startsAt: string;
  endsAt: string;
}

export interface PsConsoleAvailability {
  id: string;
  name: string;
  busy: PsConsoleSlot[];
  free: PsConsoleSlot[];
}

export interface PsAvailabilityData {
  date: string;
  timezone: string;
  isOpenDay: boolean;
  openTime: string;
  closeTime: string;
  slotStepMin: number;
  maxDailyMin: number;
  minAdvanceMin: number;
  blackouts: { startsAt: string; endsAt: string; reason: string }[];
  consoles: PsConsoleAvailability[];
}

export interface PsCriterion {
  id: string;
  article: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface PsEligibilityData {
  eligible: boolean;
  criteria: PsCriterion[];
  reasons: string[];
  blockedBy?: string | null;
  override?: {
    mode: "ALLOW" | "DENY";
    reason: string;
    expiresAt: string | null;
  } | null;
  checkedAt: string;
  intraDataAt: string | null;
  intraUnavailable: boolean;
}

export interface PsReservationParticipant {
  id: string;
  reservationId: string;
  userId: string;
  user: {
    id: string;
    intraId: number;
    login: string;
    displayName: string;
    imageUrl: string | null;
  };
}

export interface PsReservation {
  id: string;
  userId: string;
  consoleId: string;
  gameId: string | null;
  startsAt: string;
  endsAt: string;
  durationMin?: number;
  extendedMin: number;
  status: PsReservationStatus;
  cancelReason: string | null;
  identityVerified: boolean;
  checkedOutAt: string | null;
  returnedAt: string | null;
  returnCondition?: "GOOD" | "DAMAGED" | null;
  returnNotes?: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt?: string;
  console?: { id: string; name: string };
  game?: { id: string; title: string } | null;
  participants?: PsReservationParticipant[];
  user?: { id: string; login: string; displayName: string; imageUrl: string | null };
}

export interface PsReport {
  id: string;
  isAnonymous?: boolean;
  anonymous?: boolean;
  reportedLogin: string | null;
  category: PsReportCategory;
  description: string;
  status: PsReportStatus;
  resolutionNote?: string | null;
  reservationId?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface PsSanction {
  id: string;
  type: PsSanctionType;
  severity: PsSanctionSeverity;
  reason: string;
  articleViolated: string | null;
  startsAt: string;
  endsAt: string | null;
  revokedAt?: string | null;
  createdAt: string;
  inForce?: boolean;
}
