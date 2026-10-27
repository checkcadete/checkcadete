import { delay, INTRA_REQUEST_DELAY_MS } from "@/lib/http/throttle";
import { fetchAllMealReceptions, fetchAllMealReviews } from "@/lib/meals/client";
import { MEAL_TYPE_LABELS } from "@/lib/meals/types";
import { fetchAllEventAttendees, fetchEventsReport, fetchMealsReport } from "@/lib/reports/client";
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

/** Acumulador por utilizador, indexado pelo id do User. */
interface UserActivity {
  name: string;
  activities: number;
  ratings: number;
  subscriptions: number;
}

function bumpUser(
  index: Map<string, UserActivity>,
  user: { id: string; displayName: string } | null | undefined,
  field: keyof Omit<UserActivity, "name">,
): void {
  if (!user?.id) return;
  const current = index.get(user.id) ?? {
    name: user.displayName,
    activities: 0,
    ratings: 0,
    subscriptions: 0,
  };
  current[field] += 1;
  index.set(user.id, current);
}

/**
 * Métricas do painel de análises. Os totais vêm de GET /reports/events e
 * GET /reports/meals. A actividade por pessoa (utilizadores activos e o top 5)
 * ainda não tem endpoint agregado: junta-se a partir das listas nominais, mas
 * só dos eventos e refeições que tiveram actividade no período.
 */
export async function fetchAnalyticsOverview(
  period: ReportPeriod,
  now: number,
  onProgress?: (done: number, total: number) => void,
): Promise<AnalyticsResult> {
  try {
    const range = toReportRange(period, now);
    const [eventsReport, mealsReport] = await Promise.all([
      fetchEventsReport(range),
      fetchMealsReport(range),
    ]);

    const eventsWithAttendance = eventsReport.events.filter((event) => event.registered > 0);
    const mealsWithReceptions = mealsReport.meals.filter((meal) => meal.received > 0);
    const mealsWithReviews = mealsReport.meals.filter((meal) => meal.ratingCount > 0);

    const total =
      eventsWithAttendance.length + mealsWithReceptions.length + mealsWithReviews.length;
    let done = 0;
    const tick = () => {
      done += 1;
      onProgress?.(done, total);
    };
    onProgress?.(0, total);

    const users = new Map<string, UserActivity>();
    // Um pedido que falhe não derruba os totais, mas fica assinalado em vez de
    // entrar silenciosamente como zero.
    let failures = 0;
    const track = async (operation: () => Promise<void>) => {
      try {
        await operation();
      } catch {
        failures += 1;
      } finally {
        tick();
      }
    };

    // Os participantes de cada evento passam pela Intra (limite de ~2 pedidos/s):
    // vão em série, em paralelo com as refeições, que só tocam na base de dados.
    const loadEventAttendance = async () => {
      for (const [index, event] of eventsWithAttendance.entries()) {
        if (index > 0) await delay(INTRA_REQUEST_DELAY_MS);
        await track(async () => {
          const attendees = await fetchAllEventAttendees(event.id);
          attendees
            .filter((attendee) => attendee.checkedInAt)
            .forEach((attendee) =>
              bumpUser(
                users,
                { id: attendee.userId, displayName: attendee.displayName },
                "activities",
              ),
            );
        });
      }
    };

    await Promise.all([
      loadEventAttendance(),
      ...mealsWithReceptions.map((meal) =>
        track(async () => {
          const receptions = await fetchAllMealReceptions(meal.id);
          receptions.forEach((reception) => bumpUser(users, reception.student, "subscriptions"));
        }),
      ),
      ...mealsWithReviews.map((meal) =>
        track(async () => {
          const reviews = await fetchAllMealReviews(meal.id);
          // Avaliações anónimas não têm utilizador associado.
          reviews.forEach((review) => bumpUser(users, review.user, "ratings"));
        }),
      ),
    ]);

    const activeUsersList = [...users.entries()]
      .map(([id, user]) => ({ id, ...user }))
      .sort(
        (a, b) =>
          b.activities + b.ratings + b.subscriptions - (a.activities + a.ratings + a.subscriptions),
      )
      .slice(0, 5);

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
        activeUsers: users.size,
        usersWithRatings: [...users.values()].filter((user) => user.ratings > 0).length,
        topMeals,
        activeUsersList,
      },
      error:
        failures > 0
          ? `A actividade por utilizador está incompleta: ${failures} de ${total} pedido(s) falharam. Os totais estão correctos.`
          : null,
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
