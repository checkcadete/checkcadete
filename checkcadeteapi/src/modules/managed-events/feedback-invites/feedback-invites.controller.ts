import {
    Body,
    Controller,
    Param,
    Post,
    Get,
    Query,
    UseGuards,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiOperation,
    ApiResponse,
    ApiTags,
    ApiCookieAuth,
    ApiUnauthorizedResponse
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { RequirePermission } from '../../access/decorators/require-permission.decorator';

import { AccessLevel, StaffArea } from '../../../../generated/prisma/enums';

import { FeedbackInvitesService } from './feedback-invites.service';
import { CreateFeedbackInviteDto } from './dto/create-feedback-invite.dto';
import { CreateBulkFeedbackInvitesDto } from './dto/create-bulk-feedback-invites.dto';
import { FeedbackInviteQueryDto } from './dto/feedback-invite-query.dto';

@ApiTags('Convites de Feedback')
@ApiBearerAuth()
@Controller('managed-events')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission(StaffArea.MANAGED_EVENTS)
@ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
@ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
}) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
export class FeedbackInvitesController {
    constructor(
        private readonly feedbackInvitesService: FeedbackInvitesService,
    ) { }

    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @Post(
        ':eventId/participants/:participantId/feedback-invite',
    )
    @ApiOperation({
        operationId: 'createFeedbackInvite',
        summary: 'Enviar convite de avaliação da visita',
        description: 'Envia um convite de avaliação da visita para o participante especificado.',
    })
    @ApiResponse({
        status: 201,
        description: 'Convite enviado com sucesso.',
        content: {
            'application/json': {
                schema: {
                    type: 'object',
                    properties: {
                        id: {
                            type: 'string',
                            example: '123e4567-e89b-12d3-a456-426614174000',
                        },
                        participantId: {
                            type: 'string',
                            example: '123e4567-e89b-12d3-a456-426614174000',
                        },
                        email: {
                            type: 'string',
                            example: 'user@example.com',
                        },
                        sentAt: {
                            type: 'string',
                            example: '2023-01-01T00:00:00.000Z',
                        },
                        expiresAt: {
                            type: 'string',
                            example: '2023-01-01T00:00:00.000Z',
                        },
                        url: {
                            type: 'string',
                            example: 'https://example.com/feedback-invite/123e4567-e89b-12d3-a456-426614174000',
                        },
                    },
                },
            },
        },
    })
    @ApiResponse({
        status: 400,
        description: 'Participante interno (apenas participantes externos recebem avaliação de visita).',
    })
    @ApiResponse({
        status: 404,
        description: 'Evento ou participante não encontrado.',
    })
    @ApiResponse({
        status: 409,
        description: 'Participante sem email, convite pendente já existente (use reenviar=true) ou avaliação já respondida.',
    })
    @ApiResponse({
        status: 502,
        description: 'O 42Ping devolveu um erro inesperado.',
    })
    @ApiResponse({
        status: 503,
        description: 'Integração com o 42Ping não configurada ou indisponível.',
    })
    async create(
        @Param('eventId') eventId: string,
        @Param('participantId') participantId: string,
        @Body() dto: CreateFeedbackInviteDto,
    ) {
        return this.feedbackInvitesService.create(
            eventId,
            participantId,
            dto.reenviar,
        );
    }

    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @Post(':eventId/feedback-invites/bulk')
    @ApiOperation({
        operationId: 'createBulkFeedbackInvites',
        summary: 'Enviar convites de avaliação da visita em massa',
        description: 'Envia convites de avaliação da visita para uma lista de participantes especificados.',
    })
    @ApiResponse({
        status: 201,
        description: 'Convites enviados com sucesso.',
        content: {
            'application/json': {
                schema: {
                    type: 'object',
                    properties: {
                        requested: {
                            type: 'number',
                            example: 3
                        },
                        created: {
                            type: 'number',
                            example: 2
                        },
                        skipped: {
                            type: 'number',
                            example: 0
                        },
                        failed: {
                            type: 'number',
                            example: 1
                        },
                        results: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    participantId: {
                                        type: 'string',
                                        example: 'participant-id-1'
                                    },
                                    status: {
                                        type: 'string',
                                        example: 'created'
                                    },
                                    invite: {
                                        type: 'object',
                                        properties: {
                                            id: {
                                                type: 'string',
                                                example: 'invite-id'
                                            },
                                            email: {
                                                type: 'string',
                                                example: 'empresa@example.com'
                                            },
                                            sentAt: {
                                                type: 'string',
                                                format: 'date-time',
                                                example: '2026-10-01T09:00:00.000Z'
                                            },
                                            expiresAt: {
                                                type: 'string',
                                                format: 'date-time',
                                                example: '2026-10-31T09:00:00.000Z'
                                            },
                                            url: {
                                                type: 'string',
                                                example: 'https://42ping.vercel.app/pt?convite=...'
                                            }
                                        }
                                    }
                                },
                            },
                        }
                    },
                },
            },
        },
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado. Falhas por participante (não encontrado, sem email, convite já existente) são devolvidas com status 201, em results[] com status "failed".',
    })
    async createBulk(
        @Param('eventId') eventId: string,
        @Body() dto: CreateBulkFeedbackInvitesDto,
    ) {
        return this.feedbackInvitesService.createBulk(
            eventId,
            dto,
        );
    }

    @Get(':eventId/feedback-invites')
    @ApiOperation({
        operationId: 'findAllFeedbackInvites',
        summary: 'Listar estado dos convites de avaliação da visita',
        description: 'Lista os participantes externos do evento com o estado do convite de avaliação: NOT_SENT, PENDING, USED ou EXPIRED.',
    })
    @ApiResponse({
        status: 200,
        description: 'Lista paginada de participantes externos e respectivo estado do convite.',
        content: {
            'application/json': {
                schema: {
                    type: 'object',
                    properties: {
                        data: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    participantId: { type: 'string', example: 'cmuh1kpap0001v4weddcj07gl' },
                                    participantName: { type: 'string', example: 'Ana Silva' },
                                    email: { type: 'string', nullable: true, example: 'ana.silva@example.com' },
                                    status: { type: 'string', enum: ['NOT_SENT', 'PENDING', 'USED', 'EXPIRED'], example: 'PENDING' },
                                    sentAt: { type: 'string', format: 'date-time', nullable: true },
                                    expiresAt: { type: 'string', format: 'date-time', nullable: true },
                                    usedAt: { type: 'string', format: 'date-time', nullable: true },
                                },
                            },
                        },
                        pagination: {
                            type: 'object',
                            properties: {
                                page: { type: 'number', example: 1 },
                                perPage: { type: 'number', example: 20 },
                                total: { type: 'number', example: 42 },
                                totalPages: { type: 'number', example: 3 },
                                hasNextPage: { type: 'boolean', example: true },
                                hasPreviousPage: { type: 'boolean', example: false },
                            },
                        },
                    },
                },
            },
        },
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado.',
    })
    async findAll(
        @Param('eventId') eventId: string,
        @Query() query: FeedbackInviteQueryDto,
    ) {
        return this.feedbackInvitesService.findAll(
            eventId,
            query,
        );
    }
}