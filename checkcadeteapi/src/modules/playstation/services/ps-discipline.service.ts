import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';
import {
    PsIncidentStatus,
    PsReportStatus,
    PsSanctionSeverity,
    PsSanctionType,
} from '../../../../generated/prisma/enums';

import { isSanctionInForce } from '../domain/eligibility';
import { paginate } from '../playstation.utils';

import { PsAuditService } from './ps-audit.service';
import { PsReservationsService } from './ps-reservations.service';
import { PsUsersService } from './ps-users.service';
import { PsNotificationsService } from './ps-notifications.service';

import {
    CreateIncidentDto,
    CreateReportDto,
    CreateSanctionDto,
    IncidentQueryDto,
    ReportQueryDto,
    RevokeSanctionDto,
    SanctionQueryDto,
    SetOverrideDto,
    UpdateIncidentDto,
    UpdateReportDto,
} from '../dto/discipline.dto';

@Injectable()
export class PsDisciplineService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: PsAuditService,
        private readonly users: PsUsersService,
        private readonly reservations: PsReservationsService,
        private readonly notifier: PsNotificationsService,
    ) { }

    /*
     * ============================================================
     * DENÚNCIAS (Art. 8.º)
     * ============================================================
     */

    async createReport(userId: string, dto: CreateReportDto) {
        const reportedUser = dto.reportedLogin ? await this.users.findByLogin(dto.reportedLogin) : null;

        if (dto.reservationId) {
            const reservation = await this.prisma.psReservation.findUnique({ where: { id: dto.reservationId } });

            if (!reservation) {
                throw new BadRequestException('A reserva indicada não existe.');
            }
        }

        const anonymous = dto.anonymous === true;

        const report = await this.prisma.psReport.create({
            data: {
                // Numa denúncia anónima o autor não é guardado em lado nenhum
                reporterId: anonymous ? null : userId,
                isAnonymous: anonymous,
                reportedLogin: dto.reportedLogin?.trim().toLowerCase() ?? null,
                reportedUserId: reportedUser?.id ?? null,
                reservationId: dto.reservationId,
                category: dto.category,
                description: dto.description.trim(),
            },
        });

        await this.audit.log(anonymous ? null : userId, 'REPORT_CREATED', 'PsReport', report.id, {
            category: report.category,
            anonymous,
        });

        this.notifier.reportCreated(report.id);

        return {
            success: true,
            message: anonymous
                ? 'Denúncia anónima registada. Não é possível acompanhá-la, porque o autor não fica guardado.'
                : 'Denúncia registada. Pode acompanhar o estado em "As minhas denúncias".',
            data: anonymous ? { id: report.id, status: report.status, createdAt: report.createdAt } : report,
        };
    }

    async listMyReports(userId: string, query: ReportQueryDto) {
        const where: Prisma.PsReportWhereInput = {
            reporterId: userId,
            ...(query.status ? { status: query.status } : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.psReport.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.psReport.count({ where }),
        ]);

        return paginate(data, total, query.page, query.perPage);
    }

    async listReports(query: ReportQueryDto) {
        const where: Prisma.PsReportWhereInput = query.status ? { status: query.status } : {};

        const [data, total] = await this.prisma.$transaction([
            this.prisma.psReport.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.psReport.count({ where }),
        ]);

        const withReporter = await this.users.attach(data, 'reporterId', 'reporter');
        const withReported = await this.users.attach(withReporter, 'reportedUserId', 'reportedUser');
        const withHandler = await this.users.attach(withReported, 'handledById', 'handledBy');

        return paginate(withHandler, total, query.page, query.perPage);
    }

    async updateReport(reportId: string, dto: UpdateReportDto, staffId: string) {
        const report = await this.prisma.psReport.findUnique({ where: { id: reportId } });

        if (!report) {
            throw new NotFoundException('Denúncia não encontrada.');
        }

        const closing = dto.status === PsReportStatus.RESOLVED || dto.status === PsReportStatus.DISMISSED;

        if (closing && !dto.resolutionNote?.trim() && !report.resolutionNote) {
            throw new BadRequestException('Indique a conclusão da análise para fechar a denúncia.');
        }

        const updated = await this.prisma.psReport.update({
            where: { id: reportId },
            data: {
                status: dto.status,
                resolutionNote: dto.resolutionNote?.trim() ?? undefined,
                handledById: staffId,
                handledAt: new Date(),
            },
        });

        await this.audit.log(staffId, 'REPORT_UPDATED', 'PsReport', reportId, {
            from: report.status,
            to: dto.status,
        });

        if (closing && report.status !== dto.status) {
            this.notifier.reportClosed(reportId);
        }

        return { success: true, message: 'Denúncia actualizada.', data: updated };
    }

    /*
     * ============================================================
     * MEDIDAS DISCIPLINARES (Art. 9.º)
     * ============================================================
     */

    async createSanction(dto: CreateSanctionDto, staffId: string) {
        const user = await this.users.findByLoginOrFail(dto.login);
        const startsAt = dto.startsAt ? new Date(dto.startsAt) : new Date();
        const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;

        if (endsAt && endsAt <= startsAt) {
            throw new BadRequestException('O fim da medida tem de ser posterior ao início.');
        }

        const result = await this.prisma.$transaction(async (tx) => {
            const sanction = await tx.psSanction.create({
                data: {
                    userId: user.id,
                    type: dto.type,
                    severity: dto.severity ?? PsSanctionSeverity.MINOR,
                    reason: dto.reason.trim(),
                    articleViolated: dto.articleViolated?.trim(),
                    startsAt,
                    endsAt,
                    approvedByCommission: dto.approvedByCommission ?? false,
                    reportId: dto.reportId,
                    incidentId: dto.incidentId,
                    issuedById: staffId,
                },
            });

            // Medidas que impedem o acesso cancelam as reservas abrangidas
            const blocksAccess = sanction.type === PsSanctionType.ACCESS_SUSPENSION ||
                sanction.severity === PsSanctionSeverity.SERIOUS;

            const cancelledIds = blocksAccess
                ? await this.reservations.cancelMany(
                    {
                        userId: user.id,
                        endsAt: { gt: startsAt },
                        ...(endsAt && sanction.severity !== PsSanctionSeverity.SERIOUS
                            ? { startsAt: { lt: endsAt } }
                            : {}),
                    },
                    'Acesso suspenso por medida disciplinar.',
                    staffId,
                    tx,
                )
                : [];
            const cancelled = cancelledIds.length;

            await this.audit.log(staffId, 'SANCTION_CREATED', 'PsSanction', sanction.id, {
                userId: user.id,
                type: sanction.type,
                severity: sanction.severity,
                cancelled,
            }, tx);

            return { sanction, cancelled, cancelledIds };
        });

        this.notifier.sanctionCreated(result.sanction.id);
        this.notifier.reservationsCancelled(result.cancelledIds, staffId);

        return {
            success: true,
            message: result.cancelled > 0
                ? `Medida registada; ${result.cancelled} reserva(s) cancelada(s).`
                : 'Medida registada.',
            data: { ...result.sanction, user, cancelledReservations: result.cancelled },
        };
    }

    async revokeSanction(sanctionId: string, dto: RevokeSanctionDto, staffId: string) {
        const sanction = await this.prisma.psSanction.findUnique({ where: { id: sanctionId } });

        if (!sanction) {
            throw new NotFoundException('Medida não encontrada.');
        }

        if (sanction.revokedAt) {
            throw new BadRequestException('A medida já foi revogada.');
        }

        const updated = await this.prisma.psSanction.update({
            where: { id: sanctionId },
            data: { revokedAt: new Date(), revokedById: staffId, revokeReason: dto.reason.trim() },
        });

        await this.audit.log(staffId, 'SANCTION_REVOKED', 'PsSanction', sanctionId, { reason: dto.reason });

        this.notifier.sanctionRevoked(sanctionId);

        return { success: true, message: 'Medida revogada.', data: updated };
    }

    async listSanctions(query: SanctionQueryDto) {
        const user = query.login ? await this.users.findByLogin(query.login) : null;

        if (query.login && !user) {
            return paginate([], 0, query.page, query.perPage);
        }

        const now = new Date();
        const where: Prisma.PsSanctionWhereInput = {
            ...(user ? { userId: user.id } : {}),
            ...(query.inForce === 'true'
                ? { revokedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] }
                : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.psSanction.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.psSanction.count({ where }),
        ]);

        const withUser = await this.users.attach(data, 'userId', 'user');
        const withIssuer = await this.users.attach(withUser, 'issuedById', 'issuedBy');

        return paginate(
            withIssuer.map((sanction) => ({ ...sanction, inForce: isSanctionInForce(sanction, now) })),
            total,
            query.page,
            query.perPage,
        );
    }

    async listMySanctions(userId: string) {
        const now = new Date();
        const sanctions = await this.prisma.psSanction.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                type: true,
                severity: true,
                reason: true,
                articleViolated: true,
                startsAt: true,
                endsAt: true,
                revokedAt: true,
                createdAt: true,
            },
        });

        return {
            success: true,
            data: sanctions.map((sanction) => ({ ...sanction, inForce: isSanctionInForce(sanction, now) })),
        };
    }

    /*
     * ============================================================
     * EXCEPÇÕES À ELEGIBILIDADE
     * ============================================================
     */

    async getOverride(login: string) {
        const user = await this.users.findByLoginOrFail(login);
        const override = await this.prisma.psEligibilityOverride.findUnique({ where: { userId: user.id } });
        return { success: true, data: override };
    }

    async setOverride(login: string, dto: SetOverrideDto, staffId: string) {
        const user = await this.users.findByLoginOrFail(login);
        const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;

        if (expiresAt && expiresAt <= new Date()) {
            throw new BadRequestException('A data de fim tem de ser futura.');
        }

        const override = await this.prisma.$transaction(async (tx) => {
            const saved = await tx.psEligibilityOverride.upsert({
                where: { userId: user.id },
                create: { userId: user.id, mode: dto.mode, reason: dto.reason.trim(), expiresAt, createdById: staffId },
                update: { mode: dto.mode, reason: dto.reason.trim(), expiresAt, createdById: staffId },
            });

            const cancelledIds = dto.mode === 'DENY'
                ? await this.reservations.cancelMany(
                    { userId: user.id, startsAt: { gt: new Date() } },
                    'Acesso restringido pela equipa pedagógica.',
                    staffId,
                    tx,
                )
                : [];
            const cancelled = cancelledIds.length;

            await this.audit.log(staffId, 'OVERRIDE_SET', 'PsEligibilityOverride', user.id, {
                mode: dto.mode, reason: dto.reason, expiresAt, cancelled,
            }, tx);

            return { ...saved, cancelledReservations: cancelled, cancelledIds };
        });

        this.notifier.accessOverrideSet(user.id);
        const { cancelledIds, ...data } = override;
        this.notifier.reservationsCancelled(cancelledIds, staffId);

        return { success: true, message: 'Excepção registada.', data };
    }

    async removeOverride(login: string, staffId: string) {
        const user = await this.users.findByLoginOrFail(login);
        const { count } = await this.prisma.psEligibilityOverride.deleteMany({ where: { userId: user.id } });

        if (count === 0) {
            throw new NotFoundException('O cadete não tem nenhuma excepção.');
        }

        await this.audit.log(staffId, 'OVERRIDE_REMOVED', 'PsEligibilityOverride', user.id);

        this.notifier.accessOverrideRemoved(user.id);

        return { success: true, message: 'Excepção removida.' };
    }

    /*
     * ============================================================
     * INCIDENTES (Art. 7.º)
     * ============================================================
     */

    async createIncident(dto: CreateIncidentDto, staffId: string) {
        const reservation = dto.reservationId
            ? await this.prisma.psReservation.findUnique({ where: { id: dto.reservationId } })
            : null;

        if (dto.reservationId && !reservation) {
            throw new BadRequestException('A reserva indicada não existe.');
        }

        const responsible = dto.responsibleLogin ? await this.users.findByLoginOrFail(dto.responsibleLogin) : null;

        const incident = await this.prisma.psIncident.create({
            data: {
                type: dto.type,
                description: dto.description.trim(),
                reservationId: reservation?.id,
                consoleId: dto.consoleId ?? reservation?.consoleId,
                responsibleUserId: responsible?.id ?? reservation?.userId,
                estimatedCost: dto.estimatedCost,
                compensationStatus: dto.compensationStatus ?? (dto.estimatedCost ? 'PENDING' : 'NOT_APPLICABLE'),
                reportedById: staffId,
            },
        });

        await this.audit.log(staffId, 'INCIDENT_CREATED', 'PsIncident', incident.id, { type: incident.type });

        this.notifier.incidentOpened(incident.id);

        return { success: true, message: 'Incidente registado.', data: incident };
    }

    async updateIncident(incidentId: string, dto: UpdateIncidentDto, staffId: string) {
        const incident = await this.prisma.psIncident.findUnique({ where: { id: incidentId } });

        if (!incident) {
            throw new NotFoundException('Incidente não encontrado.');
        }

        const resolving = dto.status === PsIncidentStatus.RESOLVED && incident.status !== PsIncidentStatus.RESOLVED;

        if (resolving && !dto.resolutionNote?.trim() && !incident.resolutionNote) {
            throw new BadRequestException('Indique como o incidente foi resolvido.');
        }

        const updated = await this.prisma.psIncident.update({
            where: { id: incidentId },
            data: {
                status: dto.status,
                description: dto.description?.trim(),
                estimatedCost: dto.estimatedCost,
                compensationStatus: dto.compensationStatus,
                resolutionNote: dto.resolutionNote?.trim(),
                ...(resolving ? { resolvedAt: new Date() } : {}),
                ...(dto.status && dto.status !== PsIncidentStatus.RESOLVED ? { resolvedAt: null } : {}),
            },
        });

        await this.audit.log(staffId, 'INCIDENT_UPDATED', 'PsIncident', incidentId, { changes: dto });

        this.notifier.incidentUpdated(incidentId, {
            status: incident.status,
            compensationStatus: incident.compensationStatus,
            estimatedCost: incident.estimatedCost?.toString() ?? null,
        });

        return { success: true, message: 'Incidente actualizado.', data: updated };
    }

    async listIncidents(query: IncidentQueryDto) {
        const where: Prisma.PsIncidentWhereInput = query.status ? { status: query.status } : {};

        const [data, total] = await this.prisma.$transaction([
            this.prisma.psIncident.findMany({
                where,
                include: { console: { select: { id: true, name: true } } },
                orderBy: { createdAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.psIncident.count({ where }),
        ]);

        const withResponsible = await this.users.attach(data, 'responsibleUserId', 'responsible');
        const withReporter = await this.users.attach(withResponsible, 'reportedById', 'reportedBy');

        return paginate(withReporter, total, query.page, query.perPage);
    }
}
