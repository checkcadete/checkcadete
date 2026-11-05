import { BadRequestException, Injectable } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { MealsReportQueryDto } from './dto/meals-report-query.dto';
import {
  MealsTimelineQueryDto,
  TimelineGroupBy,
} from './dto/meals-timeline-query.dto';
import { MealsRatingsQueryDto } from './dto/meals-ratings-query.dto';
import { MealType } from '../../../generated/prisma/enums';

// Todos os 5 tipos — para garantir que byType sempre devolve as 5 fatias
const ALL_MEAL_TYPES: MealType[] = [
  MealType.BREAKFAST,
  MealType.MORNING_SNACK,
  MealType.LUNCH,
  MealType.AFTERNOON_SNACK,
  MealType.DINNER,
];

type ConsumptionStatus = 'EXCELLENT' | 'GOOD' | 'MODERATE' | 'LOW';

function consumptionStatus(rate: number): ConsumptionStatus {
  if (rate >= 100) return 'EXCELLENT';
  if (rate >= 70) return 'GOOD';
  if (rate >= 40) return 'MODERATE';
  return 'LOW';
}

function buildDateFilter(from?: string, to?: string) {
  if (from && to && new Date(from) > new Date(to)) {
    throw new BadRequestException(
      'O parâmetro "from" não pode ser posterior a "to".',
    );
  }
  const filter: Record<string, Date> = {};
  if (from) filter.gte = new Date(from);
  if (to) filter.lte = new Date(to);
  return Object.keys(filter).length ? filter : undefined;
}

@Injectable()
export class ReportsMealsService {
  constructor(private readonly prisma: PrismaService) {}

  // ──────────────────────────────────────────────
  // M1 — GET /reports/meals
  // ──────────────────────────────────────────────
  async getMealsReport(query: MealsReportQueryDto) {
    const dateFilter = buildDateFilter(query.from, query.to);

    const mealWhere = {
      ...(dateFilter && { createdAt: dateFilter }),
      ...(query.cursusId !== undefined && { cursusId: query.cursusId }),
      ...(query.type !== undefined && { type: query.type }),
    };

    // Busca todas as refeições do período com contagens agregadas
    const meals = await this.prisma.meal.findMany({
      where: mealWhere,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        type: true,
        cursusId: true,
        quantity: true,
        createdAt: true,
        _count: {
          select: {
            receptions: true,
            mealReviews: true,
          },
        },
        mealReviews: {
          select: { rating: true },
        },
      },
    });

    if (meals.length === 0) {
      return this.emptyMealsReport(query);
    }

    // Monta dados por refeição (agregação em memória — O(n))
    const mealRows = meals.map((m) => {
      const received = m._count.receptions;
      const remaining = Math.max(0, m.quantity - received);
      const adherenceRate =
        m.quantity > 0 ? Math.round((received / m.quantity) * 100) : 0;

      const ratingCount = m.mealReviews.length;
      const ratingSum = m.mealReviews.reduce((s, r) => s + r.rating, 0);
      const averageRating =
        ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0;

      return {
        id: m.id,
        name: m.name,
        type: m.type,
        cursusId: m.cursusId,
        createdAt: m.createdAt,
        quantity: m.quantity,
        received,
        remaining,
        adherenceRate,
        averageRating,
        ratingCount,
        consumptionStatus: consumptionStatus(adherenceRate),
      };
    });

    // Totais globais
    const totalQuantity = mealRows.reduce((s, m) => s + m.quantity, 0);
    const totalReceived = mealRows.reduce((s, m) => s + m.received, 0);
    const totalRemaining = mealRows.reduce((s, m) => s + m.remaining, 0);
    const totalRatingCount = mealRows.reduce((s, m) => s + m.ratingCount, 0);
    const totalRatingSum = mealRows.reduce(
      (s, m) => s + m.averageRating * m.ratingCount,
      0,
    );
    const unratedMeals = mealRows.filter((m) => m.ratingCount === 0).length;

    const adherenceRate =
      totalQuantity > 0 ? Math.round((totalReceived / totalQuantity) * 100) : 0;

    const averageRating =
      totalRatingCount > 0
        ? Math.round((totalRatingSum / totalRatingCount) * 10) / 10
        : 0;

    const averageReceivedPerMeal =
      mealRows.length > 0 ? Math.round(totalReceived / mealRows.length) : 0;

