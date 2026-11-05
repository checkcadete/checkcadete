import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { IntraService } from '../integrations/intra/intra.service';
import { MealType, Role } from '../../../generated/prisma/enums';
import {
  DEFAULT_REPORT_CURSUS_ID,
  MealsRecipientsQueryDto,
} from './dto/meals-recipients-query.dto';
import { MealsReceptionsQueryDto } from './dto/meals-receptions-query.dto';

const ALL_MEAL_TYPES: MealType[] = [
  MealType.BREAKFAST,
  MealType.MORNING_SNACK,
  MealType.LUNCH,
  MealType.AFTERNOON_SNACK,
  MealType.DINNER,
];

const MAX_RANGE_DAYS = 366;
const INTRA_BATCH_SIZE = 100; // Máximo de ids por pedido à Intra (page[size])
const INTRA_BATCH_DELAY_MS = 500; // A Intra aceita ~2 pedidos por segundo

// ACTIVE: no cursus; INACTIVE: já saiu do cursus; NOT_IN_CURSUS: nunca esteve neste cursus;
// STAFF: conta de staff; null: não foi possível consultar a Intra
export type RecipientSituation =
  'ACTIVE' | 'INACTIVE' | 'NOT_IN_CURSUS' | 'STAFF';

type CountByType = Record<MealType, number>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const emptyByType = (): CountByType =>
  Object.fromEntries(ALL_MEAL_TYPES.map((type) => [type, 0])) as CountByType;

// Datas no fuso de Luanda, para os dias e meses do relatório baterem com o calendário local
const luandaFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Luanda',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function luandaParts(date: Date) {
  const parts = Object.fromEntries(
    luandaFormatter.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
    month: `${parts.year}-${parts.month}`,
  };
}

// Todos os meses (YYYY-MM) entre duas datas, para o frontend ter sempre as mesmas colunas
function monthsBetween(from: Date, to: Date): string[] {
  const [startYear, startMonth] = luandaParts(from)
    .month.split('-')
    .map(Number);
  const end = luandaParts(to).month;
  const months: string[] = [];

  for (let year = startYear, month = startMonth; ; month++) {
    if (month > 12) {
      year++;
      month = 1;
    }
    const key = `${year}-${String(month).padStart(2, '0')}`;
    months.push(key);
    if (key >= end) break;
  }

  return months;
}

function parsePeriod(query: MealsRecipientsQueryDto) {
  const from = new Date(query.from);
  const to = new Date(query.to);

  if (from > to) {
    throw new BadRequestException(
      'O parâmetro "from" não pode ser posterior a "to".',
    );
  }
  if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * 24 * 60 * 60 * 1000) {
    throw new BadRequestException(
      `O período não pode ter mais de ${MAX_RANGE_DAYS} dias.`,
    );
  }

  return { from, to };
}

@Injectable()
export class ReportsMealsRecipientsService {
  private readonly logger = new Logger(ReportsMealsRecipientsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly intraService: IntraService,
  ) {}

