import {
    Controller,
    Get,
    Delete,
    Post,
    Query,
    Param,
    Res,
    HttpCode,
    UseGuards,
} from '@nestjs/common';
import {
    ApiOperation,
    ApiCookieAuth,
    ApiTags,
    ApiUnauthorizedResponse,
    ApiResponse,
    ApiProduces,
} from '@nestjs/swagger';
import type { Response } from 'express';

import { VisitFeedbackService } from './visit-feedback.service';
import { VisitFeedbackSyncService } from './visit-feedback-sync.service';
import { VisitFeedbackQueryDto } from './dto/visit-feedback-query.dto';
import { VisitFeedbackFilterDto } from './dto/visit-feedback-filter.dto';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';
import { VisitFeedbackSummaryQueryDto } from './dto/visit-feedback-summary-query.dto';

const valueCountsSchema = {
    type: 'array',
    items: {
        type: 'object',
        properties: {
            value: { type: 'string', example: 'web' },
            count: { type: 'integer', example: 12 },
        },
    },
};

@ApiTags('Avaliações de visitas')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
}) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
@ApiResponse({
    status: 403,
    description: 'Acesso negado. O utilizador não tem permissões suficientes para aceder a este recurso.',
})
@Controller('visit-feedback')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission(StaffArea.VISIT_FEEDBACK)
export class VisitFeedbackController {
    constructor(
        private readonly visitFeedbackService: VisitFeedbackService,
        private readonly visitFeedbackSyncService: VisitFeedbackSyncService,
    ) { }

    @Get()
    @ApiOperation({
        operationId: 'findAllVisitFeedbacks',
        summary: 'Obter todas as avaliações de visitas',
        description: 'Obtém as avaliações de visitas, paginadas, com base nos filtros e ordenação fornecidos. Os campos de texto livre e as notas detalhadas estão disponíveis em GET /visit-feedback/:id e na exportação.',
    })
    @ApiResponse({
        status: 200,
        description: 'Avaliações de visitas obtidas com sucesso.',
        schema: {
            type: 'object',
            properties: {
                data: {
                    type: 'array',
                    description: 'Lista de registos retornados',
                    items: {
                        type: 'object',
                        properties: {
                            id: { type: 'string', example: 'clxxx' },
                            inviteId: { type: 'string', example: 'invite_xxx' },
                            participantId: { type: 'string', nullable: true, example: 'participant_xxx' },
                            managedEventId: { type: 'string', nullable: true, example: 'event_xxx' },
                            submittedAt: { type: 'string', format: 'date-time', example: '2026-09-30T12:00:00.000Z' },
                            nomeEmpresa: { type: 'string', example: 'Empresa X' },
                            setor: { type: 'string', example: 'tecnologia' },
                            nomeRepresentante: { type: 'string', example: 'João Silva' },
                            cargo: { type: 'string', example: 'Diretor' },
                            email: { type: 'string', format: 'email', example: 'joao@example.com' },
                            telefone: { type: 'string', example: '+244900000000' },
                            dataVisita: { type: 'string', format: 'date', example: '2026-09-30' },
                            duracaoVisita: { type: 'string', example: 'duas' },
                            numeroParticipantes: { type: 'integer', example: 3 },
                            nivelUrgencia: { type: 'string', example: 'esteAno' },
                            notaGeral: { type: 'integer', example: 5 },
                            recomendacaoNps: { type: 'integer', example: 9 },
                            interessadoParceria: { type: 'string', example: 'sim' },
                            prazoInicio: { type: 'string', nullable: true, example: 'curto' },
                            numeroVagas: { type: 'integer', nullable: true, example: 2 },
                            aceitaSeguimento: { type: 'boolean', example: true },
                            autorizaDivulgacao: { type: 'boolean', example: false },
                            managedEvent: {
                                type: 'object',
                                nullable: true,
                                properties: {
                                    id: { type: 'string', example: 'event_xxx' },
                                    name: { type: 'string', example: 'Visita Unitel' },
                                    date: { type: 'string', format: 'date-time' },
                                },
                            },
                        }
                    }
                },
                pagination: {
                    type: 'object',
                    description: 'Metadados de paginação',
                    properties: {
                        page: { type: 'integer', example: 1 },
                        perPage: { type: 'integer', example: 20 },
                        total: { type: 'integer', example: 1 },
                        totalPages: { type: 'integer', example: 1 },
                        hasNextPage: { type: 'boolean', example: false },
                        hasPreviousPage: { type: 'boolean', example: false }
                    }
                }
            }
        }
    })
    async findAll(
        @Query() query: VisitFeedbackQueryDto,
    ) {
        return this.visitFeedbackService.findAll(query);
    }

