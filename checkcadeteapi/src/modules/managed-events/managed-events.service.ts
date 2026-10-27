import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateManagedEventDto } from './dto/create-managed-event.dto';

import { Prisma } from '../../../generated/prisma/browser';
import { ManagedEventQueryDto } from './dto/managed-event-query.dto';
import { UpdateManagedEventDto } from './dto/update-managed-event.dto';

@Injectable()
export class ManagedEventsService {
    constructor(private readonly prisma: PrismaService) { }

    async create(
        dto: CreateManagedEventDto,
    ) {
        if (dto.intraEventId !== undefined) {
            const existingEvent = await this.prisma.managedEvent.findUnique({
                where: {
                    intraEventId: dto.intraEventId,
                },
                select: {
                    id: true,
                },
            });

            if (existingEvent) {
                throw new ConflictException(
                    'Já existe um evento associado a este evento da Intra.',
                );
            }
        }

        return this.prisma.managedEvent.create({
            data: {
                name: dto.name,
                type: dto.type,
                description: dto.description,
                location: dto.location,
                date: new Date(dto.date),
                organizer: dto.organizer,
                intraEventId: dto.intraEventId,
            },
        });
    }

    async findAll(query: ManagedEventQueryDto) {
        const {
            page = 1,
            perPage = 20,
            search,
            status,
            type,
            dateFrom,
            dateTo,
        } = query;

        const where: Prisma.ManagedEventWhereInput = {};

        if (search?.trim()) {
            const searchTerm = search.trim();

            where.OR = [
                {
                    name: {
                        contains: searchTerm,
                        mode: 'insensitive',
                    },
                },
                {
                    organizer: {
                        contains: searchTerm,
                        mode: 'insensitive',
                    },
                },
                {
                    location: {
                        contains: searchTerm,
                        mode: 'insensitive',
                    },
                },
            ];
        }

        if (status) {
            where.status = status;
        }

        if (type?.trim()) {
            where.type = {
                equals: type.trim(),
                mode: 'insensitive',
            };
        }

        if (dateFrom || dateTo) {
            where.date = {};

            if (dateFrom) {
                where.date.gte = new Date(dateFrom);
            }

            if (dateTo) {
                where.date.lte = new Date(dateTo);
            }
        }

        const skip = (page - 1) * perPage;

        const [events, total] = await this.prisma.$transaction([
            this.prisma.managedEvent.findMany({
                where,
                orderBy: {
                    date: 'desc',
                },
                skip,
                take: perPage,
                include: {
                    _count: {
                        select: {
                            participants: true,
                        },
                    },
                },
            }),

            this.prisma.managedEvent.count({
                where,
            }),
        ]);

        const totalPages = Math.ceil(total / perPage);

        return {
            success: true,
            data: events,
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

    async findOne(id: string) {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id,
            },
            include: {
                _count: {
                    select: {
                        participants: true,
                    },
                },
            },
        });

        if (!event) {
            throw new NotFoundException(
                'Evento gerido não encontrado.',
            );
        }

        return event;
    }

    async update(
        id: string,
        dto: UpdateManagedEventDto,
    ) {
        const existingEvent =
            await this.prisma.managedEvent.findUnique({
                where: { id },
            });

        if (!existingEvent) {
            throw new NotFoundException(
                'Evento gerido não encontrado.',
            );
        }

        if (
            dto.intraEventId !== undefined &&
            dto.intraEventId !== existingEvent.intraEventId
        ) {
            const duplicatedEvent =
                await this.prisma.managedEvent.findUnique({
                    where: {
                        intraEventId: dto.intraEventId,
                    },
                    select: {
                        id: true,
                    },
                });

            if (
                duplicatedEvent &&
                duplicatedEvent.id !== id
            ) {
                throw new ConflictException(
                    'Já existe outro evento associado a este evento do Intra.',
                );
            }
        }

        return this.prisma.managedEvent.update({
            where: { id },
            data: {
                ...(dto.name !== undefined && {
                    name: dto.name,
                }),

                ...(dto.type !== undefined && {
                    type: dto.type,
                }),

                ...(dto.description !== undefined && {
                    description: dto.description,
                }),

                ...(dto.location !== undefined && {
                    location: dto.location,
                }),

                ...(dto.date !== undefined && {
                    date: new Date(dto.date),
                }),

                ...(dto.organizer !== undefined && {
                    organizer: dto.organizer,
                }),

                ...(dto.intraEventId !== undefined && {
                    intraEventId: dto.intraEventId,
                }),

                ...(dto.status !== undefined && {
                    status: dto.status,
                }),
            },
        });
    }

    async remove(id: string) {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id,
            },
            include: {
                _count: {
                    select: {
                        participants: true,
                    },
                },
            },
        });

        if (!event) {
            throw new NotFoundException(
                'Evento gerido não encontrado.',
            );
        }

        if (event._count.participants > 0) {
            throw new ConflictException(
                'Não é possível eliminar um evento que possui participantes.',
            );
        }

        await this.prisma.managedEvent.delete({
            where: {
                id,
            },
        });

        return {
            message: 'Evento eliminado com sucesso.',
        };
    }
}