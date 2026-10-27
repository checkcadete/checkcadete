import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../database/prisma.service';
import { WsHealth, WsSuspectReason } from '../../../../generated/prisma/enums';

import { IntraLocation, WsIntraClient } from '../intra/ws-intra.client';
import { detectSuspects } from '../domain/suspect-detection';
import {
    WS_IDLE_WINDOW_MS,
    WS_SESSION_RETENTION_MS,
    WS_SHORT_SESSION_MS,
    WS_SHORT_SESSIONS_WINDOW_MS,
} from '../workstations.constants';
import { newQrToken, normalizeHost, paginate, parseHost } from '../workstations.utils';

import { WsLiveService } from './ws-live.service';
import { WsNotificationsService } from './ws-notifications.service';

// Margem ao pedir as sessões terminadas desde a última sincronização
const ENDED_OVERLAP_MS = 5 * 60 * 1000;
// Na primeira sincronização (arranque da API), quanto tempo para trás
const FIRST_SYNC_LOOKBACK_MS = 30 * 60 * 1000;

// Sessões nos postos, lidas de /v2/campus/:id/locations da Intra.
// Dão a ocupação em tempo real e os sinais para detectar postos com avaria não reportada.
@Injectable()
export class WsLocationsService {
    private readonly logger = new Logger(WsLocationsService.name);

    private lastSyncAt: Date | null = null;

    constructor(
        private readonly prisma: PrismaService,
        private readonly config: ConfigService,
        private readonly intra: WsIntraClient,
        private readonly live: WsLiveService,
        private readonly notifier: WsNotificationsService,
    ) { }

    get enabled(): boolean {
        return this.config.get<boolean>('workstations.locationsSyncEnabled') !== false;
    }

    async sync() {
        const campusId = this.config.getOrThrow<number>('workstations.campusId');
        const now = new Date();
        const endedFrom = new Date((this.lastSyncAt?.getTime() ?? now.getTime() - FIRST_SYNC_LOOKBACK_MS) - ENDED_OVERLAP_MS);

        const active = await this.intra.getActiveLocations(campusId);
        const ended = await this.intra.getEndedLocations(campusId, endedFrom, now);

        // Uma sessão que aparece nas duas listas acabou entretanto: vale a terminada
        const locations = new Map<number, IntraLocation>();
        [...active, ...ended]
            .filter((location) => location.host && location.user?.login)
            .forEach((location) => locations.set(location.id, location));

        const before = await this.openHosts();

        const known = await this.prisma.wsSession.findMany({
            where: { intraLocationId: { in: [...locations.keys()] } },
            select: { id: true, intraLocationId: true, endAt: true, endInferred: true },
        });
        const knownById = new Map(known.map((session) => [session.intraLocationId, session]));

        const toCreate = [...locations.values()].filter((location) => !knownById.has(location.id));

        const { count: created } = await this.prisma.wsSession.createMany({
            data: toCreate.map((location) => ({
                intraLocationId: location.id,
                host: normalizeHost(location.host),
                userIntraId: location.user.id,
                login: location.user.login,
                beginAt: new Date(location.begin_at),
                endAt: location.end_at ? new Date(location.end_at) : null,
            })),
            skipDuplicates: true,
        });

        // Sessões que terminaram (ou cujo fim tinha sido estimado) recebem o fim real
        const toEnd = [...locations.values()].filter((location) => {
            const session = knownById.get(location.id);
            return location.end_at && session && (session.endAt === null || session.endInferred);
        });

        for (const location of toEnd) {
            await this.prisma.wsSession.update({
                where: { intraLocationId: location.id },
                data: { endAt: new Date(location.end_at!), endInferred: false },
            });
        }

        // Abertas aqui mas já não activas na Intra (ex.: a API esteve parada): fim estimado
        const activeIds = new Set(active.map((location) => location.id));
        const { count: inferred } = await this.prisma.wsSession.updateMany({
            where: { endAt: null, intraLocationId: { notIn: [...activeIds] } },
            data: { endAt: now, endInferred: true },
        });

        this.lastSyncAt = now;

        await this.publishOccupancyChanges(before, await this.openHosts());

        return { active: active.length, created, ended: toEnd.length + inferred };
    }

