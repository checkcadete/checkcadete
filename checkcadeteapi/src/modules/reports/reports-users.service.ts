import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Role } from '../../../generated/prisma/enums';
import { ReportsEventsService } from './reports-events.service';
import { UsersActivityQueryDto } from './dto/users-activity-query.dto';

export interface UserActivityRow {
  userId: string;
  intraId: number;
  login: string;
  displayName: string;
  role: Role;
  /** Eventos do período em que fez check-in. */
  eventCheckIns: number;
  /** Refeições do período que levantou. */
  mealReceptions: number;
  /** Refeições do período que avaliou (só avaliações não anónimas). */
  mealReviews: number;
  total: number;
}

type Counters = Pick<
  UserActivityRow,
  'eventCheckIns' | 'mealReceptions' | 'mealReviews'
>;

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
export class ReportsUsersService {
  private readonly logger = new Logger(ReportsUsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventsService: ReportsEventsService,
  ) {}

  // ──────────────────────────────────────────────
  // U1 — GET /reports/users/activity
  // Actividade por utilizador no período, agregada na base de dados:
  // check-ins em eventos, levantamentos e avaliações de refeições.
  // Os períodos seguem os mesmos critérios de GET /reports/events (eventos
  // terminados com início no período) e GET /reports/meals (refeições criadas
  // no período, todos os cursus).
  // ──────────────────────────────────────────────
  async getUsersActivity(query: UsersActivityQueryDto, requestUser: any) {
    const dateFilter = buildDateFilter(query.from, query.to);
    const mealWhere = dateFilter ? { createdAt: dateFilter } : {};

    // Os eventos vivem na Intra. Se a Intra falhar, o relatório segue só com
    // as refeições e assinala que os check-ins ficaram de fora.
    const events = await this.loadEventIds(requestUser, query.from, query.to);

    const [checkIns, receptions, reviews, anonymousReviews] = await Promise.all(
      [
        // Sem eventos, `in: []` não devolve linhas
        this.prisma.eventAttendance.groupBy({
          by: ['userId'],
          where: {
            eventId: { in: events.ids },
            checkedInAt: { not: null },
          },
          _count: { _all: true },
        }),
        this.prisma.mealReception.groupBy({
          by: ['userId'],
          where: { meal: mealWhere },
          _count: { _all: true },
        }),
        // Avaliações anónimas não se atribuem a ninguém: só entram no total
        this.prisma.mealReview.groupBy({
          by: ['userId'],
          where: { meal: mealWhere, isAnonymous: false },
          _count: { _all: true },
        }),
        this.prisma.mealReview.count({
          where: { meal: mealWhere, isAnonymous: true },
        }),
      ],
    );

    const counters = new Map<string, Counters>();
    const bump = (
      rows: Array<{ userId: string; _count: { _all: number } }>,
      field: keyof Counters,
    ) => {
      for (const row of rows) {
        const current = counters.get(row.userId) ?? {
          eventCheckIns: 0,
          mealReceptions: 0,
          mealReviews: 0,
        };
        current[field] += row._count._all;
        counters.set(row.userId, current);
      }
    };

    bump(checkIns, 'eventCheckIns');
    bump(receptions, 'mealReceptions');
    bump(reviews, 'mealReviews');

    const users =
      counters.size > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: [...counters.keys()] } },
            select: {
              id: true,
              intraId: true,
              login: true,
              displayName: true,
              role: true,
            },
          })
        : [];

    const rows: UserActivityRow[] = users.map((user) => {
      const c = counters.get(user.id)!;
      return {
        userId: user.id,
        intraId: user.intraId,
        login: user.login,
        displayName: user.displayName,
        role: user.role,
        eventCheckIns: c.eventCheckIns,
        mealReceptions: c.mealReceptions,
        mealReviews: c.mealReviews,
        total: c.eventCheckIns + c.mealReceptions + c.mealReviews,
      };
    });

    rows.sort(
      (a, b) =>
        b.total - a.total ||
        a.displayName.localeCompare(b.displayName, 'pt', {
          sensitivity: 'base',
        }) ||
        a.login.localeCompare(b.login),
    );

    const sum = (field: keyof Counters) =>
      rows.reduce((total, row) => total + row[field], 0);
    const countWith = (field: keyof Counters) =>
      rows.filter((row) => row[field] > 0).length;

    return {
      period: { from: query.from ?? null, to: query.to ?? null },
      generatedAt: new Date().toISOString(),
      events: {
        available: events.available,
        message: events.message,
        count: events.ids.length,
      },
      totals: {
        activeUsers: rows.length,
        usersWithEventCheckIns: countWith('eventCheckIns'),
        usersWithMealReceptions: countWith('mealReceptions'),
        usersWithMealReviews: countWith('mealReviews'),
        eventCheckIns: sum('eventCheckIns'),
        mealReceptions: sum('mealReceptions'),
        mealReviews: sum('mealReviews'),
        anonymousMealReviews: anonymousReviews,
      },
      users: rows.slice(0, query.limit),
    };
  }

  private async loadEventIds(
    requestUser: any,
    from?: string,
    to?: string,
  ): Promise<{ available: boolean; message: string | null; ids: number[] }> {
    try {
      const events = await this.eventsService.fetchEndedIntraEvents(
        requestUser,
        from,
        to,
      );
      return {
        available: true,
        message: null,
        ids: events.map((event: { id: number }) => event.id),
      };
    } catch (error) {
      this.logger.warn(
        `Actividade por utilizador sem eventos da Intra: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        available: false,
        message:
          'Não foi possível consultar os eventos na Intra. Os check-ins em eventos ficam de fora.',
        ids: [],
      };
    }
  }
}