    @Get('summary')
    @ApiOperation({
        operationId: 'getVisitFeedbackSummary',
        summary: 'Obter resumo das avaliações de visitas',
        description: 'Estatísticas agregadas das avaliações que correspondem aos filtros: médias, distribuições, NPS, parceria, interesses, evolução mensal, comparação entre eventos e taxa de resposta aos convites (esta depende apenas de managedEventId).',
    })
    @ApiResponse({
        status: 200,
        description: 'Resumo das avaliações de visitas obtido com sucesso.',
        schema: {
            type: 'object',
            properties: {
                total: { type: 'integer', example: 42 },
                averages: {
                    type: 'object',
                    description: 'Média (1-5) de cada nota; null quando não há respostas.',
                    properties: {
                        notaGeral: { type: 'number', example: 4.52 },
                        notaInstalacoes: { type: 'number', example: 4.31 },
                        notaEquipamentos: { type: 'number', example: 4.18 },
                        notaAmbiente: { type: 'number', example: 4.57 },
                        notaMetodologia: { type: 'number', example: 4.76 },
                        notaOrganizacao: { type: 'number', example: 4.43 },
                        notaReceptividade: { type: 'number', example: 4.81 },
                        notaApresentacao: { type: 'number', example: 4.64 },
                        notaConhecimento: { type: 'number', example: 4.72 },
                        notaProfissionalismo: { type: 'number', example: 4.83 },
                        notaAutonomia: { type: 'number', example: 4.55 }
                    }
                },
                groupAverages: {
                    type: 'object',
                    properties: {
                        infraestrutura: { type: 'number', example: 4.45 },
                        equipa: { type: 'number', example: 4.71 },
                    },
                },
                ratingDistribution: {
                    type: 'object',
                    description: 'Para cada nota, número de respostas com valor 1 a 5.',
                    example: { notaGeral: { '1': 0, '2': 1, '3': 4, '4': 15, '5': 22 } },
                },
                nps: {
                    type: 'object',
                    properties: {
                        score: { type: 'integer', example: 57 },
                        promotores: { type: 'integer', example: 27 },
                        neutros: { type: 'integer', example: 8 },
                        detratores: { type: 'integer', example: 7 },
                        distribution: {
                            type: 'object',
                            description: 'Número de respostas para cada valor de 0 a 10.',
                            example: { '0': 0, '6': 2, '7': 3, '8': 5, '9': 12, '10': 15 },
                        },
                    }
                },
                partnership: {
                    type: 'object',
                    properties: {
                        sim: { type: 'integer', example: 25 },
                        nao: { type: 'integer', example: 10 },
                        talvez: { type: 'integer', example: 7 }
                    }
                },
                followUp: {
                    type: 'object',
                    properties: {
                        leads: { type: 'integer', description: 'Interesse sim/talvez e aceita seguimento.', example: 20 },
                        aceitaSeguimento: { type: 'integer', example: 30 },
                        autorizaDivulgacao: { type: 'integer', example: 18 },
                    },
                },
                totals: {
                    type: 'object',
                    properties: {
                        numeroParticipantes: { type: 'integer', example: 120 },
                        numeroVagas: { type: 'integer', example: 35 },
                    },
                },
                sectors: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            sector: { type: 'string', example: 'tecnologia' },
                            count: { type: 'integer', example: 18 }
                        }
                    }
                },
                distributions: {
                    type: 'object',
                    description: 'Contagens por opção (inclui opções com 0), ordenadas por frequência.',
                    properties: {
                        areasInteresse: valueCountsSchema,
                        objectivosParceria: valueCountsSchema,
                        tiposColaboracao: valueCountsSchema,
                        nivelUrgencia: valueCountsSchema,
                        prazoInicio: valueCountsSchema,
                        duracaoVisita: valueCountsSchema,
                        conheciaMetodologia: valueCountsSchema,
                    },
                },
                byEvent: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            managedEventId: { type: 'string', nullable: true },
                            eventName: { type: 'string', nullable: true, example: 'Visita Unitel' },
                            eventDate: { type: 'string', format: 'date-time', nullable: true },
                            total: { type: 'integer', example: 10 },
                            notaGeral: { type: 'number', example: 4.6 },
                            nps: { type: 'integer', example: 60 },
                        },
                    },
                },
                timeline: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            month: { type: 'string', example: '2026-09' },
                            total: { type: 'integer', example: 14 },
                            notaGeral: { type: 'number', example: 4.5 },
                            nps: { type: 'integer', example: 55 },
                        },
                    },
                },
                invites: {
                    type: 'object',
                    properties: {
                        sent: { type: 'integer', example: 60 },
                        answered: { type: 'integer', example: 42 },
                        pending: { type: 'integer', example: 10 },
                        expired: { type: 'integer', example: 8 },
                        responseRate: { type: 'number', nullable: true, example: 70 },
                    },
                },
            }
        }
    })
    async getSummary(
        @Query() query: VisitFeedbackSummaryQueryDto,
    ) {
        return this.visitFeedbackService.getSummary(query);
    }

    @Get('export')
    @ApiOperation({
        operationId: 'exportVisitFeedbacks',
        summary: 'Exportar avaliações de visitas (CSV)',
        description: 'Exporta todas as avaliações que correspondem aos filtros, com todos os campos do formulário, em CSV (separador ";", UTF-8 com BOM, compatível com Excel).',
    })
    @ApiProduces('text/csv')
    @ApiResponse({
        status: 200,
        description: 'Ficheiro CSV gerado com sucesso.',
    })
    async export(
        @Query() query: VisitFeedbackFilterDto,
        @Res({ passthrough: true }) response: Response,
    ): Promise<string> {
        const csv = await this.visitFeedbackService.exportCsv(query);
        const date = new Date().toISOString().slice(0, 10);

        response.set({
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="avaliacoes-visitas-${date}.csv"`,
            'Cache-Control': 'no-store',
        });

        return csv;
    }

    @RequirePermission(StaffArea.VISIT_FEEDBACK, AccessLevel.MANAGE)
    @Post('sync')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'syncVisitFeedbacks',
        summary: 'Sincronizar avaliações do 42Ping agora',
        description: 'Executa de imediato a sincronização que corre automaticamente a cada hora.',
    })
    @ApiResponse({
        status: 200,
        description: 'Sincronização concluída.',
        schema: {
            type: 'object',
            properties: {
                found: { type: 'integer', example: 5 },
                synced: { type: 'integer', example: 5 },
                failed: { type: 'integer', example: 0 },
            },
        },
    })
    @ApiResponse({
        status: 409,
        description: 'Já existe uma sincronização em curso.',
    })
    async sync() {
        return this.visitFeedbackSyncService.syncPending();
    }

    @Get(':id')
    @ApiOperation({
        operationId: 'findOneVisitFeedback',
        summary: 'Obter uma avaliação de visita pelo ID',
        description: 'Obtém uma avaliação de visita específica com todos os campos, o evento, o participante e o convite associados.',
    })
    @ApiResponse({
        status: 200,
        description: 'Avaliação de visita encontrada com sucesso.',
        schema: {
            type: 'object',
            properties: {
                id: { type: 'string', example: 'clxxx123' },
                inviteId: { type: 'string', example: 'invite123' },
                participantId: { type: 'string', nullable: true, example: 'participant123' },
                managedEventId: { type: 'string', nullable: true, example: 'event123' },
                submittedAt: { type: 'string', format: 'date-time', example: '2026-09-30T12:30:00.000Z' },

                nomeEmpresa: { type: 'string', example: 'Empresa X' },
                setor: { type: 'string', example: 'tecnologia' },
                nomeRepresentante: { type: 'string', example: 'João Silva' },
                cargo: { type: 'string', example: 'Diretor' },
                email: { type: 'string', format: 'email', example: 'joao@example.com' },
                telefone: { type: 'string', example: '+244900000000' },
                dataVisita: { type: 'string', format: 'date', example: '2026-09-30' },
                duracaoVisita: { type: 'string', example: 'meioDia' },
                numeroParticipantes: { type: 'integer', example: 5 },

                areasInteresse: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['web', 'dados']
                },

                objectivosParceria: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['recrutamento', 'estagios']
                },

                perfilProcurado: { type: 'string', nullable: true, example: 'Desenvolvedores Full Stack' },
                nivelUrgencia: { type: 'string', example: 'esteAno' },

                notaInstalacoes: { type: 'integer', example: 5 },
                notaEquipamentos: { type: 'integer', example: 4 },
                notaAmbiente: { type: 'integer', example: 5 },
                notaMetodologia: { type: 'integer', example: 5 },
                notaOrganizacao: { type: 'integer', example: 4 },
                conheciaMetodologia: { type: 'string', example: 'sim' },
                comentarioInfra: { type: 'string', nullable: true, example: '...' },

                notaReceptividade: { type: 'integer', example: 5 },
                notaApresentacao: { type: 'integer', example: 5 },
                notaConhecimento: { type: 'integer', example: 5 },
                notaProfissionalismo: { type: 'integer', example: 5 },
                notaAutonomia: { type: 'integer', example: 5 },
                destaquePositivo: { type: 'string', nullable: true, example: '...' },

                interessadoParceria: { type: 'string', example: 'sim' },
                tiposColaboracao: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['contratacao']
                },
                prazoInicio: { type: 'string', nullable: true, example: 'curto' },
                numeroVagas: { type: 'integer', nullable: true, example: 2 },
                aceitaSeguimento: { type: 'boolean', example: true },
                observacoesParceria: { type: 'string', nullable: true, example: '...' },

                notaGeral: { type: 'integer', example: 5 },
                recomendacaoNps: { type: 'integer', example: 10 },
                pontosFortes: { type: 'string', nullable: true, example: '...' },
                sugestoesMelhoria: { type: 'string', nullable: true, example: '...' },
                autorizaDivulgacao: { type: 'boolean', example: true },

                createdAt: { type: 'string', example: '2026-09-30T12:30:00.000Z' },

                managedEvent: {
                    type: 'object',
                    nullable: true,
                    properties: {
                        id: { type: 'string' },
                        name: { type: 'string', example: 'Visita Unitel' },
                        type: { type: 'string', example: 'VISITA' },
                        date: { type: 'string', format: 'date-time' },
                        location: { type: 'string', example: '42 Luanda' },
                        organizer: { type: 'string', example: 'UNITEL' },
                    },
                },
                managedEventParticipant: {
                    type: 'object',
                    nullable: true,
                    properties: {
                        id: { type: 'string' },
                        name: { type: 'string', example: 'João Silva' },
                        email: { type: 'string', nullable: true },
                        phone: { type: 'string', nullable: true },
                        institution: { type: 'string', nullable: true, example: 'Empresa X' },
                        role: { type: 'string', nullable: true, example: 'Diretor' },
                        category: { type: 'string', example: 'EMPRESA' },
                    },
                },
                invite: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        externalInviteId: { type: 'string' },
                        sentAt: { type: 'string', format: 'date-time' },
                        expiresAt: { type: 'string', format: 'date-time' },
                        usedAt: { type: 'string', format: 'date-time', nullable: true },
                    },
                },
            }
        }
    })
    @ApiResponse({
        status: 404,
        description: 'Avaliação de visita não encontrada.',
    })
    async findOne(
        @Param('id') id: string,
    ) {
        return this.visitFeedbackService.findOne(id);
    }

    @RequirePermission(StaffArea.VISIT_FEEDBACK, AccessLevel.MANAGE)
    @Delete(':id')
    @HttpCode(204)
    @ApiOperation({
        operationId: 'removeVisitFeedback',
        summary: 'Remover uma avaliação de visita pelo ID',
        description: 'Remove uma avaliação de visita específica. A operação é irreversível: a avaliação já foi marcada como sincronizada no 42Ping e não volta a ser importada. Apenas ADMIN.',
    })
    @ApiResponse({
        status: 204,
        description: 'Avaliação de visita removida com sucesso.',
    })
    @ApiResponse({
        status: 404,
        description: 'Avaliação de visita não encontrada.',
    })
    async remove(
        @Param('id') id: string,
    ): Promise<void> {
        await this.visitFeedbackService.remove(id);
    }
}
