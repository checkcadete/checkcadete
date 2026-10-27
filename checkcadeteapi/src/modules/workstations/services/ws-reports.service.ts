import { BadRequestException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';
import { WsTicketStatus } from '../../../../generated/prisma/enums';

import { ACTIVE_STATUSES } from '../domain/ticket-workflow';
import {
    WS_REPORT_DEFAULT_DAYS,
    WS_REPORT_MAX_DAYS,
    WS_SLA_HOURS,
    WS_TIMEZONE,
} from '../workstations.constants';
import { WsReportQueryDto, WsTopWorkstationsQueryDto } from '../dto/report.dto';

import { WsUsersService } from './ws-users.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const CSV_MAX_ROWS = 10_000;
const UTF8_BOM = String.fromCharCode(0xfeff); // O Excel só lê o CSV como UTF-8 (acentos) com este marcador

interface Range {
    from: Date;
    to: Date;
    clusterId?: string;
}

const round = (value: number | null, digits = 1) =>
    value === null || Number.isNaN(value) ? null : Math.round(value * 10 ** digits) / 10 ** digits;

const percent = (part: number, total: number) => (total > 0 ? round((part / total) * 100) : null);

// Dia local (YYYY-MM-DD) de uma data
const localDay = (date: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: WS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(date);

// Todos os dias locais entre from e to (para as séries não terem buracos)
function daysBetween(from: Date, to: Date): string[] {
    const days: string[] = [];
    const cursor = new Date(`${localDay(from)}T00:00:00Z`);
    const last = new Date(`${localDay(to)}T00:00:00Z`);

    while (cursor <= last) {
        days.push(cursor.toISOString().slice(0, 10));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return days;
}

function csvCell(value: string | number | Date | null | undefined): string {
    if (value === null || value === undefined) {
        return '';
    }

    const text = value instanceof Date ? value.toISOString() : String(value);
    return /[",;\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Relatórios do SGA para o staff e a direcção. Os tickets entram no período pela data de criação.
@Injectable()
export class WsReportsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly users: WsUsersService,
    ) { }

    async summary(query: WsReportQueryDto) {
        const range = this.range(query);

        const [row] = await this.prisma.$queryRaw<{
            created: number;
            blocking: number;
            acknowledged: number;
            acknowledgedWithinSla: number;
            resolved: number;
            resolvedWithinSla: number;
            rejected: number;
            stillActive: number;
            recurrent: number;
            confirmations: number;
            mttaAvgHours: number | null;
            mttaMedianHours: number | null;
            mttrAvgHours: number | null;
            mttrMedianHours: number | null;
        }[]>`
            SELECT
                COUNT(*)::int AS "created",
                COUNT(*) FILTER (WHERE t."impact" = 'BLOCKING')::int AS "blocking",
                COUNT(t."acknowledgedAt")::int AS "acknowledged",
                COUNT(*) FILTER (
                    WHERE t."acknowledgedAt" - t."createdAt" <= make_interval(hours => ${WS_SLA_HOURS.acknowledge}::int)
                )::int AS "acknowledgedWithinSla",
                COUNT(t."resolvedAt")::int AS "resolved",
                COUNT(*) FILTER (
                    WHERE t."resolvedAt" - t."createdAt" <= CASE WHEN t."impact" = 'BLOCKING'
                        THEN make_interval(hours => ${WS_SLA_HOURS.resolve.BLOCKING}::int)
                        ELSE make_interval(hours => ${WS_SLA_HOURS.resolve.PARTIAL}::int) END
                )::int AS "resolvedWithinSla",
                COUNT(*) FILTER (WHERE t."status" = 'REJECTED')::int AS "rejected",
                COUNT(*) FILTER (WHERE t."status" IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'WAITING_PARTS'))::int AS "stillActive",
                COUNT(*) FILTER (WHERE t."recurrent")::int AS "recurrent",
                COALESCE(SUM(t."confirmationsCount"), 0)::int AS "confirmations",
                (AVG(EXTRACT(EPOCH FROM (t."acknowledgedAt" - t."createdAt"))) / 3600)::float8 AS "mttaAvgHours",
                (percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (t."acknowledgedAt" - t."createdAt"))) / 3600)::float8 AS "mttaMedianHours",
                (AVG(EXTRACT(EPOCH FROM (t."resolvedAt" - t."createdAt"))) / 3600)::float8 AS "mttrAvgHours",
                (percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (t."resolvedAt" - t."createdAt"))) / 3600)::float8 AS "mttrMedianHours"
            FROM "WsTicket" t
            JOIN "WsWorkstation" w ON w."id" = t."workstationId"
            WHERE t."createdAt" >= ${range.from} AND t."createdAt" < ${range.to} ${this.clusterFilter(range)}`;

        const reopened = await this.prisma.wsTicketEvent.count({
            where: {
                type: 'REOPENED',
                createdAt: { gte: range.from, lt: range.to },
                ...(range.clusterId ? { ticket: { workstation: { clusterId: range.clusterId } } } : {}),
            },
        });

        return {
            success: true,
            data: {
                period: { from: range.from, to: range.to, clusterId: range.clusterId ?? null },
                sla: WS_SLA_HOURS,
                tickets: {
                    created: row.created,
                    blocking: row.blocking,
                    resolved: row.resolved,
                    rejected: row.rejected,
                    stillActive: row.stillActive,
                    recurrent: row.recurrent,
                    reopened,
                    confirmations: row.confirmations, // "+1": reportes duplicados evitados
                },
                times: {
                    mttaAvgHours: round(row.mttaAvgHours),
                    mttaMedianHours: round(row.mttaMedianHours),
                    mttrAvgHours: round(row.mttrAvgHours),
                    mttrMedianHours: round(row.mttrMedianHours),
                },
                rates: {
                    acknowledgedWithinSlaPercent: percent(row.acknowledgedWithinSla, row.acknowledged),
                    resolvedWithinSlaPercent: percent(row.resolvedWithinSla, row.resolved),
                    recurrencePercent: percent(row.recurrent, row.created),
                    rejectionPercent: percent(row.rejected, row.created),
                },
            },
        };
    }

    // Tickets criados e resolvidos por dia
    async timeline(query: WsReportQueryDto) {
        const range = this.range(query);
        const cluster = this.clusterFilter(range);

        const created = await this.prisma.$queryRaw<{ day: string; count: number }[]>`
            SELECT to_char((t."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${WS_TIMEZONE}, 'YYYY-MM-DD') AS "day",
                   COUNT(*)::int AS "count"
            FROM "WsTicket" t
            JOIN "WsWorkstation" w ON w."id" = t."workstationId"
            WHERE t."createdAt" >= ${range.from} AND t."createdAt" < ${range.to} ${cluster}
            GROUP BY 1`;

        const resolved = await this.prisma.$queryRaw<{ day: string; count: number }[]>`
            SELECT to_char((t."resolvedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${WS_TIMEZONE}, 'YYYY-MM-DD') AS "day",
                   COUNT(*)::int AS "count"
            FROM "WsTicket" t
            JOIN "WsWorkstation" w ON w."id" = t."workstationId"
            WHERE t."resolvedAt" >= ${range.from} AND t."resolvedAt" < ${range.to} ${cluster}
            GROUP BY 1`;

        const createdByDay = new Map(created.map((row) => [row.day, row.count]));
        const resolvedByDay = new Map(resolved.map((row) => [row.day, row.count]));

        return {
            success: true,
            data: daysBetween(range.from, range.to).map((day) => ({
                day,
                created: createdByDay.get(day) ?? 0,
                resolved: resolvedByDay.get(day) ?? 0,
            })),
        };
    }

    // Sintomas (categoria do cadete) e causas reais (indicadas pelo staff)
    async categories(query: WsReportQueryDto) {
        const range = this.range(query);

        const rows = await this.prisma.wsTicket.groupBy({
            by: ['category', 'subcategory', 'rootCause'],
            where: {
                createdAt: { gte: range.from, lt: range.to },
                status: { not: WsTicketStatus.REJECTED },
                ...(range.clusterId ? { workstation: { clusterId: range.clusterId } } : {}),
            },
            _count: { _all: true },
        });

        const total = rows.reduce((sum, row) => sum + row._count._all, 0);
        const byCategory = new Map<string, { count: number; subcategories: Map<string, number> }>();
        const byRootCause = new Map<string, number>();
        const matrix: Record<string, Record<string, number>> = {};

        for (const row of rows) {
            const count = row._count._all;
            const category = byCategory.get(row.category) ?? { count: 0, subcategories: new Map<string, number>() };
            category.count += count;

            const subcategory = row.subcategory ?? 'UNSPECIFIED';
            category.subcategories.set(subcategory, (category.subcategories.get(subcategory) ?? 0) + count);
            byCategory.set(row.category, category);

            if (row.rootCause) {
                byRootCause.set(row.rootCause, (byRootCause.get(row.rootCause) ?? 0) + count);
                matrix[row.category] ??= {};
                matrix[row.category][row.rootCause] = (matrix[row.category][row.rootCause] ?? 0) + count;
            }
        }

        const resolvedTotal = [...byRootCause.values()].reduce((sum, value) => sum + value, 0);

        return {
            success: true,
            data: {
                total,
                byCategory: [...byCategory.entries()]
                    .map(([category, value]) => ({
                        category,
                        count: value.count,
                        percent: percent(value.count, total),
                        subcategories: [...value.subcategories.entries()]
                            .map(([subcategory, count]) => ({ subcategory, count }))
                            .sort((a, b) => b.count - a.count),
                    }))
                    .sort((a, b) => b.count - a.count),
                byRootCause: [...byRootCause.entries()]
                    .map(([rootCause, count]) => ({ rootCause, count, percent: percent(count, resolvedTotal) }))
                    .sort((a, b) => b.count - a.count),
                // matrix[categoria][causa] = nº de tickets (ex.: "Sem internet" ← "Cabo/ligação")
                matrix,
            },
        };
    }

    // Postos com mais problemas: candidatos a substituição
    async topWorkstations(query: WsTopWorkstationsQueryDto) {
        const range = this.range(query);

        const rows = await this.prisma.$queryRaw<{
            id: string;
            host: string;
            label: string | null;
            health: string;
            cluster: string;
            tickets: number;
            blocking: number;
            recurrent: number;
            blockingHours: number;
            topCategory: string;
            lastTicketAt: Date;
        }[]>`
            SELECT w."id", w."host", w."label", w."health", c."name" AS "cluster",
                   COUNT(t."id")::int AS "tickets",
                   COUNT(*) FILTER (WHERE t."impact" = 'BLOCKING')::int AS "blocking",
                   COUNT(*) FILTER (WHERE t."recurrent")::int AS "recurrent",
                   (COALESCE(SUM(EXTRACT(EPOCH FROM (
                        COALESCE(t."resolvedAt", t."closedAt", now() AT TIME ZONE 'UTC') - t."createdAt"
                   ))) FILTER (WHERE t."impact" = 'BLOCKING' AND t."status" <> 'REJECTED'), 0) / 3600)::float8 AS "blockingHours",
                   mode() WITHIN GROUP (ORDER BY t."category") AS "topCategory",
                   MAX(t."createdAt") AS "lastTicketAt"
            FROM "WsTicket" t
            JOIN "WsWorkstation" w ON w."id" = t."workstationId"
            JOIN "WsCluster" c ON c."id" = w."clusterId"
            WHERE t."createdAt" >= ${range.from} AND t."createdAt" < ${range.to}
              AND t."status" <> 'REJECTED' ${this.clusterFilter(range)}
            GROUP BY w."id", c."name"
            ORDER BY "tickets" DESC, "blocking" DESC, "lastTicketAt" DESC
            LIMIT ${query.limit}`;

        return {
            success: true,
            data: rows.map((row) => ({ ...row, blockingHours: round(row.blockingHours) })),
        };
    }

    // Comparação entre clusters: tickets por posto, disponibilidade e ocupação médias
    async clusters(query: WsReportQueryDto) {
        const range = this.range({ ...query, clusterId: undefined });

        const tickets = await this.prisma.$queryRaw<{
            id: string;
            name: string;
            workstations: number;
            tickets: number;
            blocking: number;
            mttrAvgHours: number | null;
        }[]>`
            SELECT c."id", c."name",
                   (SELECT COUNT(*) FROM "WsWorkstation" x WHERE x."clusterId" = c."id" AND x."active")::int AS "workstations",
                   COUNT(t."id")::int AS "tickets",
                   COUNT(t."id") FILTER (WHERE t."impact" = 'BLOCKING')::int AS "blocking",
                   (AVG(EXTRACT(EPOCH FROM (t."resolvedAt" - t."createdAt"))) / 3600)::float8 AS "mttrAvgHours"
            FROM "WsCluster" c
            LEFT JOIN "WsWorkstation" w ON w."clusterId" = c."id"
            LEFT JOIN "WsTicket" t ON t."workstationId" = w."id"
                AND t."createdAt" >= ${range.from} AND t."createdAt" < ${range.to}
                AND t."status" <> 'REJECTED'
            WHERE c."active"
            GROUP BY c."id"
            ORDER BY c."sortOrder", c."name"`;

        const snapshots = await this.prisma.$queryRaw<{
            clusterId: string;
            availability: number | null;
            occupancy: number | null;
        }[]>`
            SELECT s."clusterId",
                   (SUM(s."ok" + s."degraded")::float8 / NULLIF(SUM(s."total"), 0)) AS "availability",
                   (SUM(s."occupied")::float8 / NULLIF(SUM(s."total"), 0)) AS "occupancy"
            FROM "WsClusterSnapshot" s
            WHERE s."takenAt" >= ${range.from} AND s."takenAt" < ${range.to}
            GROUP BY s."clusterId"`;

        const byCluster = new Map(snapshots.map((row) => [row.clusterId, row]));

        return {
            success: true,
            data: tickets.map((row) => {
                const snapshot = byCluster.get(row.id);

                return {
                    ...row,
                    mttrAvgHours: round(row.mttrAvgHours),
                    ticketsPerWorkstation: row.workstations > 0 ? round(row.tickets / row.workstations, 2) : null,
                    availabilityPercent: snapshot?.availability != null ? round(snapshot.availability * 100) : null,
                    occupancyPercent: snapshot?.occupancy != null ? round(snapshot.occupancy * 100) : null,
                };
            }),
        };
    }

    // Trabalho de cada membro do staff
    async staff(query: WsReportQueryDto) {
        const range = this.range(query);

        const resolved = await this.prisma.$queryRaw<{ staffId: string; resolved: number; mttrAvgHours: number | null }[]>`
            SELECT t."resolvedById" AS "staffId",
                   COUNT(*)::int AS "resolved",
                   (AVG(EXTRACT(EPOCH FROM (t."resolvedAt" - t."createdAt"))) / 3600)::float8 AS "mttrAvgHours"
            FROM "WsTicket" t
            JOIN "WsWorkstation" w ON w."id" = t."workstationId"
            WHERE t."resolvedById" IS NOT NULL
              AND t."resolvedAt" >= ${range.from} AND t."resolvedAt" < ${range.to} ${this.clusterFilter(range)}
            GROUP BY t."resolvedById"`;

        const assigned = await this.prisma.wsTicket.groupBy({
            by: ['assigneeId'],
            where: {
                assigneeId: { not: null },
                status: { in: ACTIVE_STATUSES },
                ...(range.clusterId ? { workstation: { clusterId: range.clusterId } } : {}),
            },
            _count: { _all: true },
        });

        const rows = new Map<string, { staffId: string; resolved: number; mttrAvgHours: number | null; activeAssigned: number }>();

        resolved.forEach((row) => rows.set(row.staffId, { ...row, mttrAvgHours: round(row.mttrAvgHours), activeAssigned: 0 }));
        assigned.forEach((row) => {
            const staffId = row.assigneeId!;
            const current = rows.get(staffId) ?? { staffId, resolved: 0, mttrAvgHours: null, activeAssigned: 0 };
            current.activeAssigned = row._count._all;
            rows.set(staffId, current);
        });

        const data = await this.users.attach([...rows.values()], 'staffId', 'staff');

        return { success: true, data: data.sort((a, b) => b.resolved - a.resolved) };
    }

    // Tickets em aberto agora, por antiguidade e atrasos face ao SLA (não depende do período)
    async backlog(query: WsReportQueryDto) {
        const clusterId = query.clusterId;

        const [row] = await this.prisma.$queryRaw<{
            total: number;
            lessThan1Day: number;
            from1To3Days: number;
            from3To7Days: number;
            moreThan7Days: number;
            unacknowledgedOverSla: number;
            overdue: number;
            waitingParts: number;
            unassigned: number;
        }[]>`
            WITH active AS (
                SELECT t.*, (now() AT TIME ZONE 'UTC') - t."createdAt" AS "age"
                FROM "WsTicket" t
                JOIN "WsWorkstation" w ON w."id" = t."workstationId"
                WHERE t."status" IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'WAITING_PARTS')
                ${clusterId ? Prisma.sql`AND w."clusterId" = ${clusterId}` : Prisma.empty}
            )
            SELECT
                COUNT(*)::int AS "total",
                COUNT(*) FILTER (WHERE "age" < interval '1 day')::int AS "lessThan1Day",
                COUNT(*) FILTER (WHERE "age" >= interval '1 day' AND "age" < interval '3 days')::int AS "from1To3Days",
                COUNT(*) FILTER (WHERE "age" >= interval '3 days' AND "age" < interval '7 days')::int AS "from3To7Days",
                COUNT(*) FILTER (WHERE "age" >= interval '7 days')::int AS "moreThan7Days",
                COUNT(*) FILTER (
                    WHERE "acknowledgedAt" IS NULL AND "age" > make_interval(hours => ${WS_SLA_HOURS.acknowledge}::int)
                )::int AS "unacknowledgedOverSla",
                COUNT(*) FILTER (
                    WHERE "age" > CASE WHEN "impact" = 'BLOCKING'
                        THEN make_interval(hours => ${WS_SLA_HOURS.resolve.BLOCKING}::int)
                        ELSE make_interval(hours => ${WS_SLA_HOURS.resolve.PARTIAL}::int) END
                )::int AS "overdue",
                COUNT(*) FILTER (WHERE "status" = 'WAITING_PARTS')::int AS "waitingParts",
                COUNT(*) FILTER (WHERE "assigneeId" IS NULL)::int AS "unassigned"
            FROM active`;

        return { success: true, data: { ...row, sla: WS_SLA_HOURS } };
    }

    // Disponibilidade e ocupação por dia, a partir das fotografias horárias
    async availability(query: WsReportQueryDto) {
        const range = this.range(query);

        const rows = await this.prisma.$queryRaw<{
            day: string;
            availability: number | null;
            avgDown: number | null;
            avgOccupied: number | null;
            peakOccupied: number | null;
            workstations: number | null;
        }[]>`
            WITH hourly AS (${this.hourlySnapshots(range)})
            SELECT to_char("local", 'YYYY-MM-DD') AS "day",
                   (SUM("usable")::float8 / NULLIF(SUM("total"), 0)) AS "availability",
                   AVG("down")::float8 AS "avgDown",
                   AVG("occupied")::float8 AS "avgOccupied",
                   MAX("occupied")::int AS "peakOccupied",
                   MAX("total")::int AS "workstations"
            FROM hourly
            GROUP BY 1`;

        const byDay = new Map(rows.map((row) => [row.day, row]));

        return {
            success: true,
            data: daysBetween(range.from, range.to).map((day) => {
                const row = byDay.get(day);

                return {
                    day,
                    availabilityPercent: row?.availability != null ? round(row.availability * 100) : null,
                    avgDown: row ? round(row.avgDown) : null,
                    avgOccupied: row ? round(row.avgOccupied) : null,
                    peakOccupied: row?.peakOccupied ?? null,
                    workstations: row?.workstations ?? null,
                };
            }),
        };
    }

    // Ocupação média por dia da semana (1 = segunda) e hora: quando os clusters estão cheios
    async occupancyHeatmap(query: WsReportQueryDto) {
        const range = this.range(query);

        const rows = await this.prisma.$queryRaw<{
            weekday: number;
            hour: number;
            avgOccupied: number;
            occupancy: number | null;
        }[]>`
            WITH hourly AS (${this.hourlySnapshots(range)})
            SELECT EXTRACT(ISODOW FROM "local")::int AS "weekday",
                   EXTRACT(HOUR FROM "local")::int AS "hour",
                   AVG("occupied")::float8 AS "avgOccupied",
                   (SUM("occupied")::float8 / NULLIF(SUM("total"), 0)) AS "occupancy"
            FROM hourly
            GROUP BY 1, 2`;

        const cells = new Map(rows.map((row) => [`${row.weekday}:${row.hour}`, row]));

        return {
            success: true,
            data: Array.from({ length: 7 }, (_, index) => ({
                weekday: index + 1,
                hours: Array.from({ length: 24 }, (__, hour) => {
                    const cell = cells.get(`${index + 1}:${hour}`);

                    return {
                        hour,
                        avgOccupied: cell ? round(cell.avgOccupied) : null,
                        occupancyPercent: cell?.occupancy != null ? round(cell.occupancy * 100) : null,
                    };
                }),
            })),
        };
    }

    // Exportação dos tickets do período (CSV, separador ";" para abrir directamente no Excel)
    async ticketsCsv(query: WsReportQueryDto): Promise<string> {
        const range = this.range(query);

        const tickets = await this.prisma.wsTicket.findMany({
            where: {
                createdAt: { gte: range.from, lt: range.to },
                ...(range.clusterId ? { workstation: { clusterId: range.clusterId } } : {}),
            },
            include: { workstation: { select: { host: true, cluster: { select: { name: true } } } } },
            orderBy: { createdAt: 'asc' },
            take: CSV_MAX_ROWS,
        });

        const withReporter = await this.users.attach(tickets, 'reporterId', 'reporter');
        const withPeople = await this.users.attach(withReporter, 'resolvedById', 'resolvedBy');

        const hours = (end: Date | null, start: Date) =>
            end ? round((end.getTime() - start.getTime()) / 3_600_000) : null;

        const header = [
            'numero', 'criado_em', 'cluster', 'posto', 'categoria', 'subcategoria', 'impacto', 'estado',
            'reincidente', 'confirmacoes', 'reportado_por', 'primeira_resposta_em', 'resolvido_em',
            'resolvido_por', 'causa_real', 'resolucao', 'motivo_rejeicao', 'horas_ate_resposta', 'horas_ate_resolucao',
        ];

        const lines = withPeople.map((ticket) => [
            ticket.number,
            ticket.createdAt,
            ticket.workstation.cluster.name,
            ticket.workstation.host,
            ticket.category,
            ticket.subcategory,
            ticket.impact,
            ticket.status,
            ticket.recurrent ? 'sim' : 'não',
            ticket.confirmationsCount,
            ticket.reporter?.login,
            ticket.acknowledgedAt,
            ticket.resolvedAt,
            ticket.resolvedBy?.login,
            ticket.rootCause,
            ticket.resolutionNote,
            ticket.rejectReason,
            hours(ticket.acknowledgedAt, ticket.createdAt),
            hours(ticket.resolvedAt, ticket.createdAt),
        ].map(csvCell).join(';'));

        return `${UTF8_BOM}${[header.join(';'), ...lines].join('\r\n')}\r\n`;
    }

    /*
     * ============================================================
     * AUXILIARES
     * ============================================================
     */

    private range(query: WsReportQueryDto): Range {
        const to = query.to ? new Date(query.to) : new Date();
        const from = query.from ? new Date(query.from) : new Date(to.getTime() - WS_REPORT_DEFAULT_DAYS * DAY_MS);

        if (from >= to) {
            throw new BadRequestException('"from" tem de ser anterior a "to".');
        }

        if (to.getTime() - from.getTime() > WS_REPORT_MAX_DAYS * DAY_MS) {
            throw new BadRequestException(`O período não pode ter mais de ${WS_REPORT_MAX_DAYS} dias.`);
        }

        return { from, to, clusterId: query.clusterId };
    }

    // Filtro por cluster nas consultas que juntam "WsWorkstation" w
    private clusterFilter(range: Range): Prisma.Sql {
        return range.clusterId ? Prisma.sql`AND w."clusterId" = ${range.clusterId}` : Prisma.empty;
    }

    // Uma linha por hora: soma dos clusters escolhidos, com a hora local
    private hourlySnapshots(range: Range): Prisma.Sql {
        return Prisma.sql`
            SELECT (s."takenAt" AT TIME ZONE 'UTC') AT TIME ZONE ${WS_TIMEZONE} AS "local",
                   SUM(s."total") AS "total",
                   SUM(s."ok" + s."degraded") AS "usable",
                   SUM(s."down") AS "down",
                   SUM(s."occupied") AS "occupied"
            FROM "WsClusterSnapshot" s
            WHERE s."takenAt" >= ${range.from} AND s."takenAt" < ${range.to}
            ${range.clusterId ? Prisma.sql`AND s."clusterId" = ${range.clusterId}` : Prisma.empty}
            GROUP BY s."takenAt"`;
    }
}
