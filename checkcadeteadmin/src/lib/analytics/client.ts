import { MEAL_TYPE_LABELS } from "@/lib/meals/types";
import { fetchEventsReport, fetchMealsReport, fetchUsersActivity } from "@/lib/reports/client";
import { toReportRange, type ReportPeriod } from "@/lib/reports/events-report";

export interface AnalyticsTopMeal {
  id: string;
  name: string;
  type: string;
  /** Nº de estudantes que levantaram a refeição no período. */
  subscriptions: number;
  rating: number;
}

export interface AnalyticsActiveUser {
  id: string;
  name: string;
  /** Eventos em que fez check-in no período. */
  activities: number;
  /** Avaliações de refeições submetidas no período. */
  ratings: number;
  /** Refeições levantadas no período. */
  subscriptions: number;
}

export interface AnalyticsMetrics {
  totalEvents: number;
  totalParticipants: number;
  totalMeals: number;
  totalSubscriptions: number;
  activeUsers: number;
  engagementRate: number;
  averageRating: number;
  unratedMealsCount: number;
  usersWithRatings: number;
  topMeals: AnalyticsTopMeal[];
  activeUsersList: AnalyticsActiveUser[];
}

export interface AnalyticsResult {
  metrics: AnalyticsMetrics;
  error: string | null;
}

export const EMPTY_ANALYTICS_METRICS: AnalyticsMetrics = {
  totalEvents: 0,
  totalParticipants: 0,
  totalMeals: 0,
  totalSubscriptions: 0,
  activeUsers: 0,
  engagementRate: 0,
  averageRating: 0,
  unratedMealsCount: 0,
  usersWithRatings: 0,
  topMeals: [],
  activeUsersList: [],
};

/** Quantos utilizadores mostra o ranking "mais activos". */
const ACTIVE_USERS_LIMIT = 5;

/**
 * Métricas do painel de análises, todas já agregadas no servidor:
 * GET /reports/events (totais de eventos), GET /reports/meals (totais e
 * refeições mais populares) e GET /reports/users/activity (actividade por
 * utilizador: check-ins, levantamentos e avaliações). São três pedidos por
 * análise, em vez de um por evento e um por refeição.
 */
export async function fetchAnalyticsOverview(
  period: ReportPeriod,
  now: number,
  onProgress?: (done: number, total: number) => void,
): Promise<AnalyticsResult> {
  const total = 3;
  let done = 0;
  const tick = <T>(value: T): T => {
    done += 1;
    onProgress?.(done, total);
    return value;
  };

  try {
    const range = toReportRange(period, now);
    onProgress?.(0, total);

    // Eventos e actividade passam ambos pela Intra (limite de ~2 pedidos/s):
    // vão um a seguir ao outro, em paralelo com as refeições, que só tocam na
    // base de dados.
    const [{ eventsReport, activity }, mealsReport] = await Promise.all([
      (async () => {
        const eventsReport = tick(await fetchEventsReport(range));
        const activity = tick(await fetchUsersActivity(range, ACTIVE_USERS_LIMIT));
        return { eventsReport, activity };
      })(),
      fetchMealsReport(range).then(tick),
    ]);

    const activeUsersList: AnalyticsActiveUser[] = activity.users.map((user) => ({
      id: user.userId,
      name: user.displayName,
      activities: user.eventCheckIns,
      ratings: user.mealReviews,
      subscriptions: user.mealReceptions,
    }));

    const topMeals = [...mealsReport.meals]
      .sort((a, b) => b.received - a.received)
      .slice(0, 5)
      .map((meal) => ({
        id: meal.id,
        name: meal.name,
        type: MEAL_TYPE_LABELS[meal.type] ?? meal.type,
        subscriptions: meal.received,
        rating: meal.averageRating,
      }));

    return {
      metrics: {
        totalEvents: eventsReport.totals.events,
        totalParticipants: eventsReport.totals.participants,
        engagementRate: eventsReport.totals.attendanceRate,
        totalMeals: mealsReport.totals.meals,
        totalSubscriptions: mealsReport.totals.received,
        averageRating: mealsReport.totals.averageRating,
        unratedMealsCount: mealsReport.totals.unratedMeals,
        activeUsers: activity.totals.activeUsers,
        usersWithRatings: activity.totals.usersWithMealReviews,
        topMeals,
        activeUsersList,
      },
      // Se a Intra falhar só na actividade, os totais continuam certos: avisa
      // em vez de mostrar os check-ins a zero sem explicação.
      error: activity.events.available
        ? null
        : `A actividade por utilizador está incompleta: ${activity.events.message ?? "não foi possível consultar os eventos na Intra."} Os totais estão correctos.`,
    };
  } catch (error) {
    return {
      metrics: EMPTY_ANALYTICS_METRICS,
      error: error instanceof Error ? error.message : "Não foi possível carregar as análises.",
    };
  }
}

/** Resumo textual determinístico — o backend não expõe um endpoint de IA. */
export function buildAnalysisSummary(
  scope: "overview" | "events" | "meals" | "users",
  metrics: AnalyticsMetrics,
  periodLabel: string,
): string {
  const avgPerEvent =
    metrics.totalEvents > 0 ? (metrics.totalParticipants / metrics.totalEvents).toFixed(1) : "0";

  switch (scope) {
    case "events":
      return [
        `Eventos — ${periodLabel}:`,
        `- ${metrics.totalEvents} evento(s) concluído(s) com ${metrics.totalParticipants} inscrição(ões).`,
        `- Média de ${avgPerEvent} inscritos por evento.`,
        `- Taxa de presença efectiva (check-in + check-out): ${metrics.engagementRate}%.`,
      ].join("\n");
    case "meals":
      return [
        `Refeições — ${periodLabel}:`,
        `- ${metrics.totalMeals} refeição(ões) registada(s) e ${metrics.totalSubscriptions} levantamento(s).`,
        `- Avaliação média: ${metrics.averageRating.toFixed(1)} / 5.`,
        `- ${metrics.unratedMealsCount} refeição(ões) ainda sem qualquer avaliação.`,
      ].join("\n");
    case "users":
      return [
        `Utilizadores — ${periodLabel}:`,
        `- ${metrics.activeUsers} cadete(s) com pelo menos uma actividade registada.`,
        `- ${metrics.usersWithRatings} cadete(s) avaliaram refeições.`,
        `- Taxa de presença efectiva em eventos: ${metrics.engagementRate}%.`,
      ].join("\n");
    default:
      return [
        `Resumo geral — ${periodLabel}:`,
        `- ${metrics.totalEvents} evento(s) e ${metrics.totalMeals} refeição(ões) no período.`,
        `- ${metrics.activeUsers} cadete(s) activo(s), com ${metrics.engagementRate}% de presença efectiva em eventos.`,
        `- ${metrics.totalSubscriptions} levantamento(s) de refeição e avaliação média de ${metrics.averageRating.toFixed(1)} / 5.`,
      ].join("\n");
  }
}
