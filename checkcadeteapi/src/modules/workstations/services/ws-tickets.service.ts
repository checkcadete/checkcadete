import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    HttpException,
    HttpStatus,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { PrismaService } from '../../database/prisma.service';
import { StorageService } from '../../storage/storage.service';
import { Prisma } from '../../../../generated/prisma/client';
import {
    WsTicketCategory,
    WsTicketEventType,
    WsTicketStatus,
} from '../../../../generated/prisma/enums';

import {
    ACTIVE_STATUSES,
    allowedStaffTransitions,
    canStaffTransition,
    isActiveStatus,
} from '../domain/ticket-workflow';
import {
    WS_ATTACHMENT_RETENTION_MS,
    WS_AUTO_CLOSE_AFTER_MS,
    WS_MAX_TICKETS_PER_HOUR,
    WS_RECURRENCE_WINDOW_MS,
    WS_SUBCATEGORIES,
} from '../workstations.constants';
import { lockWorkstation, paginate } from '../workstations.utils';

import { WsUsersService } from './ws-users.service';
import { WsWorkstationsService } from './ws-workstations.service';
import { WsLiveService } from './ws-live.service';
import { WsNotificationsService } from './ws-notifications.service';

import {
    AssignTicketDto,
    CreateTicketDto,
    MyTicketsQueryDto,
    StaffTicketQueryDto,
    TicketCommentDto,
    UpdateTicketStatusDto,
    VerifyTicketDto,
} from '../dto/ticket.dto';

const PHOTO_EXTENSIONS: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

const workstationSummarySelect = {
    id: true,
    host: true,
    label: true,
    health: true,
    cluster: { select: { id: true, name: true } },
} as const;

type Actor = { id: string };

@Injectable()
export class WsTicketsService {
    private readonly logger = new Logger(WsTicketsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly storage: StorageService,
        private readonly users: WsUsersService,
        private readonly workstations: WsWorkstationsService,
        private readonly live: WsLiveService,
        private readonly notifier: WsNotificationsService,
    ) { }

    /*
     * ============================================================
     * CADETES
     * ============================================================
     */

    catalog() {
        return {
            success: true,
            data: {
                impacts: [
                    { value: 'PARTIAL', question: 'Consegues usar a máquina?', answer: 'Sim, com limitação' },
                    { value: 'BLOCKING', question: 'Consegues usar a máquina?', answer: 'Não' },
                ],
                categories: Object.values(WsTicketCategory).map((category) => ({
                    value: category,
                    subcategories: WS_SUBCATEGORIES[category],
                    descriptionRequired: category === WsTicketCategory.OTHER,
                })),
            },
        };
    }

