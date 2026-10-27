import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import {
    PingService,
    CreateFeedbackInviteResponse,
} from '../../integrations/42ping/42ping.service';
import type {
    ManagedEvent,
    ManagedEventParticipant,
    Prisma,
} from '../../../../generated/prisma/client';

import { CreateBulkFeedbackInvitesDto } from './dto/create-bulk-feedback-invites.dto';
import {
    BulkFeedbackInviteResponseDto,
    BulkFeedbackInviteResultDto,
} from './dto/bulk-feedback-invite-response.dto';
import {
    FeedbackInviteQueryDto,
    FeedbackInviteStatus,
} from './dto/feedback-invite-query.dto';
import { FeedbackInviteResponseDto } from './dto/feedback-invite-response.dto';

@Injectable()
export class FeedbackInvitesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly pingService: PingService,
    ) { }

    async create(
        eventId: string,
        participantId: string,
        reenviar = false,
    ): Promise<CreateFeedbackInviteResponse> {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    id: participantId,
                    managedEventId: eventId,
                },
                include: {
                    managedEvent: true,
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'Participante não encontrado neste evento.',
            );
        }

        if (participant.type !== 'EXTERNAL') {
            throw new BadRequestException(
                'Participante interno não recebe avaliação de visita.',
            );
        }

        if (!participant.email?.trim()) {
            throw new ConflictException(
                'O participante não possui email para receber o convite.',
            );
        }

        return this.sendInvite(
            participant,
            participant.managedEvent,
            reenviar,
        );
    }

    async createBulk(
        managedEventId: string,
        dto: CreateBulkFeedbackInvitesDto,
    ): Promise<BulkFeedbackInviteResponseDto> {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id: managedEventId,
            },
        });

        if (!event) {
            throw new NotFoundException(
                'Evento não encontrado.',
            );
        }

        const participants =
            await this.prisma.managedEventParticipant.findMany({
                where: {
                    id: {
                        in: dto.participantIds,
                    },
                    managedEventId,
                },
            });

        const participantsMap = new Map(
            participants.map((participant) => [
                participant.id,
                participant,
            ]),
        );

        const results: BulkFeedbackInviteResultDto[] = [];

        for (const participantId of dto.participantIds) {
            const participant = participantsMap.get(participantId);

            if (!participant) {
                results.push({
                    participantId,
                    status: 'failed',
                    message: 'Participante não encontrado neste evento.',
                });

                continue;
            }

            if (participant.type !== 'EXTERNAL') {
                results.push({
                    participantId,
                    status: 'skipped',
                    message: 'Participante interno não recebe avaliação de visita.',
                });

                continue;
            }

            if (!participant.email?.trim()) {
                results.push({
                    participantId,
                    status: 'failed',
                    message: 'Participante não possui email.',
                });

                continue;
            }

            try {
                const invite = await this.sendInvite(
                    participant,
                    event,
                    dto.reenviar ?? false,
                );

                // Só marca como criado depois de o convite estar também guardado localmente,
                // para que o mesmo participante não apareça como "created" e "failed".
                results.push({
                    participantId,
                    status: 'created',
                    invite: {
                        id: invite.id,
                        email: invite.email,
                        sentAt: invite.sentAt,
                        expiresAt: invite.expiresAt,
                        url: invite.url,
                    },
                });
            } catch (error) {
                results.push({
                    participantId,
                    status: 'failed',
                    message:
                        error instanceof Error
                            ? error.message
                            : 'Falha ao criar convite.',
                });
            }
        }

        return {
            requested: dto.participantIds.length,
            created: results.filter(
                (result) => result.status === 'created',
            ).length,
            skipped: results.filter(
                (result) => result.status === 'skipped',
            ).length,
            failed: results.filter(
                (result) => result.status === 'failed',
            ).length,
            results,
        };
    }

    /**
     * Lista os participantes externos do evento com o estado do respectivo convite de avaliação.
     * Participantes sem convite aparecem com o estado NOT_SENT.
     */
    async findAll(
        managedEventId: string,
        query: FeedbackInviteQueryDto,
    ) {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id: managedEventId,
            },
            select: {
                id: true,
            },
        });

        if (!event) {
            throw new NotFoundException('Evento não encontrado.');
        }

        const page = query.page;
        const perPage = query.perPage;
        const skip = (page - 1) * perPage;
        const now = new Date();

        // O filtro de estado é aplicado na base de dados para que a paginação e o total fiquem correctos.
        const where: Prisma.ManagedEventParticipantWhereInput = {
            managedEventId,
            type: 'EXTERNAL',
            ...(query.search
                ? {
                    OR: [
                        {
                            name: {
                                contains: query.search,
                                mode: 'insensitive',
                            },
                        },
                        {
                            email: {
                                contains: query.search,
                                mode: 'insensitive',
                            },
                        },
                    ],
                }
                : {}),
            ...(query.status
                ? this.buildStatusFilter(managedEventId, query.status, now)
                : {}),
        };

        const [participants, total] = await Promise.all([
            this.prisma.managedEventParticipant.findMany({
                where,
                select: {
                    id: true,
                    name: true,
                    email: true,
                    visitFeedbackInvites: {
                        where: {
                            managedEventId,
                        },
                        take: 1,
                        select: {
                            sentAt: true,
                            expiresAt: true,
                            usedAt: true,
                            visitFeedback: {
                                select: {
                                    submittedAt: true,
                                },
                            },
                        },
                    },
                },
                orderBy: {
                    name: 'asc',
                },
                skip,
                take: perPage,
            }),

            this.prisma.managedEventParticipant.count({
                where,
            }),
        ]);

        const data: FeedbackInviteResponseDto[] = participants.map(
            (participant) => {
                const invite = participant.visitFeedbackInvites[0];

                if (!invite) {
                    return {
                        participantId: participant.id,
                        participantName: participant.name,
                        email: participant.email,
                        status: 'NOT_SENT',
                        sentAt: null,
                        expiresAt: null,
                        usedAt: null,
                    };
                }

                // Um feedback já sincronizado também conta como utilizado,
                // mesmo que o usedAt local ainda não tenha sido preenchido.
                const usedAt =
                    invite.usedAt ??
                    invite.visitFeedback?.submittedAt ??
                    null;

                let status: FeedbackInviteResponseDto['status'];

                if (usedAt) {
                    status = 'USED';
                } else if (invite.expiresAt <= now) {
                    status = 'EXPIRED';
                } else {
                    status = 'PENDING';
                }

                return {
                    participantId: participant.id,
                    participantName: participant.name,
                    email: participant.email,
                    status,
                    sentAt: invite.sentAt.toISOString(),
                    expiresAt: invite.expiresAt.toISOString(),
                    usedAt: usedAt?.toISOString() ?? null,
                };
            },
        );

        const totalPages = Math.ceil(total / perPage);

        return {
            data,
            pagination: {
                page,
                perPage,
                total,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        };
    }

    /**
     * Cria (ou renova) o convite no 42Ping e guarda a referência localmente,
     * necessária para associar o feedback durante a sincronização.
     */
    private async sendInvite(
        participant: ManagedEventParticipant,
        event: ManagedEvent,
        reenviar: boolean,
    ): Promise<CreateFeedbackInviteResponse> {
        const invite = await this.pingService.createFeedbackInvite({
            participantId: participant.id,
            managedEventId: event.id,

            name: participant.name,
            email: participant.email!.trim(),
            phone: participant.phone,
            institution: participant.institution,
            role: participant.role,

            eventName: event.name,
            eventDate: event.date
                .toISOString()
                .slice(0, 10),

            reenviar,
        });

        await this.prisma.visitFeedbackInvite.upsert({
            where: {
                participantId_managedEventId: {
                    participantId: participant.id,
                    managedEventId: event.id,
                },
            },
            create: {
                externalInviteId: invite.id,
                participantId: participant.id,
                managedEventId: event.id,
                sentAt: new Date(invite.sentAt),
                expiresAt: new Date(invite.expiresAt),
            },
            update: {
                externalInviteId: invite.id,
                sentAt: new Date(invite.sentAt),
                expiresAt: new Date(invite.expiresAt),
            },
        });

        return invite;
    }

    private buildStatusFilter(
        managedEventId: string,
        status: FeedbackInviteStatus,
        now: Date,
    ): Prisma.ManagedEventParticipantWhereInput {
        const notUsed: Prisma.VisitFeedbackInviteWhereInput = {
            usedAt: null,
            visitFeedback: {
                is: null,
            },
        };

        switch (status) {
            case 'NOT_SENT':
                return {
                    visitFeedbackInvites: {
                        none: {
                            managedEventId,
                        },
                    },
                };

            case 'USED':
                return {
                    visitFeedbackInvites: {
                        some: {
                            managedEventId,
                            OR: [
                                { usedAt: { not: null } },
                                { visitFeedback: { isNot: null } },
                            ],
                        },
                    },
                };

            case 'EXPIRED':
                return {
                    visitFeedbackInvites: {
                        some: {
                            managedEventId,
                            ...notUsed,
                            expiresAt: { lte: now },
                        },
                    },
                };

            case 'PENDING':
                return {
                    visitFeedbackInvites: {
                        some: {
                            managedEventId,
                            ...notUsed,
                            expiresAt: { gt: now },
                        },
                    },
                };
        }
    }
}