    // byType — sempre os 5 tipos, zero quando não houver dados
    const byType = ALL_MEAL_TYPES.map((mealType) => {
      const rows = mealRows.filter((m) => m.type === mealType);
      const typeReceived = rows.reduce((s, m) => s + m.received, 0);
      const typeQuantity = rows.reduce((s, m) => s + m.quantity, 0);
      const typeRatingCount = rows.reduce((s, m) => s + m.ratingCount, 0);
      const typeRatingSum = rows.reduce(
        (s, m) => s + m.averageRating * m.ratingCount,
        0,
      );

      return {
        type: mealType,
        meals: rows.length,
        quantity: typeQuantity,
        received: typeReceived,
        adherenceRate:
          typeQuantity > 0
            ? Math.round((typeReceived / typeQuantity) * 100)
            : 0,
        percentage:
          totalReceived > 0
            ? Math.round((typeReceived / totalReceived) * 100)
            : 0,
        averageRating:
          typeRatingCount > 0
            ? Math.round((typeRatingSum / typeRatingCount) * 10) / 10
            : 0,
        ratingCount: typeRatingCount,
      };
    });

    // Top 5 por adherenceRate
    const top = [...mealRows]
      .sort((a, b) => b.adherenceRate - a.adherenceRate)
      .slice(0, 5)
      .map((m) => ({
        id: m.id,
        name: m.name,
        type: m.type,
        adherenceRate: m.adherenceRate,
        received: m.received,
      }));

    // Highlights
    const mostConsumedTypeStat = byType.reduce((best, t) =>
      t.received > best.received ? t : best,
    );

    const topByReceived = [...mealRows].sort(
      (a, b) => b.received - a.received,
    )[0];

    const ratedMeals = mealRows.filter((m) => m.ratingCount > 0);
    const bestRated =
      ratedMeals.length > 0
        ? [...ratedMeals].sort((a, b) => b.averageRating - a.averageRating)[0]
        : null;

    const period = {
      from: query.from ?? null,
      to: query.to ?? null,
    };