    async create(
        user: Actor,
        workstationId: string,
        dto: CreateTicketDto,
        photos: Express.Multer.File[] = [],
    ) {
        const subcategory = dto.subcategory?.trim().toUpperCase() || null;
        const description = dto.description?.trim() || null;

        if (subcategory && !WS_SUBCATEGORIES[dto.category].includes(subcategory)) {
            throw new BadRequestException(`Subcategoria inválida para ${dto.category}.`);
        }

        if (dto.category === WsTicketCategory.OTHER && !description) {
            throw new BadRequestException('Descreva o problema quando a categoria é "Outro".');
        }

        const workstation = await this.prisma.wsWorkstation.findUnique({ where: { id: workstationId } });

        if (!workstation || !workstation.active) {
            throw new NotFoundException('Posto não encontrado.');
        }

        if (workstation.inMaintenance) {
            throw new ConflictException('Este posto está em manutenção; o staff já sabe que não está disponível.');
        }

        const recentCount = await this.prisma.wsTicket.count({
            where: { reporterId: user.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
        });

        if (recentCount >= WS_MAX_TICKETS_PER_HOUR) {
            throw new HttpException(
                'Atingiu o limite de reportes por hora. Tente novamente mais tarde.',
                HttpStatus.TOO_MANY_REQUESTS,
            );
        }

        // As fotos vão primeiro para o MinIO (fora da transacção); se o ticket falhar, são apagadas
        const uploaded = await this.uploadPhotos(photos);

        try {
            const ticket = await this.prisma.$transaction(async (tx) => {
                await lockWorkstation(tx, workstationId);

                // O mesmo problema já reportado: o cadete deve confirmar (+1) em vez de duplicar
                const duplicate = await tx.wsTicket.findFirst({
                    where: { workstationId, category: dto.category, status: { in: ACTIVE_STATUSES } },
                    select: { id: true, number: true },
                });

                if (duplicate) {
                    throw new ConflictException({
                        statusCode: HttpStatus.CONFLICT,
                        message: `Este problema já foi reportado (#${duplicate.number}). Confirme-o em vez de abrir outro.`,
                        ticketId: duplicate.id,
                        ticketNumber: duplicate.number,
                    });
                }

                const previous = await tx.wsTicket.findFirst({
                    where: {
                        workstationId,
                        category: dto.category,
                        status: { in: [WsTicketStatus.RESOLVED, WsTicketStatus.CLOSED] },
                        resolvedAt: { gte: new Date(Date.now() - WS_RECURRENCE_WINDOW_MS) },
                    },
                    orderBy: { resolvedAt: 'desc' },
                    select: { id: true },
                });

                const created = await tx.wsTicket.create({
                    data: {
                        workstationId,
                        reporterId: user.id,
                        category: dto.category,
                        subcategory,
                        impact: dto.impact,
                        description,
                        recurrent: previous !== null,
                        previousTicketId: previous?.id,
                        attachments: {
                            create: uploaded.map((photo) => ({ ...photo, uploadedById: user.id })),
                        },
                        events: {
                            create: { type: WsTicketEventType.CREATED, actorId: user.id, toStatus: WsTicketStatus.OPEN },
                        },
                    },
                });

                await this.workstations.recomputeHealth(tx, workstationId);

                return created;
            });

            await this.workstations.publishHealth(workstationId);
            await this.publishTicket(ticket.id, WsTicketEventType.CREATED);
            this.notifier.ticketCreated(ticket.id);

            return {
                success: true,
                message: `Problema reportado (#${ticket.number}). Obrigado! O estado do posto já foi actualizado no mapa.`,
                data: ticket,
            };
        } catch (error) {
            await this.deleteObjects(uploaded.map((photo) => photo.objectKey));
            throw error;
        }
    }

    // "+1": outro cadete tem o mesmo problema no mesmo posto
    async confirm(user: Actor, ticketId: string) {
        const ticket = await this.findTicketOrFail(ticketId);

        if (!isActiveStatus(ticket.status)) {
            throw new BadRequestException('Este problema já não está em aberto.');
        }

        if (ticket.reporterId === user.id) {
            throw new BadRequestException('Foi quem reportou este problema.');
        }

        try {
            const updated = await this.prisma.$transaction(async (tx) => {
                await tx.wsTicketConfirmation.create({ data: { ticketId, userId: user.id } });
                await tx.wsTicketEvent.create({
                    data: { ticketId, actorId: user.id, type: WsTicketEventType.CONFIRMED },
                });

                return tx.wsTicket.update({
                    where: { id: ticketId },
                    data: { confirmationsCount: { increment: 1 } },
                    select: { id: true, number: true, confirmationsCount: true },
                });
            });

            await this.publishTicket(ticketId, WsTicketEventType.CONFIRMED);

            return { success: true, message: 'Obrigado pela confirmação.', data: updated };
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new ConflictException('Já confirmou este problema.');
            }

            throw error;
        }
    }

