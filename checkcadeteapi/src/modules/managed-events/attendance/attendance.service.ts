import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/browser';
import { PrismaService } from '../../database/prisma.service';
import { ManagedEventAttendanceAction, ManagedEventStatus } from '../../../../generated/prisma/enums';

import { ManagedEventAttendanceQueryDto } from './dto/managed-event-attendance-query.dto';

@Injectable()
export class AttendanceService {
    constructor(private readonly prisma: PrismaService) { }

    async checkIn(
        eventId: string,
        token: string,
        performedById: string,
    ) {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    managedEventId: eventId,
                    qrToken: token,
                },
                include: {
                    managedEvent: true,
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'QR Code inválido ou participante não pertence a este evento.',
            );
        }

        if (
            participant.managedEvent.status === ManagedEventStatus.CANCELLED ||
            participant.managedEvent.status === ManagedEventStatus.CONCLUDED
        ) {
            throw new ConflictException(
                'Não é possível realizar check-in neste evento, pois ele está cancelado ou concluído.',
            );
        }

        if (participant.checkedInAt) {
            throw new ConflictException(
                'Este participante já realizou o check-in.',
            );
        }

        const now = new Date();

        const result = await this.prisma.$transaction(async (tx) => {
            const attendance =
                await tx.managedEventAttendance.create({
                    data: {
                        participantId: participant.id,
                        action: ManagedEventAttendanceAction.CHECKIN,
                        occurredAt: now,
                        performedById,
                    },
                });

            const updatedParticipant =
                await tx.managedEventParticipant.update({
                    where: {
                        id: participant.id,
                    },
                    data: {
                        checkedInAt: now,
                    },
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        type: true,
                        category: true,
                        checkedInAt: true,
                        checkedOutAt: true,
                    },
                });

            return {
                attendance,
                participant: updatedParticipant,
            };
        });

        return {
            message: 'Check-in realizado com sucesso.',
            participant: result.participant,
            attendance: {
                id: result.attendance.id,
                action: result.attendance.action,
                occurredAt: result.attendance.occurredAt,
            },
        };
    }

    async checkOut(
        eventId: string,
        token: string,
        performedById: string,
    ) {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    managedEventId: eventId,
                    qrToken: token,
                },
                include: {
                    managedEvent: true,
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'QR Code inválido ou participante não pertence a este evento.',
            );
        }

        if (
            participant.managedEvent.status === ManagedEventStatus.CANCELLED
        ) {
            throw new ConflictException(
                'Não é possível realizar check-out de um evento cancelado.',
            );
        }

        if (!participant.checkedInAt) {
            throw new ConflictException(
                'O participante ainda não realizou o check-in.',
            );
        }

        if (participant.checkedOutAt) {
            throw new ConflictException(
                'Este participante já realizou o check-out.',
            );
        }

        const now = new Date();

        const result = await this.prisma.$transaction(async (tx) => {
            const attendance =
                await tx.managedEventAttendance.create({
                    data: {
                        participantId: participant.id,
                        action: ManagedEventAttendanceAction.CHECKOUT,
                        occurredAt: now,
                        performedById,
                    },
                });

            const updatedParticipant =
                await tx.managedEventParticipant.update({
                    where: {
                        id: participant.id,
                    },
                    data: {
                        checkedOutAt: now,
                    },
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        type: true,
                        category: true,
                        checkedInAt: true,
                        checkedOutAt: true,
                    },
                });

            return {
                attendance,
                participant: updatedParticipant,
            };
        });

        return {
            message: 'Check-out realizado com sucesso.',
            participant: result.participant,
            attendance: {
                id: result.attendance.id,
                action: result.attendance.action,
                occurredAt: result.attendance.occurredAt,
            },
        };
    }

    async findAll(
        eventId: string,
        query: ManagedEventAttendanceQueryDto,
    ) {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id: eventId,
            },
        });

        if (!event) {
            throw new NotFoundException(
                'Evento gerido não encontrado.',
            );
        }

        const {
            page = 1,
            perPage = 20,
            search,
            status = 'all',
        } = query;

        const where: Prisma.ManagedEventParticipantWhereInput = {
            managedEventId: eventId,
        };

        if (search) {
            where.OR = [
                {
                    name: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
                {
                    email: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
                {
                    institution: {
                        contains: search,
                        mode: 'insensitive',
                    },
                },
            ];
        }

        if (status === 'present') {
            where.checkedInAt = {
                not: null,
            };
        }

        if (status === 'absent') {
            where.checkedInAt = null;
        }

        const skip = (page - 1) * perPage;

        const [data, total] = await this.prisma.$transaction([
            this.prisma.managedEventParticipant.findMany({
                where,
                skip,
                take: perPage,
                orderBy: {
                    name: 'asc',
                },
                select: {
                    id: true,
                    type: true,
                    name: true,
                    email: true,
                    phone: true,
                    institution: true,
                    role: true,
                    category: true,
                    checkedInAt: true,
                    checkedOutAt: true,
                    attendance: {
                        orderBy: {
                            occurredAt: 'asc',
                        },
                        select: {
                            id: true,
                            action: true,
                            occurredAt: true,
                            performedBy: {
                                select: {
                                    id: true,
                                    displayName: true,
                                    login: true,
                                },
                            },
                        },
                    },
                },
            }),

            this.prisma.managedEventParticipant.count({
                where,
            }),
        ]);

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

    async getSummary(eventId: string) {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id: eventId,
            },
            select: {
                id: true,
                name: true,
                status: true,
            },
        });

        if (!event) {
            throw new NotFoundException(
                'Evento gerido não encontrado.',
            );
        }

        const [
            totalParticipants,
            totalPresent,
            totalAbsent,
            totalCheckedOut,
        ] = await this.prisma.$transaction([
            this.prisma.managedEventParticipant.count({
                where: {
                    managedEventId: eventId,
                },
            }),

            this.prisma.managedEventParticipant.count({
                where: {
                    managedEventId: eventId,
                    checkedInAt: {
                        not: null,
                    },
                },
            }),

            this.prisma.managedEventParticipant.count({
                where: {
                    managedEventId: eventId,
                    checkedInAt: null,
                },
            }),

            this.prisma.managedEventParticipant.count({
                where: {
                    managedEventId: eventId,
                    checkedOutAt: {
                        not: null,
                    },
                },
            }),
        ]);

        const totalStillPresent =
            totalPresent - totalCheckedOut;

        const attendanceRate =
            totalParticipants === 0
                ? 0
                : Number(
                    (
                        (totalPresent / totalParticipants) *
                        100
                    ).toFixed(2),
                );

        return {
            event: {
                id: event.id,
                name: event.name,
                status: event.status,
            },
            summary: {
                totalParticipants,
                totalPresent,
                totalAbsent,
                totalCheckedOut,
                totalStillPresent,
                attendanceRate,
            },
        };
    }
}