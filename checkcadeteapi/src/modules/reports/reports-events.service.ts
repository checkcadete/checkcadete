import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { IntraService } from '../integrations/intra/intra.service';
import { ReportPeriodDto } from './dto/report-period.dto';
import { EventAttendeesQueryDto } from './dto/event-attendees-query.dto';

type OccupancyStatus = 'FULL' | 'GOOD' | 'MODERATE' | 'LOW';

function occupancyStatus(rate: number): OccupancyStatus {
  if (rate >= 100) return 'FULL';
  if (rate >= 75) return 'GOOD';
  if (rate >= 50) return 'MODERATE';
  return 'LOW';
}

function buildPeriodFilter(from?: string, to?: string) {
  if (from && to && new Date(from) > new Date(to)) {
    throw new BadRequestException('O parâmetro "from" não pode ser posterior a "to".');
  }

  const filter: Record<string, unknown> = {};
  if (from) filter.gte = new Date(from);
  if (to) filter.lte = new Date(to);
  return Object.keys(filter).length ? filter : undefined;
}

@Injectable()
export class ReportsEventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly intraService: IntraService,
  ) {}

  // ──────────────────────────────────────────────
  // E1 — GET /reports/events
  // ──────────────────────────────────────────────
  async getEventsReport(dto: ReportPeriodDto, requestUser: any) {
    const periodFilter = buildPeriodFilter(dto.from, dto.to);

    const now = new Date();

    // Busca todos os eventos terminados da Intra que estão no período
    // A Intra é a fonte de verdade para os dados do evento (nome, capacidade, etc.)
    // Os dados de presença vêm do banco local.
    // Como a Intra não tem endpoint de aggregação, buscamos os attendances locais
    // agrupados por eventId e cruzamos com a API da Intra por eventId.

    // 1. Agrega presenças do banco local, filtrando por eventId
    const attendanceGroups = await this.prisma.eventAttendance.groupBy({
      by: ['eventId'],
      _count: {
        id: true, // total registered (cada registro = 1 inscrição com check-in ou não)
      },
    });

    // Obtem todos eventIds únicos dos registros de presença dentro do período
    // Como EventAttendance não tem data do evento, precisamos usar as EventRatings
    // que têm eventId, mas também não têm datas. A fonte de datas é a Intra.
    // Estratégia: usamos SQL raw para agregar diretamente com filtro de período
    // via JOIN com intraId, mas como os eventos vivem na Intra, fazemos:
    // → buscamos attendances agrupados, depois filtramos via dados da Intra.
    // Porém isso implicaria N chamadas. A especificação diz para agregar no DB.
    //
    // Decisão de arquitetura: EventAttendance tem eventId (Int, referência Intra).
    // Não temos tabela local de eventos. Por isso vamos:
    // 1. Buscar todos os eventIds com atividade no DB local
    // 2. Para cada eventId, buscar dados da Intra em batch (via getEventById)
    //    — mas isso seria N+1.
    //
    // Solução pragmática respeitando a restrição "sem N+1":
    // Usamos a Intra paginada para obter a lista de eventos terminados no período,
    // depois fazemos UM único `findMany` no DB para todos os eventIds.

    const period = {
      from: dto.from
        ? new Date(dto.from).toISOString()
        : new Date(0).toISOString(),
      to: dto.to ? new Date(dto.to).toISOString() : now.toISOString(),
    };

    // Busca eventos da Intra já terminados no período (paginação automática)
    const intraEvents = await this.fetchAllIntraEventsPast(
      requestUser,
      dto.from,
      dto.to,
    );

    if (intraEvents.length === 0) {
      return this.emptyEventsReport(period);
    }

    const eventIds = intraEvents.map((e) => e.id);

    // UM único query para todos os registros de presença dos eventos do período
    const allAttendances = await this.prisma.eventAttendance.findMany({
      where: { eventId: { in: eventIds } },
      select: {
        eventId: true,
        checkedInAt: true,
        checkedOutAt: true,
      },
    });

    // UM único query para todas as avaliações dos eventos do período
    const allRatings = await this.prisma.eventRating.findMany({
      where: { eventId: { in: eventIds } },
      select: { eventId: true, rating: true },
    });

    // Agrupa por eventId (em memória — custo O(n))
    const attendanceByEvent = new Map<number, typeof allAttendances>();
    for (const a of allAttendances) {
      if (!attendanceByEvent.has(a.eventId)) {
        attendanceByEvent.set(a.eventId, []);
      }
      attendanceByEvent.get(a.eventId)!.push(a);
    }

    const ratingsByEvent = new Map<number, number[]>();
    for (const r of allRatings) {
      if (!ratingsByEvent.has(r.eventId)) {
        ratingsByEvent.set(r.eventId, []);
      }
      ratingsByEvent.get(r.eventId)!.push(r.rating);
    }

    // Monta os dados por evento
    const events = intraEvents.map((intraEvent) => {
      const attendances = attendanceByEvent.get(intraEvent.id) ?? [];
      const ratings = ratingsByEvent.get(intraEvent.id) ?? [];

      const registered = attendances.length;
      const present = attendances.filter(
        (a) => a.checkedInAt && a.checkedOutAt,
      ).length;
      const checkinOnly = attendances.filter(
        (a) => a.checkedInAt && !a.checkedOutAt,
      ).length;
      const absent = registered - present - checkinOnly;

      const subscribers: number = intraEvent.nbr_subscribers ?? 0;
      const capacity: number = intraEvent.max_people ?? 0;
      const occupancyRate =
        capacity > 0 ? Math.round((subscribers / capacity) * 100) : 0;
      const attendanceRate =
        registered > 0 ? Math.round((present / registered) * 100) : 0;

      const avgRating =
        ratings.length > 0
          ? Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10
          : null;

      return {
        id: intraEvent.id,
        name: intraEvent.name,
        beginAt: intraEvent.begin_at,
        endAt: intraEvent.end_at,
        location: intraEvent.location ?? null,
        capacity,
        subscribers,
        occupancyRate,
        occupancyStatus: occupancyStatus(occupancyRate),
        registered,
        present,
        checkinOnly,
        absent,
        attendanceRate,
        rating: {
          average: avgRating ?? 0,
          total: ratings.length,
        },
      };
    });

    // Ordena do mais recente para o mais antigo
    events.sort(
      (a, b) =>
        new Date(b.beginAt).getTime() - new Date(a.beginAt).getTime(),
    );

    // Totais
    const totalRegistered = events.reduce((s, e) => s + e.registered, 0);
    const totalPresent = events.reduce((s, e) => s + e.present, 0);
    const totalCheckinOnly = events.reduce((s, e) => s + e.checkinOnly, 0);
    const totalAbsent = events.reduce((s, e) => s + e.absent, 0);
    const totalParticipants = events.reduce((s, e) => s + e.subscribers, 0);

    const totalAttendanceRate =
      totalRegistered > 0
        ? Math.round((totalPresent / totalRegistered) * 100)
        : 0;

    const avgOccupancyRate =
      events.length > 0
        ? Math.round(
            events.reduce((s, e) => s + e.occupancyRate, 0) / events.length,
          )
        : 0;

    // Média ponderada das avaliações (apenas eventos com avaliações)
    const eventsWithRatings = events.filter((e) => e.rating.total > 0);
    const totalRatingSum = eventsWithRatings.reduce(
      (s, e) => s + e.rating.average * e.rating.total,
      0,
    );
    const totalRatingCount = eventsWithRatings.reduce(
      (s, e) => s + e.rating.total,
      0,
    );
    const averageRating =
      totalRatingCount > 0
        ? Math.round((totalRatingSum / totalRatingCount) * 10) / 10
        : 0;

    // Buckets de ocupação
    const occupancyBuckets = { full: 0, good: 0, moderate: 0, low: 0 };
    for (const e of events) {
      if (e.occupancyRate >= 100) occupancyBuckets.full++;
      else if (e.occupancyRate >= 75) occupancyBuckets.good++;
      else if (e.occupancyRate >= 50) occupancyBuckets.moderate++;
      else occupancyBuckets.low++;
    }

    // Top 3 eventos por participantes (subscribers)
    const topEvents = [...events]
      .sort((a, b) => b.subscribers - a.subscribers)
      .slice(0, 3)
      .map((e) => ({
        id: e.id,
        name: e.name,
        participants: e.subscribers,
        occupancyRate: e.occupancyRate,
      }));

    // Até 3 eventos com occupancyRate < 50, do menor para o maior
    const attentionEvents = [...events]
      .filter((e) => e.occupancyRate < 50)
      .sort((a, b) => a.occupancyRate - b.occupancyRate)
      .slice(0, 3)
      .map((e) => ({
        id: e.id,
        name: e.name,
        participants: e.subscribers,
        occupancyRate: e.occupancyRate,
      }));

    return {
      period,
      totals: {
        events: events.length,
        registered: totalRegistered,
        present: totalPresent,
        checkinOnly: totalCheckinOnly,
        absent: totalAbsent,
        attendanceRate: totalAttendanceRate,
        participants: totalParticipants,
        averageOccupancyRate: avgOccupancyRate,
        averageRating,
      },
      occupancyBuckets,
      topEvents,
      attentionEvents,
      events,
    };
  }

  // ──────────────────────────────────────────────
  // E2 — GET /reports/events/:eventId/attendees
  // ──────────────────────────────────────────────
  async getEventAttendees(
    eventId: number,
    query: EventAttendeesQueryDto,
    requestUser: any,
  ) {
    // Verifica se o evento existe na Intra
    try {
      await this.intraService.getEventById(requestUser, eventId);
    } catch {
      throw new NotFoundException('Evento não encontrado.');
    }

    const { page, perPage, status } = query;
    const skip = (page - 1) * perPage;

    // Busca todos os registros de presença do evento
    const allAttendances = await this.prisma.eventAttendance.findMany({
      where: { eventId },
      select: {
        checkedInAt: true,
        checkedOutAt: true,
        user: {
          select: {
            id: true,
            intraId: true,
            login: true,
            displayName: true,
          },
        },
      },
    });

    // Classifica cada participante
    type AttendeeStatus = 'present' | 'checkinonly' | 'absent';
    const classified = allAttendances.map((a) => {
      let attendeeStatus: AttendeeStatus;
      if (a.checkedInAt && a.checkedOutAt) {
        attendeeStatus = 'present';
      } else if (a.checkedInAt && !a.checkedOutAt) {
        attendeeStatus = 'checkinonly';
      } else {
        attendeeStatus = 'absent';
      }

      return {
        userId: a.user.id,
        intraId: a.user.intraId,
        login: a.user.login,
        displayName: a.user.displayName,
        status: attendeeStatus,
        checkedInAt: a.checkedInAt ?? null,
        checkedOutAt: a.checkedOutAt ?? null,
      };
    });

    // Filtra por status se fornecido
    const filtered = status
      ? classified.filter((a) => a.status === status)
      : classified;

    // Ordena por displayName
    filtered.sort((a, b) => a.displayName.localeCompare(b.displayName));

    const total = filtered.length;
    const data = filtered.slice(skip, skip + perPage);

    return {
      data,
      pagination: {
        page,
        perPage,
        total,
        totalPages: Math.ceil(total / perPage),
      },
    };
  }

  // ──────────────────────────────────────────────
  // Helpers privados
  // ──────────────────────────────────────────────

  /**
   * Busca todos os eventos da Intra que já terminaram e cujo beginAt
   * está dentro do período informado.
   * Faz paginação automática para não deixar eventos de fora.
   */
  private async fetchAllIntraEventsPast(
    user: any,
    from?: string,
    to?: string,
  ): Promise<any[]> {
    const now = new Date();
    const endDate = to ? new Date(to) : now;
    // Garante que só buscamos eventos já terminados
    const effectiveTo = endDate < now ? endDate : now;

    // A Intra exige range[begin_at] no formato "min,max"; só com o início responde 400.
    const rangeBegin = from
      ? `${new Date(from).toISOString()},${effectiveTo.toISOString()}`
      : undefined;

    const allEvents: any[] = [];
    let page = 1;
    const perPage = 100;

    while (true) {
      const response = await this.intraService.getEvents(
        user,
        rangeBegin,
        page,
        perPage,
      );

      const events: any[] = response.data ?? [];

      // Filtra eventos terminados (endAt no passado) e dentro do período
      const filtered = events.filter((e: any) => {
        if (!e.end_at) return false;
        const endAt = new Date(e.end_at);
        if (endAt > now) return false; // Ainda não terminou

        if (from && new Date(e.begin_at) < new Date(from)) return false;
        if (new Date(e.begin_at) > effectiveTo) return false;

        return true;
      });

      allEvents.push(...filtered);

      // Paginação: se veio menos que o perPage, não há mais páginas
      if (events.length < perPage) break;
      page++;
    }

    return allEvents;
  }

  private emptyEventsReport(period: { from: string; to: string }) {
    return {
      period,
      totals: {
        events: 0,
        registered: 0,
        present: 0,
        checkinOnly: 0,
        absent: 0,
        attendanceRate: 0,
        participants: 0,
        averageOccupancyRate: 0,
        averageRating: 0,
      },
      occupancyBuckets: { full: 0, good: 0, moderate: 0, low: 0 },
      topEvents: [],
      attentionEvents: [],
      events: [],
    };
  }
}