    // Quem reportou confirma que ficou resolvido (fecha) ou que continua (reabre)
    async verify(user: Actor, ticketId: string, dto: VerifyTicketDto) {
        const ticket = await this.findTicketOrFail(ticketId);

        if (ticket.reporterId !== user.id) {
            throw new ForbiddenException('Só quem reportou pode confirmar a reparação.');
        }

        if (ticket.status !== WsTicketStatus.RESOLVED) {
            throw new BadRequestException('O problema ainda não foi marcado como resolvido.');
        }

        const comment = dto.comment?.trim() || null;

        const updated = await this.prisma.$transaction(async (tx) => {
            await lockWorkstation(tx, ticket.workstationId);

            const current = await tx.wsTicket.findUniqueOrThrow({ where: { id: ticketId } });

            if (current.status !== WsTicketStatus.RESOLVED) {
                throw new ConflictException('O estado do problema mudou entretanto; actualize a página.');
            }

            if (!dto.fixed) {
                await this.assertNoActiveDuplicate(tx, current);
            }

            const result = await tx.wsTicket.update({
                where: { id: ticketId },
                data: dto.fixed
                    ? { status: WsTicketStatus.CLOSED, closedAt: new Date() }
                    : { status: WsTicketStatus.OPEN, resolvedAt: null, resolvedById: null },
            });

            await tx.wsTicketEvent.create({
                data: {
                    ticketId,
                    actorId: user.id,
                    type: dto.fixed ? WsTicketEventType.VERIFIED : WsTicketEventType.REOPENED,
                    fromStatus: WsTicketStatus.RESOLVED,
                    toStatus: result.status,
                    comment,
                },
            });

            await this.workstations.recomputeHealth(tx, ticket.workstationId);

            return result;
        });

        await this.workstations.publishHealth(ticket.workstationId);
        await this.publishTicket(ticketId, dto.fixed ? WsTicketEventType.VERIFIED : WsTicketEventType.REOPENED);

        if (!dto.fixed) {
            this.notifier.reopened(ticketId, comment);
        }

        return {
            success: true,
            message: dto.fixed ? 'Obrigado! Problema fechado.' : 'Problema reaberto; o staff foi avisado.',
            data: updated,
        };
    }