  // ──────────────────────────────────────────────
  // M4 — GET /reports/meals/recipients
  // Uma linha por estudante que recebeu pelo menos uma refeição no período
  // ──────────────────────────────────────────────
  async getRecipients(query: MealsRecipientsQueryDto, requestUserId: string) {
    const { from, to } = parsePeriod(query);
    const mealWhere = this.mealWhere(query, from, to);
    const months = monthsBetween(from, to);

    const [meals, receptions] = await Promise.all([
      this.prisma.meal.findMany({
        where: mealWhere,
        select: {
          type: true,
          quantity: true,
          createdAt: true,
          _count: { select: { receptions: true } },
        },
      }),
      this.prisma.mealReception.findMany({
        where: { meal: mealWhere },
        select: {
          receivedAt: true,
          meal: { select: { type: true, createdAt: true } },
          user: {
            select: {
              id: true,
              intraId: true,
              login: true,
              displayName: true,
              email: true,
              role: true,
            },
          },
        },
      }),
    ]);

    const byStudent = new Map<
      string,
      {
        user: (typeof receptions)[number]['user'];
        byType: CountByType;
        byMonth: Record<string, number>;
        total: number;
        firstReceivedAt: Date;
        lastReceivedAt: Date;
      }
    >();
    const totalsByType = emptyByType();
    const totalsByMonth: Record<string, number> = Object.fromEntries(
      months.map((m) => [m, 0]),
    );

    for (const { receivedAt, meal, user } of receptions) {
      const month = luandaParts(meal.createdAt).month;

      let row = byStudent.get(user.id);
      if (!row) {
        row = {
          user,
          byType: emptyByType(),
          byMonth: Object.fromEntries(months.map((m) => [m, 0])),
          total: 0,
          firstReceivedAt: receivedAt,
          lastReceivedAt: receivedAt,
        };
        byStudent.set(user.id, row);
      }

      row.byType[meal.type]++;
      row.byMonth[month] = (row.byMonth[month] ?? 0) + 1;
      row.total++;
      if (receivedAt < row.firstReceivedAt) row.firstReceivedAt = receivedAt;
      if (receivedAt > row.lastReceivedAt) row.lastReceivedAt = receivedAt;

      totalsByType[meal.type]++;
      totalsByMonth[month] = (totalsByMonth[month] ?? 0) + 1;
    }

    // Sobras: o que foi preparado e ninguém levantou (nunca negativo por refeição)
    let totalQuantity = 0;
    let totalRemaining = 0;
    const remainingByType = emptyByType();
    const remainingByMonth: Record<string, number> = Object.fromEntries(
      months.map((m) => [m, 0]),
    );

    for (const meal of meals) {
      const remaining = Math.max(0, meal.quantity - meal._count.receptions);
      const month = luandaParts(meal.createdAt).month;

      totalQuantity += meal.quantity;
      totalRemaining += remaining;
      remainingByType[meal.type] += remaining;
      remainingByMonth[month] = (remainingByMonth[month] ?? 0) + remaining;
    }

    const rows = [...byStudent.values()].sort(
      (a, b) =>
        a.user.displayName.localeCompare(b.user.displayName, 'pt', {
          sensitivity: 'base',
        }) || a.user.login.localeCompare(b.user.login),
    );

    // Sem filtro de cursus, o nível e a situação são os do 42cursus
    const intraCursusId = query.cursusId ?? DEFAULT_REPORT_CURSUS_ID;
    const intra = await this.lookupIntra(
      requestUserId,
      intraCursusId,
      rows
        .filter((r) => r.user.role === Role.STUDENT)
        .map((r) => r.user.intraId),
    );

    return {
      period: {
        from: from.toISOString(),
        to: to.toISOString(),
        timezone: 'Africa/Luanda',
      },
      filters: { cursusId: query.cursusId ?? null, type: query.type ?? null },
      generatedAt: new Date().toISOString(),
      months,
      mealTypes: query.type ? [query.type] : ALL_MEAL_TYPES,
      intra: {
        available: intra.available,
        message: intra.message,
        cursusId: intraCursusId,
      },
      totals: {
        students: rows.length,
        mealsServed: meals.length,
        quantity: totalQuantity,
        receptions: receptions.length,
        remaining: totalRemaining,
        byType: totalsByType,
        byMonth: totalsByMonth,
        remainingByType,
        remainingByMonth,
      },
      students: rows.map((row, index) => {
        const cursusUser = intra.byIntraId.get(row.user.intraId);

        return {
          position: index + 1,
          userId: row.user.id,
          intraId: row.user.intraId,
          login: row.user.login,
          displayName: row.user.displayName,
          email: row.user.email,
          role: row.user.role,
          level: cursusUser?.level ?? null,
          situation: this.situation(row.user.role, intra.available, cursusUser),
          byType: row.byType,
          byMonth: row.byMonth,
          total: row.total,
          firstReceivedAt: row.firstReceivedAt.toISOString(),
          lastReceivedAt: row.lastReceivedAt.toISOString(),
        };
      }),
    };
  }