    return {
      period,
      totals: {
        meals: mealRows.length,
        quantity: totalQuantity,
        received: totalReceived,
        remaining: totalRemaining,
        adherenceRate,
        averageReceivedPerMeal,
        averageRating,
        ratingCount: totalRatingCount,
        unratedMeals,
      },
      byType,
      top,
      highlights: {
        mostConsumedType:
          mostConsumedTypeStat.received > 0 ? mostConsumedTypeStat.type : null,
        topByReceived: topByReceived
          ? {
              id: topByReceived.id,
              name: topByReceived.name,
              received: topByReceived.received,
            }
          : null,
        bestRated: bestRated
          ? {
              id: bestRated.id,
              name: bestRated.name,
              averageRating: bestRated.averageRating,
            }
          : null,
      },
      meals: mealRows,
    };
  }

  // ──────────────────────────────────────────────
  // M2 — GET /reports/meals/timeline
  // ──────────────────────────────────────────────
  async getMealsTimeline(query: MealsTimelineQueryDto) {
    const validGroupBy: TimelineGroupBy[] = ['meal', 'day', 'week', 'month'];
    const groupBy: TimelineGroupBy = query.groupBy ?? 'day';

    if (!validGroupBy.includes(groupBy)) {
      throw new BadRequestException(
        'groupBy inválido. Use: meal, day, week, month.',
      );
    }

    const dateFilter = buildDateFilter(query.from, query.to);

    const mealWhere = {
      ...(dateFilter && { createdAt: dateFilter }),
      ...(query.cursusId !== undefined && { cursusId: query.cursusId }),
      ...(query.type !== undefined && { type: query.type }),
    };

    const meals = await this.prisma.meal.findMany({
      where: mealWhere,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        type: true,
        quantity: true,
        createdAt: true,
        _count: { select: { receptions: true } },
        mealReviews: { select: { rating: true } },
      },
    });

    if (groupBy === 'meal') {
      const points = meals.map((m) => {
        const received = m._count.receptions;
        const remaining = Math.max(0, m.quantity - received);
        const adherenceRate =
          m.quantity > 0 ? Math.round((received / m.quantity) * 100) : 0;
        const ratingCount = m.mealReviews.length;
        const ratingSum = m.mealReviews.reduce((s, r) => s + r.rating, 0);
        const averageRating =
          ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0;

        return {
          mealId: m.id,
          name: m.name,
          type: m.type,
          // Mesmo fuso (Africa/Luanda) dos agrupamentos day/week/month
          date: this.getIntervalKey(m.createdAt, 'day'),
          meals: 1,
          quantity: m.quantity,
          received,
          remaining,
          adherenceRate,
          averageRating,
        };
      });

      return { groupBy, points };
    }

    // Para day/week/month: agrupa e preenche intervalos sem refeições com zeros
    const grouped = this.groupMealsByInterval(meals, groupBy);
    const points = this.fillGaps(grouped, groupBy, query.from, query.to, meals);

    return { groupBy, points };
  }

  // ──────────────────────────────────────────────
  // M3 — GET /reports/meals/ratings
  // ──────────────────────────────────────────────
  async getMealsRatings(query: MealsRatingsQueryDto) {
    const dateFilter = buildDateFilter(query.from, query.to);
    const limit = query.limit ?? 10;

    const mealWhere = {
      ...(dateFilter && { createdAt: dateFilter }),
      ...(query.cursusId !== undefined && { cursusId: query.cursusId }),
      ...(query.type !== undefined && { type: query.type }),
    };

    // Busca todas as refeições com reviews do período
    const meals = await this.prisma.meal.findMany({
      where: {
        ...mealWhere,
        mealReviews: { some: {} }, // apenas refeições com pelo menos uma avaliação no ranking
      },
      select: {
        id: true,
        name: true,
        type: true,
        quantity: true,
        mealReviews: { select: { rating: true } },
      },
    });

    // Distribuição global (1–5), incluindo refeições sem reviews no conteo geral
    // Buscamos reviews separadamente para ter todas (inclusive de refeições não listadas)
    const allReviews = await this.prisma.mealReview.findMany({
      where: {
        meal: mealWhere,
      },
      select: { rating: true },
    });

    const distribution = [1, 2, 3, 4, 5].map((star) => ({
      rating: star,
      count: allReviews.filter((r) => r.rating === star).length,
    }));

    const ratingCount = allReviews.length;
    const ratingSum = allReviews.reduce((s, r) => s + r.rating, 0);
    const averageRating =
      ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0;

    // Conta refeições sem nenhuma avaliação no período
    const totalMealsInPeriod = await this.prisma.meal.count({
      where: mealWhere,
    });
    const ratedMealsCount = await this.prisma.meal.count({
      where: {
        ...mealWhere,
        mealReviews: { some: {} },
      },
    });
    const unratedMeals = totalMealsInPeriod - ratedMealsCount;

    // Ranking: por averageRating desc, desempate por ratingCount desc
    const ranking = meals
      .map((m) => {
        const count = m.mealReviews.length;
        const sum = m.mealReviews.reduce((s, r) => s + r.rating, 0);
        const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;

        return {
          id: m.id,
          name: m.name,
          type: m.type,
          quantity: m.quantity,
          averageRating: avg,
          ratingCount: count,
        };
      })
      .sort((a, b) =>
        b.averageRating !== a.averageRating
          ? b.averageRating - a.averageRating
          : b.ratingCount - a.ratingCount,
      )
      .slice(0, limit);

    return {
      averageRating,
      ratingCount,
      unratedMeals,
      distribution,
      ranking,
    };
  }

  // ──────────────────────────────────────────────
  // Helpers privados
  // ──────────────────────────────────────────────

  private groupMealsByInterval(
    meals: Array<{
      id: string;
      quantity: number;
      createdAt: Date;
      _count: { receptions: number };
      mealReviews: Array<{ rating: number }>;
    }>,
    groupBy: 'day' | 'week' | 'month',
  ): Map<
    string,
    {
      meals: number;
      quantity: number;
      received: number;
      ratingSum: number;
      ratingCount: number;
    }
  > {
    const map = new Map<
      string,
      {
        meals: number;
        quantity: number;
        received: number;
        ratingSum: number;
        ratingCount: number;
      }
    >();

    for (const m of meals) {
      const key = this.getIntervalKey(m.createdAt, groupBy);
      const existing = map.get(key) ?? {
        meals: 0,
        quantity: 0,
        received: 0,
        ratingSum: 0,
        ratingCount: 0,
      };

      existing.meals++;
      existing.quantity += m.quantity;
      existing.received += m._count.receptions;
      existing.ratingCount += m.mealReviews.length;
      existing.ratingSum += m.mealReviews.reduce((s, r) => s + r.rating, 0);

      map.set(key, existing);
    }

    return map;
  }

  private getIntervalKey(
    date: Date,
    groupBy: 'day' | 'week' | 'month',
  ): string {
    // Usa fuso Africa/Luanda (UTC+1) para agrupamentos
    const luandaOffset = 60; // minutos
    const adjusted = new Date(date.getTime() + luandaOffset * 60 * 1000);
    const y = adjusted.getUTCFullYear();
    const m = String(adjusted.getUTCMonth() + 1).padStart(2, '0');
    const d = String(adjusted.getUTCDate()).padStart(2, '0');

    if (groupBy === 'day') return `${y}-${m}-${d}`;
    if (groupBy === 'month') return `${y}-${m}`;

    // week: ISO week (segunda-feira como início)
    const dayOfWeek = adjusted.getUTCDay(); // 0=domingo
    const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(adjusted);
    monday.setUTCDate(adjusted.getUTCDate() + daysToMonday);
    const wy = monday.getUTCFullYear();
    const wm = String(monday.getUTCMonth() + 1).padStart(2, '0');
    const wd = String(monday.getUTCDate()).padStart(2, '0');
    return `${wy}-${wm}-${wd}`;
  }

  private fillGaps(
    grouped: Map<
      string,
      {
        meals: number;
        quantity: number;
        received: number;
        ratingSum: number;
        ratingCount: number;
      }
    >,
    groupBy: 'day' | 'week' | 'month',
    from?: string,
    to?: string,
    rawMeals?: Array<{ createdAt: Date }>,
  ): Array<Record<string, unknown>> {
    if (grouped.size === 0) return [];

    // Determina range de chaves a gerar
    const sortedKeys = [...grouped.keys()].sort();
    const firstKey = from
      ? this.getIntervalKey(new Date(from), groupBy)
      : sortedKeys[0];
    const lastKey = to
      ? this.getIntervalKey(new Date(to), groupBy)
      : sortedKeys[sortedKeys.length - 1];

    const allKeys = this.generateIntervalKeys(firstKey, lastKey, groupBy);

    return allKeys.map((key) => {
      const data = grouped.get(key);
      const received = data?.received ?? 0;
      const quantity = data?.quantity ?? 0;
      const ratingCount = data?.ratingCount ?? 0;
      const ratingSum = data?.ratingSum ?? 0;

      return {
        date: key,
        meals: data?.meals ?? 0,
        quantity,
        received,
        remaining: Math.max(0, quantity - received),
        adherenceRate:
          quantity > 0 ? Math.round((received / quantity) * 100) : 0,
        averageRating:
          ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : 0,
      };
    });
  }

  private generateIntervalKeys(
    start: string,
    end: string,
    groupBy: 'day' | 'week' | 'month',
  ): string[] {
    const keys: string[] = [];
    let current = this.keyToDate(start, groupBy);
    const endDate = this.keyToDate(end, groupBy);

    while (current <= endDate) {
      keys.push(this.getIntervalKey(current, groupBy));

      if (groupBy === 'day') {
        current = new Date(current.getTime() + 24 * 60 * 60 * 1000);
      } else if (groupBy === 'week') {
        current = new Date(current.getTime() + 7 * 24 * 60 * 60 * 1000);
      } else {
        // month
        const next = new Date(current);
        next.setUTCMonth(next.getUTCMonth() + 1);
        current = next;
      }
    }

    return keys;
  }

  private keyToDate(key: string, groupBy: 'day' | 'week' | 'month'): Date {
    if (groupBy === 'month') {
      return new Date(`${key}-01T00:00:00Z`);
    }
    return new Date(`${key}T00:00:00Z`);
  }

  private emptyMealsReport(query: MealsReportQueryDto) {
    return {
      period: { from: query.from ?? null, to: query.to ?? null },
      totals: {
        meals: 0,
        quantity: 0,
        received: 0,
        remaining: 0,
        adherenceRate: 0,
        averageReceivedPerMeal: 0,
        averageRating: 0,
        ratingCount: 0,
        unratedMeals: 0,
      },
      byType: ALL_MEAL_TYPES.map((type) => ({
        type,
        meals: 0,
        quantity: 0,
        received: 0,
        adherenceRate: 0,
        percentage: 0,
        averageRating: 0,
        ratingCount: 0,
      })),
      top: [],
      highlights: {
        mostConsumedType: null,
        topByReceived: null,
        bestRated: null,
      },
      meals: [],
    };
  }
}