    async listMine(user: Actor, query: MyTicketsQueryDto) {
        const where: Prisma.WsTicketWhereInput = {
            reporterId: user.id,
            ...(query.status ? { status: query.status } : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.wsTicket.findMany({
                where,
                include: { workstation: { select: workstationSummarySelect } },
                orderBy: { createdAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.wsTicket.count({ where }),
        ]);

        return paginate(data, total, query.page, query.perPage);
    }

    // Detalhe para quem reportou ou confirmou: sem notas internas
    async getForStudent(user: Actor, ticketId: string) {
        const ticket = await this.prisma.wsTicket.findUnique({
            where: { id: ticketId },
            include: {
                workstation: { select: workstationSummarySelect },
                attachments: { orderBy: { createdAt: 'asc' } },
                events: { where: { internal: false }, orderBy: { createdAt: 'asc' } },
                confirmations: { where: { userId: user.id }, select: { id: true } },
            },
        });

        if (!ticket) {
            throw new NotFoundException('Ticket não encontrado.');
        }

        const { confirmations, reporterId, ...data } = ticket;

        if (reporterId !== user.id && confirmations.length === 0) {
            throw new NotFoundException('Ticket não encontrado.');
        }

        // Os outros cadetes (quem reportou, quem fez "+1") não são identificados; o staff é
        const studentEvents = new Set<WsTicketEventType>([
            WsTicketEventType.CREATED,
            WsTicketEventType.CONFIRMED,
            WsTicketEventType.VERIFIED,
            WsTicketEventType.REOPENED,
        ]);
        const events = (await this.users.attach(ticket.events, 'actorId', 'actor')).map((event) =>
            studentEvents.has(event.type) && event.actorId !== user.id
                ? { ...event, actorId: null, actor: null }
                : event);

        return {
            success: true,
            data: {
                ...data,
                isReporter: reporterId === user.id,
                attachments: await this.withUrls(ticket.attachments),
                events,
                assignee: (await this.users.attach([ticket], 'assigneeId', 'assignee'))[0].assignee,
            },
        };
    }

    /*
     * ============================================================
     * STAFF
     * ============================================================
     */

    async listForStaff(staff: Actor, query: StaffTicketQueryDto) {
        const where: Prisma.WsTicketWhereInput = {
            ...(query.status ? { status: query.status } : {}),
            ...(query.active === 'true' ? { status: { in: ACTIVE_STATUSES } } : {}),
            ...(query.active === 'false' ? { status: { notIn: ACTIVE_STATUSES } } : {}),
            ...(query.workstationId ? { workstationId: query.workstationId } : {}),
            ...(query.clusterId ? { workstation: { clusterId: query.clusterId } } : {}),
            ...(query.category ? { category: query.category } : {}),
            ...(query.impact ? { impact: query.impact } : {}),
            ...(query.assigned === 'me' ? { assigneeId: staff.id } : {}),
            ...(query.assigned === 'none' ? { assigneeId: null } : {}),
        };

        const orderBy: Prisma.WsTicketOrderByWithRelationInput[] =
            query.sort === 'newest' ? [{ createdAt: 'desc' }]
                : query.sort === 'oldest' ? [{ createdAt: 'asc' }]
                    // BLOCKING vem depois de PARTIAL no enum: desc põe os bloqueantes primeiro
                    : [{ impact: 'desc' }, { confirmationsCount: 'desc' }, { createdAt: 'asc' }];

        const [data, total] = await this.prisma.$transaction([
            this.prisma.wsTicket.findMany({
                where,
                include: {
                    workstation: { select: workstationSummarySelect },
                    _count: { select: { attachments: true } },
                },
                orderBy,
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.wsTicket.count({ where }),
        ]);

        const withReporter = await this.users.attach(data, 'reporterId', 'reporter');
        const withAssignee = await this.users.attach(withReporter, 'assigneeId', 'assignee');

        return paginate(withAssignee, total, query.page, query.perPage);
    }

    async getForStaff(ticketId: string) {
        const ticket = await this.prisma.wsTicket.findUnique({
            where: { id: ticketId },
            include: {
                workstation: { select: { ...workstationSummarySelect, assetTag: true, notes: true } },
                attachments: { orderBy: { createdAt: 'asc' } },
                events: { orderBy: { createdAt: 'asc' } },
            },
        });

        if (!ticket) {
            throw new NotFoundException('Ticket não encontrado.');
        }

        const previousTicket = ticket.previousTicketId
            ? await this.prisma.wsTicket.findUnique({
                where: { id: ticket.previousTicketId },
                select: { id: true, number: true, rootCause: true, resolutionNote: true, resolvedAt: true },
            })
            : null;

        const [withPeople] = await this.users.attach(
            await this.users.attach(
                await this.users.attach([ticket], 'reporterId', 'reporter'),
                'assigneeId',
                'assignee',
            ),
            'resolvedById',
            'resolvedBy',
        );

        return {
            success: true,
            data: {
                ...withPeople,
                previousTicket,
                allowedTransitions: allowedStaffTransitions(ticket.status),
                attachments: await this.withUrls(ticket.attachments),
                events: await this.users.attach(ticket.events, 'actorId', 'actor'),
            },
        };
    }

    async updateStatus(staff: Actor, ticketId: string, dto: UpdateTicketStatusDto) {
        const { workstationId } = await this.findTicketOrFail(ticketId);

        const resolutionNote = dto.resolutionNote?.trim();
        const rejectReason = dto.rejectReason?.trim();

        if (dto.status === WsTicketStatus.RESOLVED && (!dto.rootCause || !resolutionNote)) {
            throw new BadRequestException('Indique a causa real (rootCause) e o que foi feito (resolutionNote).');
        }

        if (dto.status === WsTicketStatus.REJECTED && !rejectReason) {
            throw new BadRequestException('Indique o motivo da rejeição (rejectReason).');
        }

        const updated = await this.prisma.$transaction(async (tx) => {
            await lockWorkstation(tx, workstationId);

            // Lido dentro do lock: outro membro do staff pode ter mudado o estado entretanto
            const ticket = await tx.wsTicket.findUniqueOrThrow({ where: { id: ticketId } });

            if (!canStaffTransition(ticket.status, dto.status)) {
                throw new BadRequestException(
                    `Não é possível passar de ${ticket.status} para ${dto.status}. ` +
                    `Estados possíveis: ${allowedStaffTransitions(ticket.status).join(', ') || 'nenhum'}.`,
                );
            }

            if (dto.status === WsTicketStatus.OPEN) {
                await this.assertNoActiveDuplicate(tx, ticket);
            }

            const now = new Date();
            const data: Prisma.WsTicketUncheckedUpdateInput = { status: dto.status };

            // Primeira resposta do staff (MTTA)
            if (ticket.status === WsTicketStatus.OPEN && !ticket.acknowledgedAt) {
                data.acknowledgedAt = now;
            }

            // Quem pega no ticket fica responsável, se ainda não houver
            if (isActiveStatus(dto.status) && dto.status !== WsTicketStatus.OPEN && !ticket.assigneeId) {
                data.assigneeId = staff.id;
            }

            switch (dto.status) {
                case WsTicketStatus.RESOLVED:
                    Object.assign(data, { resolvedAt: now, resolvedById: staff.id, rootCause: dto.rootCause, resolutionNote });
                    break;
                case WsTicketStatus.REJECTED:
                    Object.assign(data, { rejectReason, closedAt: now });
                    break;
                case WsTicketStatus.CLOSED:
                    data.closedAt = now;
                    break;
                case WsTicketStatus.OPEN:
                    Object.assign(data, { resolvedAt: null, resolvedById: null, closedAt: null, rejectReason: null });
                    break;
            }

            const result = await tx.wsTicket.update({ where: { id: ticketId }, data });

            await tx.wsTicketEvent.create({
                data: {
                    ticketId,
                    actorId: staff.id,
                    type: WsTicketEventType.STATUS_CHANGED,
                    fromStatus: ticket.status,
                    toStatus: dto.status,
                    comment: dto.comment?.trim() || resolutionNote || rejectReason || null,
                },
            });

            await this.workstations.recomputeHealth(tx, workstationId);

            return result;
        });

        await this.workstations.publishHealth(workstationId);
        await this.publishTicket(ticketId, WsTicketEventType.STATUS_CHANGED);
        this.notifier.statusChanged(ticketId, dto.status);

        return { success: true, message: 'Estado do ticket actualizado.', data: updated };
    }

    async assign(staff: Actor, ticketId: string, dto: AssignTicketDto) {
        const { workstationId } = await this.findTicketOrFail(ticketId);

        const assignee = dto.unassign
            ? null
            : dto.login
                ? await this.users.findStaffByLoginOrFail(dto.login)
                : { id: staff.id };

        const updated = await this.prisma.$transaction(async (tx) => {
            await lockWorkstation(tx, workstationId);

            const ticket = await tx.wsTicket.findUniqueOrThrow({ where: { id: ticketId } });

            if (!isActiveStatus(ticket.status)) {
                throw new BadRequestException('Só é possível atribuir tickets em aberto.');
            }

            const opening = assignee !== null && ticket.status === WsTicketStatus.OPEN;

            const result = await tx.wsTicket.update({
                where: { id: ticketId },
                data: {
                    assigneeId: assignee?.id ?? null,
                    // Atribuir conta como primeira resposta
                    ...(opening ? { status: WsTicketStatus.ACKNOWLEDGED } : {}),
                    ...(assignee && !ticket.acknowledgedAt ? { acknowledgedAt: new Date() } : {}),
                },
            });

            await tx.wsTicketEvent.create({
                data: {
                    ticketId,
                    actorId: staff.id,
                    type: WsTicketEventType.ASSIGNED,
                    ...(opening ? { fromStatus: WsTicketStatus.OPEN, toStatus: WsTicketStatus.ACKNOWLEDGED } : {}),
                    comment: assignee ? null : 'Responsável retirado.',
                },
            });

            return result;
        });

        await this.publishTicket(ticketId, WsTicketEventType.ASSIGNED);
        this.notifier.assigned(ticketId, staff.id);

        const [withAssignee] = await this.users.attach([updated], 'assigneeId', 'assignee');

        return {
            success: true,
            message: assignee ? 'Responsável atribuído.' : 'Responsável retirado.',
            data: withAssignee,
        };
    }

    async comment(staff: Actor, ticketId: string, dto: TicketCommentDto) {
        await this.findTicketOrFail(ticketId);

        const event = await this.prisma.wsTicketEvent.create({
            data: {
                ticketId,
                actorId: staff.id,
                type: WsTicketEventType.COMMENT,
                comment: dto.comment.trim(),
                internal: dto.internal ?? false,
            },
        });

        // Uma nota interna só é anunciada ao staff
        await this.publishTicket(ticketId, WsTicketEventType.COMMENT, { staffOnly: event.internal });

        if (!event.internal) {
            this.notifier.commented(ticketId, event.comment ?? '', staff.id);
        }

        return { success: true, message: 'Comentário registado.', data: event };
    }

    // Ficha do posto: todos os tickets e um resumo por categoria e causa
    async workstationHistory(workstationId: string, query: { page: number; perPage: number }) {
        const workstation = await this.prisma.wsWorkstation.findUnique({
            where: { id: workstationId },
            include: { cluster: { select: { id: true, name: true } } },
        });

        if (!workstation) {
            throw new NotFoundException('Posto não encontrado.');
        }

        const where: Prisma.WsTicketWhereInput = { workstationId };

        const [tickets, total] = await this.prisma.$transaction([
            this.prisma.wsTicket.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.wsTicket.count({ where }),
        ]);

        const byCategory = await this.prisma.wsTicket.groupBy({
            by: ['category'],
            where,
            _count: { _all: true },
        });

        const byRootCause = await this.prisma.wsTicket.groupBy({
            by: ['rootCause'],
            where: { workstationId, rootCause: { not: null } },
            _count: { _all: true },
        });

        const withReporter = await this.users.attach(tickets, 'reporterId', 'reporter');
        const withResolver = await this.users.attach(withReporter, 'resolvedById', 'resolvedBy');

        return {
            ...paginate(withResolver, total, query.page, query.perPage),
            workstation,
            summary: {
                totalTickets: total,
                byCategory: Object.fromEntries(byCategory.map((row) => [row.category, row._count._all])),
                byRootCause: Object.fromEntries(byRootCause.map((row) => [row.rootCause ?? 'UNKNOWN', row._count._all])),
            },
        };
    }

    /*
     * ============================================================
     * TAREFAS AUTOMÁTICAS
     * ============================================================
     */

    // Tickets resolvidos sem resposta de quem reportou fecham sozinhos
    async autoCloseResolved(): Promise<number> {
        const tickets = await this.prisma.wsTicket.findMany({
            where: {
                status: WsTicketStatus.RESOLVED,
                resolvedAt: { lt: new Date(Date.now() - WS_AUTO_CLOSE_AFTER_MS) },
            },
            select: { id: true },
        });

        for (const ticket of tickets) {
            const closed = await this.prisma.$transaction(async (tx) => {
                // Pode ter sido reaberto entretanto
                const { count } = await tx.wsTicket.updateMany({
                    where: { id: ticket.id, status: WsTicketStatus.RESOLVED },
                    data: { status: WsTicketStatus.CLOSED, closedAt: new Date() },
                });

                if (count > 0) {
                    await tx.wsTicketEvent.create({
                        data: {
                            ticketId: ticket.id,
                            type: WsTicketEventType.AUTO_CLOSED,
                            fromStatus: WsTicketStatus.RESOLVED,
                            toStatus: WsTicketStatus.CLOSED,
                        },
                    });
                }

                return count > 0;
            });

            if (closed) {
                await this.publishTicket(ticket.id, WsTicketEventType.AUTO_CLOSED);
            }
        }

        return tickets.length;
    }

    // Apaga do MinIO as fotos de tickets fechados há muito tempo (o histórico do ticket mantém-se)
    async purgeOldAttachments(): Promise<number> {
        const attachments = await this.prisma.wsTicketAttachment.findMany({
            where: {
                ticket: {
                    status: { in: [WsTicketStatus.CLOSED, WsTicketStatus.REJECTED] },
                    closedAt: { lt: new Date(Date.now() - WS_ATTACHMENT_RETENTION_MS) },
                },
            },
            select: { id: true, objectKey: true },
            take: 500,
        });

        let purged = 0;

        for (const attachment of attachments) {
            try {
                await this.storage.delete(attachment.objectKey);
                await this.prisma.wsTicketAttachment.delete({ where: { id: attachment.id } });
                purged++;
            } catch (error) {
                this.logger.warn(`Não foi possível apagar a foto ${attachment.objectKey}: ${String(error)}`);
            }
        }

        return purged;
    }

    /*
     * ============================================================
     * AUXILIARES
     * ============================================================
     */

    private async findTicketOrFail(ticketId: string) {
        const ticket = await this.prisma.wsTicket.findUnique({ where: { id: ticketId } });

        if (!ticket) {
            throw new NotFoundException('Ticket não encontrado.');
        }

        return ticket;
    }

    // Avisa os ecrãs abertos (fila, detalhe, app) de que o ticket mudou. Chamar depois da transacção.
    private async publishTicket(
        ticketId: string,
        action: WsTicketEventType,
        options: { staffOnly?: boolean } = {},
    ): Promise<void> {
        const ticket = await this.prisma.wsTicket.findUnique({
            where: { id: ticketId },
            select: {
                id: true,
                number: true,
                workstationId: true,
                status: true,
                confirmationsCount: true,
                assigneeId: true,
                workstation: { select: { clusterId: true } },
            },
        });

        if (!ticket) {
            return;
        }

        this.live.publish({
            type: 'ticket',
            ticketId: ticket.id,
            ticketNumber: ticket.number,
            workstationId: ticket.workstationId,
            clusterId: ticket.workstation.clusterId,
            action,
            status: ticket.status,
            confirmationsCount: ticket.confirmationsCount,
            assigneeId: ticket.assigneeId,
        }, options);
    }

    // Ao reabrir: não pode ficar com dois tickets activos da mesma categoria no mesmo posto
    private async assertNoActiveDuplicate(
        tx: Prisma.TransactionClient,
        ticket: { id: string; workstationId: string; category: WsTicketCategory },
    ): Promise<void> {
        const duplicate = await tx.wsTicket.findFirst({
            where: {
                id: { not: ticket.id },
                workstationId: ticket.workstationId,
                category: ticket.category,
                status: { in: ACTIVE_STATUSES },
            },
            select: { number: true },
        });

        if (duplicate) {
            throw new ConflictException(
                `Já existe um ticket activo para este problema (#${duplicate.number}); acompanhe esse.`,
            );
        }
    }

    private async uploadPhotos(photos: Express.Multer.File[]) {
        const uploaded: { objectKey: string; contentType: string; sizeBytes: number }[] = [];

        try {
            for (const photo of photos) {
                const extension = PHOTO_EXTENSIONS[photo.mimetype] ?? 'bin';
                const objectKey = `workstation-tickets/${randomUUID()}.${extension}`;

                await this.storage.upload(objectKey, photo.buffer, photo.mimetype);
                uploaded.push({ objectKey, contentType: photo.mimetype, sizeBytes: photo.size });
            }
        } catch (error) {
            await this.deleteObjects(uploaded.map((photo) => photo.objectKey));
            throw error;
        }

        return uploaded;
    }

    private async deleteObjects(objectKeys: string[]): Promise<void> {
        for (const objectKey of objectKeys) {
            try {
                await this.storage.delete(objectKey);
            } catch {
                this.logger.warn(`Foto órfã no MinIO: ${objectKey}`);
            }
        }
    }

    private async withUrls<T extends { objectKey: string }>(attachments: T[]) {
        return Promise.all(attachments.map(async (attachment) => ({
            ...attachment,
            url: await this.storage.presignedUrl(attachment.objectKey),
        })));
    }
}
