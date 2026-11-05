import type { PaginatedResponse } from "@/lib/http/pagination";
import type { MealType } from "@/lib/meals/types";

/** Período já resolvido em datas ISO, como os endpoints /reports esperam. */
export interface ReportRange {
  from: string;
  to: string;
}

// ---------------------------------------------------------------------------
// GET /reports/events
// ---------------------------------------------------------------------------

export type OccupancyStatus = "FULL" | "GOOD" | "MODERATE" | "LOW";

export interface EventsReportEvent {
  id: number;
  name: string;
  beginAt: string;
  endAt: string;
  location: string | null;
  capacity: number;
  /** Inscritos na Intra (nbr_subscribers). */
  subscribers: number;
  occupancyRate: number;
  occupancyStatus: OccupancyStatus;
  /** Registos de presença locais (inscrições com ou sem check-in). */
  registered: number;
  /** Fez check-in e check-out. */
  present: number;
  checkinOnly: number;
  absent: number;
  attendanceRate: number;
  rating: { average: number; total: number };
}

export interface EventsReportHighlight {
  id: number;
  name: string;
  participants: number;
  occupancyRate: number;
}

export interface EventsReport {
  period: ReportRange;
  totals: {
    events: number;
    registered: number;
    present: number;
    checkinOnly: number;
    absent: number;
    attendanceRate: number;
    participants: number;
    averageOccupancyRate: number;
    averageRating: number;
  };
  occupancyBuckets: { full: number; good: number; moderate: number; low: number };
  topEvents: EventsReportHighlight[];
  attentionEvents: EventsReportHighlight[];
  events: EventsReportEvent[];
}

// ---------------------------------------------------------------------------
// GET /reports/events/:eventId/attendees
// ---------------------------------------------------------------------------

export type AttendeeStatus = "present" | "checkinonly" | "absent";

export interface EventAttendee {
  userId: string;
  intraId: number;
  login: string;
  displayName: string;
  status: AttendeeStatus;
  checkedInAt: string | null;
  checkedOutAt: string | null;
}

export type EventAttendeesResponse = PaginatedResponse<EventAttendee>;

// ---------------------------------------------------------------------------
// GET /reports/meals
// ---------------------------------------------------------------------------

export type ConsumptionStatus = "EXCELLENT" | "GOOD" | "MODERATE" | "LOW";

export interface MealsReportMeal {
  id: string;
  name: string;
  type: MealType;
  cursusId: number;
  createdAt: string;
  quantity: number;
  received: number;
  remaining: number;
  adherenceRate: number;
  averageRating: number;
  ratingCount: number;
  consumptionStatus: ConsumptionStatus;
}

export interface MealsReportByType {
  type: MealType;
  meals: number;
  quantity: number;
  received: number;
  adherenceRate: number;
  /** Fatia dos levantamentos do período, em %. */
  percentage: number;
  averageRating: number;
  ratingCount: number;
}

export interface MealsReport {
  period: { from: string | null; to: string | null };
  totals: {
    meals: number;
    quantity: number;
    received: number;
    remaining: number;
    adherenceRate: number;
    averageReceivedPerMeal: number;
    averageRating: number;
    ratingCount: number;
    unratedMeals: number;
  };
  /** Sempre os cinco tipos, a zero quando não houve refeições. */
  byType: MealsReportByType[];
  top: Array<{ id: string; name: string; type: MealType; adherenceRate: number; received: number }>;
  highlights: {
    mostConsumedType: MealType | null;
    topByReceived: { id: string; name: string; received: number } | null;
    bestRated: { id: string; name: string; averageRating: number } | null;
  };
  meals: MealsReportMeal[];
}

export interface MealsReportFilters {
  cursusId?: number;
  type?: MealType;
}

// ---------------------------------------------------------------------------
// GET /reports/meals/timeline
// ---------------------------------------------------------------------------

export type TimelineGroupBy = "meal" | "day" | "week" | "month";

export interface MealsTimelinePoint {
  /** YYYY-MM-DD (dia/semana/refeição) ou YYYY-MM (mês). */
  date: string;
  meals: number;
  quantity: number;
  received: number;
  remaining: number;
  adherenceRate: number;
  averageRating: number;
  /** Só com groupBy=meal. */
  mealId?: string;
  name?: string;
  type?: MealType;
}

