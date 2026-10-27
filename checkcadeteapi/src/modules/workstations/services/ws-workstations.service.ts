import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';
import { WsHealth } from '../../../../generated/prisma/enums';

import { ACTIVE_STATUSES, computeHealth } from '../domain/ticket-workflow';
import { WsLiveService } from './ws-live.service';
import { WS_SNAPSHOT_RETENTION_MS } from '../workstations.constants';
import { lockWorkstation, newQrToken, normalizeHost, paginate } from '../workstations.utils';
import {
    BulkCreateWorkstationsDto,
    CreateClusterDto,
    CreateWorkstationDto,
    SetMaintenanceDto,
    UpdateClusterDto,
    UpdateWorkstationDto,
    WorkstationQueryDto,
} from '../dto/workstation.dto';

// O que um cadete pode ver de um problema activo (sem identificar quem reportou)
const publicIssueSelect = {
    id: true,
    number: true,
    category: true,
    subcategory: true,
    impact: true,
    status: true,
    confirmationsCount: true,
    createdAt: true,
} as const;

export interface Occupancy {
    occupied: boolean;
    login: string | null;
    since: Date | null;
}

const FREE: Occupancy = { occupied: false, login: null, since: null };

// Disponível para um cadete: a funcionar (mesmo com limitação) e sem ninguém
const isUsable = (health: WsHealth) => health === WsHealth.OK || health === WsHealth.DEGRADED;

// Contagem de postos por estado e ocupação (os desactivados não entram)
function summarize(workstations: { health: WsHealth; host: string }[], occupancy: Map<string, Occupancy>) {
    const health: Record<Exclude<WsHealth, 'RETIRED'>, number> = { OK: 0, DEGRADED: 0, DOWN: 0, MAINTENANCE: 0 };
    let occupied = 0;
    let available = 0;

    workstations.forEach((workstation) => {
        if (workstation.health === WsHealth.RETIRED) {
            return;
        }

        health[workstation.health]++;

        if (occupancy.has(workstation.host)) {
            occupied++;
        } else if (isUsable(workstation.health)) {
            available++;
        }
    });

    return {
        totalWorkstations: Object.values(health).reduce((sum, value) => sum + value, 0),
        health,
        occupied,
        available, // Livres e a funcionar
    };
}

