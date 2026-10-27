import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    ManagedEventParticipantType,
} from '../../../../generated/prisma/enums';
import { randomBytes } from 'crypto';

import { PrismaService } from '../../database/prisma.service';
import { CreateManagedEventParticipantDto } from './dto/create-managed-event-participant.dto';
import { ManagedEventParticipantQueryDto } from './dto/managed-event-participant-query.dto';

import { Prisma } from '../../../../generated/prisma/client';

import { UpdateManagedEventParticipantDto } from './dto/update-managed-event-participant.dto';
import { ImportManagedEventParticipantDto } from './dto/import-managed-event-participant.dto';

import { parse } from 'csv-parse/sync'; // Biblioteca para analisar arquivos CSV de forma síncrona

import { isManualBlockActive } from '../../users/utils/block.util';
import { PaceEnforcementService } from '../../pace-compliance/pace-enforcement.service';

@Injectable()
export class ManagedEventParticipantsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly paceEnforcement: PaceEnforcementService,
    ) { }

    async create(
        eventId: string,
        dto: CreateManagedEventParticipantDto,
    ) {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id: eventId,
            },
            select: {
                id: true,
                status: true,
            },
        });

        if (!event) {
            throw new NotFoundException(
                'Evento gerido não encontrado.',
            );
        }

        if (dto.type === ManagedEventParticipantType.STUDENT) {
            if (!dto.userId) {
                throw new BadRequestException(
                    'userId é obrigatório para participantes do tipo STUDENT.',
                );
            }

            const user = await this.prisma.user.findUnique({
                where: {
                    id: dto.userId,
                },
                select: {
                    id: true,
                    intraId: true,
                    login: true,
                    displayName: true,
                    email: true,
                    imageUrl: true,
                    isBlocked: true,
                    blockedUntil: true,
                },
            });

            if (!user) {
                throw new NotFoundException(
                    'Estudante não encontrado.',
                );
            }

            if (isManualBlockActive(user)) {
                throw new BadRequestException(
                    'O estudante está bloqueado e não pode ser inscrito neste evento.',
                );
            }

            const benefitRestriction =
                await this.paceEnforcement.getBenefitRestriction(user.intraId, user.login);

            if (benefitRestriction.restricted) {
                throw new BadRequestException(
                    `${benefitRestriction.message} O estudante não pode ser inscrito neste evento.`,
                );
            }

            const existingParticipant =
                await this.prisma.managedEventParticipant.findFirst({
                    where: {
                        managedEventId: eventId,
                        userId: dto.userId,
                    },
                    select: {
                        id: true,
                    },
                });

            if (existingParticipant) {
                throw new ConflictException(
                    'Este estudante já está inscrito neste evento.',
                );
            }
        }

        if (dto.type === ManagedEventParticipantType.EXTERNAL) {
            const existingParticipant =
                await this.prisma.managedEventParticipant.findFirst({
                    where: {
                        managedEventId: eventId,
                        type: ManagedEventParticipantType.EXTERNAL,
                        email: dto.email ?? undefined,
                        name: dto.name,
                    },
                    select: {
                        id: true,
                    },
                });

            if (existingParticipant) {
                throw new ConflictException(
                    'Este participante já está inscrito neste evento.',
                );
            }
        }

        const qrToken = randomBytes(32).toString('hex');

        const participant =
            await this.prisma.managedEventParticipant.create({
                data: {
                    managedEventId: eventId,
                    type: dto.type,
                    userId:
                        dto.type === ManagedEventParticipantType.STUDENT
                            ? dto.userId
                            : undefined,
                    name: dto.name,
                    email: dto.email,
                    phone: dto.phone,
                    institution: dto.institution,
                    role: dto.role,
                    category: dto.category,
                    qrToken,
                },
                select: {
                    id: true,
                    managedEventId: true,
                    type: true,
                    userId: true,
                    name: true,
                    email: true,
                    phone: true,
                    institution: true,
                    role: true,
                    category: true,
                    checkedInAt: true,
                    checkedOutAt: true,
                    emailInviteSentAt: true,
                    whatsappInviteSentAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

        return participant;
    }

    async findAll(
        eventId: string,
        query: ManagedEventParticipantQueryDto,
    ) {
        const event = await this.prisma.managedEvent.findUnique({
            where: {
                id: eventId,
            },
            select: {
                id: true,
            },
        });

        if (!event) {
            throw new NotFoundException(
                'Evento gerido não encontrado.',
            );
        }

        const {
            page = 1,
            perPage = 30,
            search,
            type,
            category,
            attendance = 'all',
        } = query;

        const where: Prisma.ManagedEventParticipantWhereInput = {
            managedEventId: eventId,
        };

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
                    email: {
                        contains: searchTerm,
                        mode: 'insensitive',
                    },
                },
                {
                    institution: {
                        contains: searchTerm,
                        mode: 'insensitive',
                    },
                },
            ];
        }

        if (type) {
            where.type = type;
        }

        if (category?.trim()) {
            where.category = {
                equals: category.trim(),
                mode: 'insensitive',
            };
        }

        if (attendance === 'present') {
            where.checkedInAt = {
                not: null,
            };
        }

        if (attendance === 'absent') {
            where.checkedInAt = null;
        }

        const skip = (page - 1) * perPage;

        const [participants, total] =
            await this.prisma.$transaction([
                this.prisma.managedEventParticipant.findMany({
                    where,
                    orderBy: {
                        createdAt: 'desc',
                    },
                    skip,
                    take: perPage,
                    select: {
                        id: true,
                        managedEventId: true,
                        type: true,
                        userId: true,
                        name: true,
                        email: true,
                        phone: true,
                        institution: true,
                        role: true,
                        category: true,
                        checkedInAt: true,
                        checkedOutAt: true,
                        emailInviteSentAt: true,
                        whatsappInviteSentAt: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                }),

                this.prisma.managedEventParticipant.count({
                    where,
                }),
            ]);

        const totalPages = Math.ceil(total / perPage);

        return {
            success: true,
            data: participants,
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

    async findOne(
        eventId: string,
        participantId: string,
    ) {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    id: participantId,
                    managedEventId: eventId,
                },
                select: {
                    id: true,
                    managedEventId: true,
                    type: true,
                    userId: true,
                    name: true,
                    email: true,
                    phone: true,
                    institution: true,
                    role: true,
                    category: true,
                    checkedInAt: true,
                    checkedOutAt: true,
                    emailInviteSentAt: true,
                    whatsappInviteSentAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'Participante não encontrado neste evento.',
            );
        }

        return participant;
    }

    async update(
        eventId: string,
        participantId: string,
        dto: UpdateManagedEventParticipantDto,
    ) {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    id: participantId,
                    managedEventId: eventId,
                },
                select: {
                    id: true,
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'Participante não encontrado neste evento.',
            );
        }

        return this.prisma.managedEventParticipant.update({
            where: {
                id: participantId,
            },
            data: {
                ...(dto.name !== undefined && {
                    name: dto.name,
                }),

                ...(dto.email !== undefined && {
                    email: dto.email,
                }),

                ...(dto.phone !== undefined && {
                    phone: dto.phone,
                }),

                ...(dto.institution !== undefined && {
                    institution: dto.institution,
                }),

                ...(dto.role !== undefined && {
                    role: dto.role,
                }),

                ...(dto.category !== undefined && {
                    category: dto.category,
                }),
            },
            select: {
                id: true,
                managedEventId: true,
                type: true,
                userId: true,
                name: true,
                email: true,
                phone: true,
                institution: true,
                role: true,
                category: true,
                checkedInAt: true,
                checkedOutAt: true,
                emailInviteSentAt: true,
                whatsappInviteSentAt: true,
                createdAt: true,
                updatedAt: true,
            },
        });
    }

    async remove(eventId: string, participantId: string) {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    id: participantId,
                    managedEventId: eventId,
                },
                include: {
                    _count: {
                        select: {
                            attendance: true,
                            managedEventParticipantReviews: true,
                        },
                    },
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'Participante não encontrado neste evento.',
            );
        }

        if (participant._count.attendance > 0) {
            throw new ConflictException(
                'Não é possível eliminar um participante que possui histórico de presença.',
            );
        }

        if (participant._count.managedEventParticipantReviews > 0) {
            throw new ConflictException(
                'Não é possível eliminar um participante que possui uma avaliação.',
            );
        }

        await this.prisma.managedEventParticipant.delete({
            where: {
                id: participantId,
            },
        });

        return {
            message: 'Participante eliminado com sucesso.',
        };
    }

    async generateCsvTemplate(): Promise<Buffer> {
        const header = 'name,email,phone,institution,role,category\n';

        // Retorna o cabeçalho como um buffer para download
        return Buffer.from(header, 'utf-8');
    }

    async importCsv(
        eventId: string,
        file: Express.Multer.File,
    ) {
        const event = await this.prisma.managedEvent.findUnique({
            where: { id: eventId },
            select: {
                id: true,
                name: true,
            },
        });

        if (!event) {
            throw new NotFoundException('Evento não encontrado.');
        }

        if (!file) {
            throw new BadRequestException(
                'O ficheiro CSV é obrigatório.',
            );
        }

        if (
            file.mimetype !== 'text/csv' &&
            file.mimetype !== 'application/csv' &&
            !file.originalname.toLowerCase().endsWith('.csv')
        ) {
            throw new BadRequestException(
                'O ficheiro deve estar no formato CSV (.csv).',
            );
        }

        if (!file.buffer || file.buffer.length === 0) {
            throw new BadRequestException(
                'O ficheiro CSV não pode estar vazio.',
            );
        }

        let records: Record<string, string>[];

        try {
            records = parse(file.buffer.toString('utf-8'), {
                columns: true, // Usa a primeira linha como cabeçalho 
                skip_empty_lines: true, // Ignora linhas vazias
                trim: true, // Remove espaços em branco no início e no fim de cada campo
                bom: true, // Remove o BOM (Byte Order Mark) se presente
                delimiter: [',', ';'], // Suporta tanto vírgula quanto ponto e vírgula como delimitadores
                relax_column_count: false, // Garante que todas as linhas tenham o mesmo número de colunas
            });
        } catch {
            throw new BadRequestException(
                'Não foi possível interpretar o ficheiro CSV. Verifique a estrutura e o separador das colunas.',
            );
        }

        if (!records.length) {
            throw new BadRequestException(
                'O ficheiro CSV não contém participantes.',
            );
        }

        const expectedColumns = [
            'name',
            'email',
            'phone',
            'institution',
            'role',
            'category',
        ];

        const receivedColumns = Object.keys(records[0]);

        const missingColumns = expectedColumns.filter(
            (column) => !receivedColumns.includes(column),
        );

        const unexpectedColumns = receivedColumns.filter(
            (column) => !expectedColumns.includes(column),
        );

        if (missingColumns.length > 0 || unexpectedColumns.length > 0) {
            throw new BadRequestException({
                message: 'Estrutura do CSV inválida.',
                missingColumns,
                unexpectedColumns,
                expectedColumns,
            });
        }

        const errors: Array<{
            row: number;
            field?: string;
            message: string;
        }> = [];

        const participants: ImportManagedEventParticipantDto[] = [];

        const emailsInFile = new Set<string>();
        const identityInFile = new Set<string>();

        for (let index = 0; index < records.length; index++) {
            const rowNumber = index + 2;
            const row = records[index];

            const name = row.name?.trim();
            const email = row.email?.trim().toLowerCase() || undefined;
            const phone = row.phone?.trim() || undefined;
            const institution =
                row.institution?.trim() || undefined;
            const role = row.role?.trim() || undefined;
            const category = row.category?.trim();

            if (!name) {
                errors.push({
                    row: rowNumber,
                    field: 'name',
                    message: 'O nome é obrigatório.',
                });
            }

            if (!category) {
                errors.push({
                    row: rowNumber,
                    field: 'category',
                    message: 'A categoria é obrigatória.',
                });
            }

            if (email) {
                const emailRegex =
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

                if (!emailRegex.test(email)) {
                    errors.push({
                        row: rowNumber,
                        field: 'email',
                        message: 'O email não possui um formato válido.',
                    });
                }

                if (emailsInFile.has(email)) {
                    errors.push({
                        row: rowNumber,
                        field: 'email',
                        message:
                            'Este email aparece mais de uma vez no ficheiro.',
                    });
                }

                emailsInFile.add(email);
            }

            if (!name || !category) {
                continue;
            }

            const identity = [
                name.toLowerCase(),
                institution?.toLowerCase() ?? '',
            ].join('|');

            if (!email && identityInFile.has(identity)) {
                errors.push({
                    row: rowNumber,
                    message:
                        'Este participante aparece mais de uma vez no ficheiro.',
                });
            }

            identityInFile.add(identity);

            participants.push({
                name,
                email,
                phone,
                institution,
                role,
                category,
            });
        }

        if (errors.length > 0) {
            throw new BadRequestException({
                message:
                    'O ficheiro contém erros de validação.',
                errors,
            });
        }

        /*
         * Verificar participantes que já estão inscritos
         * antes de alterar a base de dados.
         */
        const existingParticipants =
            await this.prisma.managedEventParticipant.findMany({
                where: {
                    managedEventId: eventId,
                    type: 'EXTERNAL',
                    OR: [
                        ...participants
                            .filter((participant) => participant.email)
                            .map((participant) => ({
                                email: participant.email,
                            })),

                        ...participants.map((participant) => ({
                            name: participant.name,
                            institution: participant.institution,
                        })),
                    ],
                },
                select: {
                    name: true,
                    email: true,
                    institution: true,
                },
            });

        const existingEmails = new Set(
            existingParticipants
                .filter((participant) => participant.email)
                .map((participant) =>
                    participant.email!.toLowerCase(),
                ),
        );

        const existingIdentities = new Set(
            existingParticipants.map((participant) =>
                [
                    participant.name.toLowerCase(),
                    participant.institution?.toLowerCase() ?? '',
                ].join('|'),
            ),
        );

        const duplicateErrors: Array<{
            row: number;
            field?: string;
            message: string;
        }> = [];

        for (
            let index = 0;
            index < participants.length;
            index++
        ) {
            const participant = participants[index];
            const rowNumber = index + 2;

            if (
                participant.email &&
                existingEmails.has(participant.email)
            ) {
                duplicateErrors.push({
                    row: rowNumber,
                    field: 'email',
                    message:
                        `O participante com o email "${participant.email}" já está inscrito neste evento.`,
                });

                continue;
            }

            const identity = [
                participant.name.toLowerCase(),
                participant.institution?.toLowerCase() ?? '',
            ].join('|');

            if (existingIdentities.has(identity)) {
                duplicateErrors.push({
                    row: rowNumber,
                    message:
                        `O participante "${participant.name}" já está inscrito neste evento.`,
                });
            }
        }

        if (duplicateErrors.length > 0) {
            throw new ConflictException({
                message:
                    'Existem participantes que já estão inscritos neste evento.',
                errors: duplicateErrors,
            });
        }

        const created = await this.prisma.$transaction(
            participants.map((participant) =>
                this.prisma.managedEventParticipant.create({
                    data: {
                        managedEventId: eventId,
                        type: 'EXTERNAL',

                        name: participant.name,
                        email: participant.email,
                        phone: participant.phone,
                        institution: participant.institution,
                        role: participant.role,
                        category: participant.category,

                        qrToken: randomBytes(32).toString('hex'),
                    },

                    select: {
                        id: true,
                        name: true,
                        email: true,
                        phone: true,
                        institution: true,
                        role: true,
                        category: true,
                        type: true,
                        createdAt: true,
                    },
                }),
            ),
        );

        return {
            message: `${created.length} participante(s) importado(s) com sucesso.`,
            imported: created.length,
            data: created,
        };
    }
}