export interface MealsTimeline {
  groupBy: TimelineGroupBy;
  points: MealsTimelinePoint[];
}

// ---------------------------------------------------------------------------
// GET /reports/meals/ratings
// ---------------------------------------------------------------------------

export interface MealsRatingsRankingItem {
  id: string;
  name: string;
  type: MealType;
  quantity: number;
  averageRating: number;
  ratingCount: number;
}

export interface MealsRatings {
  averageRating: number;
  ratingCount: number;
  unratedMeals: number;
  distribution: Array<{ rating: number; count: number }>;
  ranking: MealsRatingsRankingItem[];
}

// ---------------------------------------------------------------------------
// GET /reports/meals/recipients & GET /reports/meals/receptions
// ---------------------------------------------------------------------------

export type MealsRecipientSituation = "ACTIVE" | "INACTIVE" | "NOT_IN_CURSUS" | "STAFF" | null;

export interface MealsRecipientStudent {
  position: number;
  userId: string;
  intraId: number;
  login: string;
  displayName: string;
  email: string;
  imageUrl?: string | null;
  role: string;
  level: number | null;
  situation: MealsRecipientSituation;
  byType: Record<string, number>;
  byMonth: Record<string, number>;
  total: number;
  firstReceivedAt: string;
  lastReceivedAt: string;
}

export interface MealsRecipientsTotals {
  students: number;
  mealsServed: number;
  quantity: number;
  receptions: number;
  remaining: number;
  byType: Record<string, number>;
  byMonth: Record<string, number>;
  remainingByType: Record<string, number>;
  remainingByMonth: Record<string, number>;
}

export interface MealsRecipientsReport {
  period: { from: string; to: string; timezone: string };
  /** `cursusId` null = todos os cursus. */
  filters: { cursusId: number | null; type: MealType | null };
  generatedAt: string;
  months: string[];
  mealTypes: MealType[];
  /** `cursusId`: cursus usado para o nível e a situação (21 quando não há filtro). */
  intra: { available: boolean; message: string | null; cursusId: number };
  totals: MealsRecipientsTotals;
  students: MealsRecipientStudent[];
}

export interface MealsRecipientsQuery {
  from: string;
  to: string;
  cursusId?: number;
  type?: MealType;
}

export interface MealsReceptionItem {
  id: string;
  mealId: string;
  mealName: string;
  mealType: MealType;
  servedAt: string;
  servedDate: string;
  servedTime: string;
  receivedAt: string;
  receivedDate: string;
  receivedTime: string;
  userId: string;
  intraId: number;
  login: string;
  displayName: string;
  imageUrl?: string | null;
}

export interface MealsReceptionsQuery extends MealsRecipientsQuery {
  login?: string;
}

export interface MealsReceptionsResponse {
  period: { from: string; to: string; timezone: string };
  /** `cursusId` null = todos os cursus. */
  filters: { cursusId: number | null; type: MealType | null; login: string | null };
  generatedAt: string;
  total: number;
  receptions: MealsReceptionItem[];
}

// ---------------------------------------------------------------------------
// GET /reports/users/activity
// ---------------------------------------------------------------------------

export interface UserActivityRow {
  userId: string;
  intraId: number;
  login: string;
  displayName: string;
  role: string;
  /** Eventos terminados no período em que fez check-in. */
  eventCheckIns: number;
  /** Refeições do período que levantou. */
  mealReceptions: number;
  /** Refeições do período que avaliou (as avaliações anónimas não contam aqui). */
  mealReviews: number;
  total: number;
}

export interface UsersActivityReport {
  period: { from: string | null; to: string | null };
  generatedAt: string;
  /** `available` false: a Intra falhou e os check-ins em eventos ficaram de fora. */
  events: { available: boolean; message: string | null; count: number };
  totals: {
    activeUsers: number;
    usersWithEventCheckIns: number;
    usersWithMealReceptions: number;
    usersWithMealReviews: number;
    eventCheckIns: number;
    mealReceptions: number;
    mealReviews: number;
    anonymousMealReviews: number;
  };
  /** Ranking dos mais activos (total desc), limitado por `limit`. */
  users: UserActivityRow[];
}