  // ──────────────────────────────────────────────
  // M5 — GET /reports/meals/receptions
  // Uma linha por refeição recebida (detalhe)
  // ──────────────────────────────────────────────
  async getReceptions(query: MealsReceptionsQueryDto) {
    const { from, to } = parsePeriod(query);

    const receptions = await this.prisma.mealReception.findMany({
      where: {
        meal: this.mealWhere(query, from, to),
        ...(query.login && { user: { login: query.login } }),
      },
      orderBy: [{ meal: { createdAt: 'asc' } }, { receivedAt: 'asc' }],
      select: {
        id: true,
        receivedAt: true,
        meal: { select: { id: true, name: true, type: true, createdAt: true } },
        user: {
          select: { id: true, intraId: true, login: true, displayName: true },
        },
      },
    });

    return {
      period: {
        from: from.toISOString(),
        to: to.toISOString(),
        timezone: 'Africa/Luanda',
      },
      filters: {
        cursusId: query.cursusId ?? null,
        type: query.type ?? null,
        login: query.login ?? null,
      },
      generatedAt: new Date().toISOString(),
      total: receptions.length,
      receptions: receptions.map(({ id, receivedAt, meal, user }) => {
        const served = luandaParts(meal.createdAt);
        const received = luandaParts(receivedAt);

        return {
          id,
          mealId: meal.id,
          mealName: meal.name,
          mealType: meal.type,
          servedAt: meal.createdAt.toISOString(),
          servedDate: served.date,
          servedTime: served.time,
          receivedAt: receivedAt.toISOString(),
          receivedDate: received.date,
          receivedTime: received.time,
          userId: user.id,
          intraId: user.intraId,
          login: user.login,
          displayName: user.displayName,
        };
      }),
    };
  }

  // ──────────────────────────────────────────────
  // Helpers privados
  // ──────────────────────────────────────────────

  private mealWhere(query: MealsRecipientsQueryDto, from: Date, to: Date) {
    return {
      createdAt: { gte: from, lte: to },
      ...(query.cursusId !== undefined && { cursusId: query.cursusId }),
      ...(query.type && { type: query.type }),
    };
  }

  private situation(
    role: Role,
    intraAvailable: boolean,
    cursusUser: { endAt: string | null } | undefined,
  ): RecipientSituation | null {
    if (role !== Role.STUDENT) return 'STAFF';
    if (!intraAvailable) return null;
    if (!cursusUser) return 'NOT_IN_CURSUS';
    return !cursusUser.endAt || new Date(cursusUser.endAt) > new Date()
      ? 'ACTIVE'
      : 'INACTIVE';
  }

  // Nível e situação no cursus vêm da Intra, em lotes de 100 ids, com o token do staff.
  // Se a Intra falhar, o relatório segue sem estes dois campos em vez de falhar todo.
  private async lookupIntra(
    requestUserId: string,
    cursusId: number,
    intraIds: number[],
  ) {
    const byIntraId = new Map<
      number,
      { level: number; endAt: string | null }
    >();

    try {
      for (let i = 0; i < intraIds.length; i += INTRA_BATCH_SIZE) {
        if (i > 0) await sleep(INTRA_BATCH_DELAY_MS);

        const { data } = await this.intraService.getCursusUsersByIds(
          requestUserId,
          cursusId,
          intraIds.slice(i, i + INTRA_BATCH_SIZE),
          false,
        );

        for (const cursusUser of data) {
          if (cursusUser.user?.id) {
            byIntraId.set(cursusUser.user.id, {
              level: Math.round(cursusUser.level * 100) / 100,
              endAt: cursusUser.end_at,
            });
          }
        }
      }

      return { available: true, message: null, byIntraId };
    } catch (error) {
      this.logger.warn(
        `Relatório de refeições sem dados da Intra: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        available: false,
        message:
          'Não foi possível consultar a Intra. O nível e a situação ficam vazios.',
        byIntraId: new Map<number, { level: number; endAt: string | null }>(),
      };
    }
  }
}