@Injectable()
export class WsWorkstationsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly config: ConfigService,
        private readonly live: WsLiveService,
    ) { }

    /*
     * ============================================================
     * ESTADO DO POSTO
     * ============================================================
     */

    // Recalcula e guarda o estado do posto. Chamar dentro da transacção que alterou os tickets.
    async recomputeHealth(tx: Prisma.TransactionClient, workstationId: string): Promise<WsHealth> {
        const workstation = await tx.wsWorkstation.findUniqueOrThrow({
            where: { id: workstationId },
            select: { health: true, active: true, inMaintenance: true },
        });

        const activeTickets = await tx.wsTicket.findMany({
            where: { workstationId, status: { in: ACTIVE_STATUSES } },
            select: { impact: true },
        });

        const health = computeHealth(workstation, activeTickets);

        if (health !== workstation.health) {
            await tx.wsWorkstation.update({ where: { id: workstationId }, data: { health } });
        }

        return health;
    }

    // Avisa os mapas abertos. Chamar depois da transacção (lê o estado já gravado).
    async publishHealth(workstationId: string): Promise<void> {
        const workstation = await this.prisma.wsWorkstation.findUnique({
            where: { id: workstationId },
            select: {
                id: true,
                clusterId: true,
                health: true,
                _count: { select: { tickets: { where: { status: { in: ACTIVE_STATUSES } } } } },
            },
        });

        if (workstation) {
            this.live.publish({
                type: 'health',
                workstationId: workstation.id,
                clusterId: workstation.clusterId,
                health: workstation.health,
                activeIssues: workstation._count.tickets,
            });
        }
    }

    // Quem está logado em cada host (sessões a decorrer, vindas da Intra)
    async occupancyByHost(hosts?: string[]): Promise<Map<string, Occupancy>> {
        const sessions = await this.prisma.wsSession.findMany({
            where: { endAt: null, ...(hosts ? { host: { in: hosts } } : {}) },
            orderBy: { beginAt: 'asc' },
            select: { host: true, login: true, beginAt: true },
        });

        return new Map(sessions.map((session) => [
            session.host,
            { occupied: true, login: session.login, since: session.beginAt },
        ]));
    }

    /*
     * ============================================================
     * MAPA (cadetes e staff)
     * ============================================================
     */

    async listClusters(includeInactive = false) {
        const [clusters, workstations, occupancy] = await Promise.all([
            this.prisma.wsCluster.findMany({
                where: includeInactive ? {} : { active: true },
                orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
            }),
            this.prisma.wsWorkstation.findMany({
                where: { active: true },
                select: { clusterId: true, host: true, health: true },
            }),
            this.occupancyByHost(),
        ]);

        return {
            success: true,
            data: clusters.map((cluster) => ({
                ...cluster,
                ...summarize(workstations.filter((workstation) => workstation.clusterId === cluster.id), occupancy),
            })),
        };
    }

    async clusterMap(clusterId: string) {
        const cluster = await this.prisma.wsCluster.findUnique({ where: { id: clusterId } });

        if (!cluster || !cluster.active) {
            throw new NotFoundException('Cluster não encontrado.');
        }

        const workstations = await this.prisma.wsWorkstation.findMany({
            where: { clusterId, active: true },
            orderBy: [{ row: 'asc' }, { seat: 'asc' }, { host: 'asc' }],
            select: {
                id: true,
                host: true,
                label: true,
                row: true,
                seat: true,
                posX: true,
                posY: true,
                health: true,
                maintenanceNote: true,
                tickets: {
                    where: { status: { in: ACTIVE_STATUSES } },
                    orderBy: { createdAt: 'asc' },
                    select: publicIssueSelect,
                },
            },
        });

        const occupancy = await this.occupancyByHost(workstations.map((workstation) => workstation.host));

        return {
            success: true,
            data: {
                cluster,
                ...summarize(workstations, occupancy),
                workstations: workstations.map(({ tickets, ...workstation }) => ({
                    ...workstation,
                    occupancy: occupancy.get(workstation.host) ?? FREE,
                    issues: tickets,
                })),
            },
        };
    }

    async findPublicById(workstationId: string) {
        return this.findPublic({ id: workstationId });
    }

    async findPublicByQr(qrToken: string) {
        return this.findPublic({ qrToken });
    }

    private async findPublic(where: Prisma.WsWorkstationWhereUniqueInput) {
        const workstation = await this.prisma.wsWorkstation.findUnique({
            where,
            select: {
                id: true,
                host: true,
                label: true,
                row: true,
                seat: true,
                health: true,
                active: true,
                maintenanceNote: true,
                cluster: { select: { id: true, name: true, location: true } },
                tickets: {
                    where: { status: { in: ACTIVE_STATUSES } },
                    orderBy: { createdAt: 'asc' },
                    select: publicIssueSelect,
                },
            },
        });

        if (!workstation) {
            throw new NotFoundException('Posto não encontrado.');
        }

        const { tickets, active, ...data } = workstation;

        if (!active) {
            throw new NotFoundException('Posto não encontrado.');
        }

        const occupancy = await this.occupancyByHost([data.host]);

        return {
            success: true,
            data: { ...data, occupancy: occupancy.get(data.host) ?? FREE, issues: tickets },
        };
    }

    /*
     * ============================================================
     * CLUSTERS (staff)
     * ============================================================
     */

    async createCluster(dto: CreateClusterDto) {
        try {
            const cluster = await this.prisma.wsCluster.create({
                data: {
                    name: dto.name.trim(),
                    slug: dto.slug,
                    hostPrefix: dto.hostPrefix?.toLowerCase(),
                    location: dto.location?.trim(),
                    description: dto.description?.trim(),
                    sortOrder: dto.sortOrder,
                    layout: dto.layout as Prisma.InputJsonValue | undefined,
                },
            });

            return { success: true, message: 'Cluster criado.', data: cluster };
        } catch (error) {
            throw this.translateUniqueError(error, 'Já existe um cluster com esse nome, slug ou prefixo de hosts.');
        }
    }

    async updateCluster(clusterId: string, dto: UpdateClusterDto) {
        await this.findClusterOrFail(clusterId);

        try {
            const cluster = await this.prisma.wsCluster.update({
                where: { id: clusterId },
                data: {
                    name: dto.name?.trim(),
                    slug: dto.slug,
                    hostPrefix: dto.hostPrefix?.toLowerCase(),
                    location: dto.location?.trim(),
                    description: dto.description?.trim(),
                    sortOrder: dto.sortOrder,
                    layout: dto.layout as Prisma.InputJsonValue | undefined,
                    active: dto.active,
                },
            });

            return { success: true, message: 'Cluster actualizado.', data: cluster };
        } catch (error) {
            throw this.translateUniqueError(error, 'Já existe um cluster com esse nome, slug ou prefixo de hosts.');
        }
    }

    /*
     * ============================================================
     * POSTOS (staff)
     * ============================================================
     */

    async listWorkstations(query: WorkstationQueryDto) {
        const search = query.search?.trim();
        const where: Prisma.WsWorkstationWhereInput = {
            ...(query.clusterId ? { clusterId: query.clusterId } : {}),
            ...(query.health ? { health: query.health } : {}),
            ...(query.suspect ? { suspect: query.suspect === 'true' } : {}),
            ...(search
                ? {
                    OR: [
                        { host: { contains: search, mode: 'insensitive' } },
                        { label: { contains: search, mode: 'insensitive' } },
                        { assetTag: { contains: search, mode: 'insensitive' } },
                    ],
                }
                : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.wsWorkstation.findMany({
                where,
                include: {
                    cluster: { select: { id: true, name: true } },
                    _count: { select: { tickets: { where: { status: { in: ACTIVE_STATUSES } } } } },
                },
                orderBy: [{ host: 'asc' }],
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.wsWorkstation.count({ where }),
        ]);

        const occupancy = await this.occupancyByHost(data.map((workstation) => workstation.host));

        return paginate(
            data.map(({ _count, ...workstation }) => ({
                ...workstation,
                qrUrl: this.qrUrl(workstation.qrToken),
                occupancy: occupancy.get(workstation.host) ?? FREE,
                activeTickets: _count.tickets,
            })),
            total,
            query.page,
            query.perPage,
        );
    }

    async getWorkstation(workstationId: string) {
        const workstation = await this.prisma.wsWorkstation.findUnique({
            where: { id: workstationId },
            include: { cluster: { select: { id: true, name: true, location: true } } },
        });

        if (!workstation) {
            throw new NotFoundException('Posto não encontrado.');
        }

        return { success: true, data: { ...workstation, qrUrl: this.qrUrl(workstation.qrToken) } };
    }

    async createWorkstation(dto: CreateWorkstationDto) {
        await this.findClusterOrFail(dto.clusterId);

        try {
            const workstation = await this.prisma.wsWorkstation.create({
                data: {
                    host: normalizeHost(dto.host),
                    clusterId: dto.clusterId,
                    label: dto.label?.trim(),
                    row: dto.row,
                    seat: dto.seat,
                    posX: dto.posX,
                    posY: dto.posY,
                    assetTag: dto.assetTag?.trim(),
                    notes: dto.notes?.trim(),
                    qrToken: newQrToken(),
                },
            });

            return {
                success: true,
                message: 'Posto criado.',
                data: { ...workstation, qrUrl: this.qrUrl(workstation.qrToken) },
            };
        } catch (error) {
            throw this.translateUniqueError(error, `O posto ${dto.host} já existe.`);
        }
    }

    // Regista vários postos de uma vez; os hosts que já existem são ignorados
    async bulkCreateWorkstations(dto: BulkCreateWorkstationsDto) {
        await this.findClusterOrFail(dto.clusterId);

        const hosts = dto.workstations.map((workstation) => normalizeHost(workstation.host));

        if (new Set(hosts).size !== hosts.length) {
            throw new BadRequestException('A lista tem hosts repetidos.');
        }

        const existing = await this.prisma.wsWorkstation.findMany({
            where: { host: { in: hosts } },
            select: { host: true },
        });
        const existingHosts = new Set(existing.map((workstation) => workstation.host));

        const toCreate = dto.workstations.filter((workstation) => !existingHosts.has(normalizeHost(workstation.host)));

        const { count } = await this.prisma.wsWorkstation.createMany({
            data: toCreate.map((workstation) => ({
                host: normalizeHost(workstation.host),
                clusterId: dto.clusterId,
                label: workstation.label?.trim(),
                row: workstation.row,
                seat: workstation.seat,
                posX: workstation.posX,
                posY: workstation.posY,
                assetTag: workstation.assetTag?.trim(),
                qrToken: newQrToken(),
            })),
            skipDuplicates: true,
        });

        return {
            success: true,
            message: `${count} posto(s) criado(s); ${existingHosts.size} já existia(m).`,
            data: { created: count, skippedHosts: [...existingHosts] },
        };
    }

    async updateWorkstation(workstationId: string, dto: UpdateWorkstationDto) {
        if (dto.clusterId) {
            await this.findClusterOrFail(dto.clusterId);
        }

        try {
            const workstation = await this.prisma.$transaction(async (tx) => {
                await lockWorkstation(tx, workstationId);
                await this.findWorkstationOrFail(tx, workstationId);

                await tx.wsWorkstation.update({
                    where: { id: workstationId },
                    data: {
                        clusterId: dto.clusterId,
                        host: dto.host ? normalizeHost(dto.host) : undefined,
                        label: dto.label?.trim(),
                        row: dto.row,
                        seat: dto.seat,
                        posX: dto.posX,
                        posY: dto.posY,
                        assetTag: dto.assetTag?.trim(),
                        notes: dto.notes?.trim(),
                        active: dto.active,
                    },
                });

                await this.recomputeHealth(tx, workstationId);

                return tx.wsWorkstation.findUniqueOrThrow({ where: { id: workstationId } });
            });

            await this.publishHealth(workstationId);

            return { success: true, message: 'Posto actualizado.', data: workstation };
        } catch (error) {
            throw this.translateUniqueError(error, `O posto ${dto.host} já existe.`);
        }
    }

    async setMaintenance(workstationId: string, dto: SetMaintenanceDto) {
        const workstation = await this.prisma.$transaction(async (tx) => {
            await lockWorkstation(tx, workstationId);
            await this.findWorkstationOrFail(tx, workstationId);

            await tx.wsWorkstation.update({
                where: { id: workstationId },
                data: {
                    inMaintenance: dto.inMaintenance,
                    maintenanceNote: dto.inMaintenance ? dto.note?.trim() ?? null : null,
                },
            });

            await this.recomputeHealth(tx, workstationId);

            return tx.wsWorkstation.findUniqueOrThrow({ where: { id: workstationId } });
        });

        await this.publishHealth(workstationId);

        return {
            success: true,
            message: dto.inMaintenance ? 'Posto em manutenção.' : 'Posto retirado de manutenção.',
            data: workstation,
        };
    }

    // Invalida o QR Code antigo (ex.: foi copiado ou colado no posto errado)
    async regenerateQr(workstationId: string) {
        await this.findWorkstationOrFail(this.prisma, workstationId);

        const workstation = await this.prisma.wsWorkstation.update({
            where: { id: workstationId },
            data: { qrToken: newQrToken() },
        });

        return {
            success: true,
            message: 'Novo QR Code gerado. Substitua o que está colado no posto.',
            data: { qrToken: workstation.qrToken, qrUrl: this.qrUrl(workstation.qrToken) },
        };
    }

    // Fotografia do estado e da ocupação de cada cluster, para os relatórios.
    // takenAt é a hora certa: correr duas vezes na mesma hora não duplica.
    async snapshotClusters(now = new Date()): Promise<number> {
        const takenAt = new Date(now);
        takenAt.setUTCMinutes(0, 0, 0);

        const [clusters, workstations, occupancy] = await Promise.all([
            this.prisma.wsCluster.findMany({ where: { active: true }, select: { id: true } }),
            this.prisma.wsWorkstation.findMany({
                where: { active: true },
                select: { clusterId: true, host: true, health: true },
            }),
            this.occupancyByHost(),
        ]);

        const { count } = await this.prisma.wsClusterSnapshot.createMany({
            data: clusters.map((cluster) => {
                const summary = summarize(
                    workstations.filter((workstation) => workstation.clusterId === cluster.id),
                    occupancy,
                );

                return {
                    takenAt,
                    clusterId: cluster.id,
                    total: summary.totalWorkstations,
                    ok: summary.health.OK,
                    degraded: summary.health.DEGRADED,
                    down: summary.health.DOWN,
                    maintenance: summary.health.MAINTENANCE,
                    occupied: summary.occupied,
                };
            }),
            skipDuplicates: true,
        });

        return count;
    }

    async purgeOldSnapshots(): Promise<number> {
        const { count } = await this.prisma.wsClusterSnapshot.deleteMany({
            where: { takenAt: { lt: new Date(Date.now() - WS_SNAPSHOT_RETENTION_MS) } },
        });

        return count;
    }

    // O staff verificou o posto e não encontrou nada: os sinais até agora são ignorados
    async dismissSuspect(workstationId: string) {
        await this.findWorkstationOrFail(this.prisma, workstationId);

        const workstation = await this.prisma.wsWorkstation.update({
            where: { id: workstationId },
            data: { suspect: false, suspectReason: null, suspectSince: null, suspectDismissedAt: new Date() },
        });

        this.live.publish({
            type: 'suspect',
            workstationId: workstation.id,
            clusterId: workstation.clusterId,
            suspect: false,
            reason: null,
        }, { staffOnly: true });

        return { success: true, message: 'Alerta descartado.', data: workstation };
    }

    async overview() {
        const [workstations, occupancy, suspects, ticketCounts] = await Promise.all([
            this.prisma.wsWorkstation.findMany({
                where: { active: true },
                select: { host: true, health: true },
            }),
            this.occupancyByHost(),
            this.prisma.wsWorkstation.count({ where: { active: true, suspect: true } }),
            this.prisma.wsTicket.groupBy({
                by: ['status'],
                where: { status: { in: ACTIVE_STATUSES } },
                _count: { _all: true },
            }),
        ]);

        const summary = summarize(workstations, occupancy);
        const total = summary.totalWorkstations;
        const usable = summary.health.OK + summary.health.DEGRADED;

        return {
            success: true,
            data: {
                workstations: {
                    ...summary,
                    suspects,
                    availabilityPercent: total > 0 ? Math.round((usable / total) * 1000) / 10 : null,
                },
                activeTickets: Object.fromEntries(
                    ticketCounts.map((count) => [count.status, count._count._all]),
                ),
            },
        };
    }

    // URL que vai no QR Code: abre o posto na app dos cadetes
    qrUrl(qrToken: string): string | null {
        const frontendUrl = this.config.get<string>('app.frontendUrl')?.replace(/\/$/, '');
        return frontendUrl ? `${frontendUrl}/postos/${qrToken}` : null;
    }

    private async findClusterOrFail(clusterId: string) {
        const cluster = await this.prisma.wsCluster.findUnique({ where: { id: clusterId } });

        if (!cluster) {
            throw new NotFoundException('Cluster não encontrado.');
        }

        return cluster;
    }

    private async findWorkstationOrFail(tx: Prisma.TransactionClient, workstationId: string) {
        const workstation = await tx.wsWorkstation.findUnique({ where: { id: workstationId } });

        if (!workstation) {
            throw new NotFoundException('Posto não encontrado.');
        }

        return workstation;
    }

    private translateUniqueError(error: unknown, message: string): unknown {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return new ConflictException(message);
        }

        return error;
    }
}