    // Marca (ou desmarca) os postos suspeitos a partir das sessões guardadas
    async evaluateSuspects(): Promise<number> {
        const now = new Date();
        const idleFrom = new Date(now.getTime() - WS_IDLE_WINDOW_MS);
        const shortFrom = new Date(now.getTime() - WS_SHORT_SESSIONS_WINDOW_MS);

        const [workstations, shortSessions, used, oldest] = await Promise.all([
            this.prisma.wsWorkstation.findMany({
                where: { active: true },
                select: {
                    id: true,
                    host: true,
                    clusterId: true,
                    health: true,
                    createdAt: true,
                    suspect: true,
                    suspectReason: true,
                    suspectDismissedAt: true,
                },
            }),
            this.prisma.$queryRaw<{ host: string; login: string; endAt: Date }[]>`
                SELECT "host", "login", "endAt"
                FROM "WsSession"
                WHERE "endInferred" = false
                  AND "endAt" >= ${shortFrom}
                  AND "endAt" - "beginAt" < ${`${WS_SHORT_SESSION_MS / 1000} seconds`}::interval`,
            this.prisma.wsSession.findMany({
                where: { OR: [{ endAt: null }, { endAt: { gte: idleFrom } }] },
                distinct: ['host'],
                select: { host: true },
            }),
            this.prisma.wsSession.findFirst({ orderBy: { beginAt: 'asc' }, select: { beginAt: true } }),
        ]);

        const result = detectSuspects(
            workstations,
            {
                shortSessions,
                usedHosts: new Set(used.map((session) => session.host)),
                dataSince: oldest?.beginAt ?? null,
            },
            now,
        );

        const flaggedHosts: string[] = [];

        for (const workstation of workstations) {
            const reason: WsSuspectReason | null = result.get(workstation.id) ?? null;

            if (reason === workstation.suspectReason && (reason !== null) === workstation.suspect) {
                continue;
            }

            await this.prisma.wsWorkstation.update({
                where: { id: workstation.id },
                data: {
                    suspect: reason !== null,
                    suspectReason: reason,
                    suspectSince: reason === null ? null : workstation.suspect ? undefined : now,
                },
            });

            this.live.publish({
                type: 'suspect',
                workstationId: workstation.id,
                clusterId: workstation.clusterId,
                suspect: reason !== null,
                reason,
            }, { staffOnly: true });

            if (reason !== null && !workstation.suspect) {
                flaggedHosts.push(workstation.host);
                this.logger.warn(`Posto ${workstation.host} marcado como suspeito (${reason}).`);
            }
        }

        this.notifier.suspectsDetected(flaggedHosts);

        return flaggedHosts.length;
    }

    async purgeOldSessions(): Promise<number> {
        const { count } = await this.prisma.wsSession.deleteMany({
            where: { endAt: { lt: new Date(Date.now() - WS_SESSION_RETENTION_MS) } },
        });

        return count;
    }

    // Hosts vistos na Intra que ainda não estão registados como posto (ajuda a montar os clusters)
    async discoveredHosts() {
        const [hosts, clusters] = await Promise.all([
            this.unregisteredHosts(),
            this.prisma.wsCluster.findMany({
                where: { hostPrefix: { not: null } },
                select: { id: true, name: true, hostPrefix: true },
            }),
        ]);

        const byPrefix = new Map(clusters.map((cluster) => [cluster.hostPrefix, cluster]));

        return {
            success: true,
            data: hosts.map((host) => {
                const parsed = parseHost(host.host);
                const cluster = parsed ? byPrefix.get(parsed.prefix) ?? null : null;

                return {
                    ...host,
                    prefix: parsed?.prefix ?? null,
                    row: parsed?.row ?? null,
                    seat: parsed?.seat ?? null,
                    suggestedCluster: cluster ? { id: cluster.id, name: cluster.name } : null,
                };
            }),
        };
    }

    // Regista como postos do cluster todos os hosts descobertos com o prefixo dele (fila e lugar vêm do host)
    async importDiscovered(clusterId: string) {
        const cluster = await this.prisma.wsCluster.findUnique({ where: { id: clusterId } });

        if (!cluster) {
            throw new NotFoundException('Cluster não encontrado.');
        }

        if (!cluster.hostPrefix) {
            throw new BadRequestException('Defina primeiro o prefixo dos hosts do cluster (hostPrefix, ex.: c2).');
        }

        const toImport = (await this.unregisteredHosts()).flatMap((host) => {
            const parsed = parseHost(host.host);
            return parsed && parsed.prefix === cluster.hostPrefix ? [{ host: host.host, ...parsed }] : [];
        });

        const { count } = await this.prisma.wsWorkstation.createMany({
            data: toImport.map((host) => ({
                host: host.host,
                clusterId,
                row: host.row,
                seat: host.seat,
                qrToken: newQrToken(),
            })),
            skipDuplicates: true,
        });

        return {
            success: true,
            message: `${count} posto(s) importado(s) para ${cluster.name}.`,
            data: { created: count, hosts: toImport.map((host) => host.host) },
        };
    }

    private unregisteredHosts() {
        return this.prisma.$queryRaw<{ host: string; sessions: number; lastSeenAt: Date }[]>`
            SELECT s."host", COUNT(*)::int AS "sessions", MAX(s."beginAt") AS "lastSeenAt"
            FROM "WsSession" s
            LEFT JOIN "WsWorkstation" w ON w."host" = s."host"
            WHERE w."id" IS NULL
            GROUP BY s."host"
            ORDER BY s."host"`;
    }

    // Sessões recentes de um posto (só para o staff: identifica quem usou o posto)
    async workstationSessions(workstationId: string, query: { page: number; perPage: number }) {
        const workstation = await this.prisma.wsWorkstation.findUnique({
            where: { id: workstationId },
            select: { host: true },
        });

        if (!workstation) {
            throw new NotFoundException('Posto não encontrado.');
        }

        const where = { host: workstation.host };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.wsSession.findMany({
                where,
                orderBy: { beginAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.wsSession.count({ where }),
        ]);

        return paginate(
            data.map((session) => ({
                ...session,
                durationMin: session.endAt
                    ? Math.round((session.endAt.getTime() - session.beginAt.getTime()) / 60_000)
                    : null,
            })),
            total,
            query.page,
            query.perPage,
        );
    }

    private async openHosts(): Promise<Map<string, { login: string; since: Date }>> {
        const sessions = await this.prisma.wsSession.findMany({
            where: { endAt: null },
            orderBy: { beginAt: 'asc' },
            select: { host: true, login: true, beginAt: true },
        });

        return new Map(sessions.map((session) => [session.host, { login: session.login, since: session.beginAt }]));
    }

    private async publishOccupancyChanges(
        before: Map<string, { login: string; since: Date }>,
        after: Map<string, { login: string; since: Date }>,
    ): Promise<void> {
        const changed = [...new Set([...before.keys(), ...after.keys()])].filter((host) =>
            before.get(host)?.login !== after.get(host)?.login ||
            before.get(host)?.since.getTime() !== after.get(host)?.since.getTime());

        if (changed.length === 0) {
            return;
        }

        const workstations = await this.prisma.wsWorkstation.findMany({
            where: { host: { in: changed }, active: true, health: { not: WsHealth.RETIRED } },
            select: { id: true, host: true, clusterId: true },
        });

        for (const workstation of workstations) {
            const session = after.get(workstation.host);

            this.live.publish({
                type: 'occupancy',
                workstationId: workstation.id,
                clusterId: workstation.clusterId,
                occupied: session !== undefined,
                login: session?.login ?? null,
                since: session?.since.toISOString() ?? null,
            });
        }
    }
}
