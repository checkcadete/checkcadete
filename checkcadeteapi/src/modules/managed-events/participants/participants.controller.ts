import {
    Body,
    Controller,
    Param,
    Post,
    Query,
    Res,
    Get,
    Patch,
    Delete,
    UseGuards,
    UseInterceptors,
    UploadedFile,
} from '@nestjs/common';
import {
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiTags,
    ApiCookieAuth,
    ApiUnauthorizedResponse,
    ApiConsumes,
    ApiBody,
} from '@nestjs/swagger';


import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';

import { AccessLevel, StaffArea } from '../../../../generated/prisma/enums';

import { JwtAuthGuard } from '../../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { RequirePermission } from '../../access/decorators/require-permission.decorator';

import { ManagedEventParticipantsService } from './participants.service';
import { QrCredentialService } from '../qr/qr-credential.service';

import { CreateManagedEventParticipantDto, CreateManagedEventParticipantResponseDto } from './dto/create-managed-event-participant.dto';
import { ManagedEventParticipantQueryDto } from './dto/managed-event-participant-query.dto';
import { ManagedEventParticipantListResponseDto } from './dto/managed-event-participant-list-response.dto';
import { UpdateManagedEventParticipantDto } from './dto/update-managed-event-participant.dto';

@ApiTags('Participantes de Eventos')
@Controller('managed-events/:eventId/participants')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
@ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
}) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
export class ManagedEventParticipantsController {
    constructor(
        private readonly participantsService: ManagedEventParticipantsService,
        private readonly qrCredentialService: QrCredentialService,
    ) { }


    @Get('/template')
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'downloadManagedEventParticipantCsvTemplate',
        summary: 'Baixar template CSV para importação de participantes externos',
        description:
            'Baixa um arquivo CSV de template que pode ser usado para importar participantes externos para um evento gerido.',
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
        required: false,
    })
    @ApiResponse({
        status: 200,
        description: 'Template CSV gerado com sucesso.',
        content: {
            'text/csv': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    async downloadCsvTemplate(
        @Param('eventId') eventId: string,
        @Res() response: Response,
    ): Promise<void> {
        const csv =
            await this.participantsService.generateCsvTemplate();

        response.set({
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition':
                'attachment; filename="participantes-template.csv"',
            'Content-Length': csv.length.toString(),
            'Cache-Control': 'no-store',
        });

        response.end(csv);
    }

    @Post('/import')
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @UseInterceptors(
        FileInterceptor('file', {
            limits: {
                fileSize: 5 * 1024 * 1024,
            },
        }),
    )
    @ApiConsumes('multipart/form-data')
    @ApiOperation({
        operationId: 'importManagedEventParticipantCsv',
        summary: 'Importar participantes externos através de CSV',
        description:
            'Importa participantes externos para um evento gerido através de um arquivo CSV.',
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
    })
    // Diz ao Swagger para renderizar o campo de upload de ficheiro
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                file: { // O nome deve ser igual ao definido no FileInterceptor('file')
                    type: 'string',
                    format: 'binary',
                    description: 'Ficheiro CSV com a lista de participantes',
                },
            },
        },
    })
    @ApiResponse({
        status: 200,
        description: 'Participantes importados com sucesso.',
        content: {
            'application/json': {
                schema: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            example: '75 participante(s) importado(s) com sucesso.',

                        },
                        imported: {
                            type: 'number',
                            example: 75,
                        },
                        data: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    id: {
                                        type: 'string',
                                        example: 'cm123456789',
                                    },
                                    name: {
                                        type: 'string',
                                        example: 'John Doe',
                                    },
                                    category: {
                                        type: 'string',
                                        example: 'Aluno',
                                    },
                                    createdAt: {
                                        type: 'string',
                                        example: '2023-01-01T00:00:00.000Z',
                                    },
                                    email: {
                                        type: 'string',
                                        example: 'john.doe@example.com',
                                    },
                                    institution: {
                                        type: 'string',
                                        example: 'Universidade Agustinho Neto',
                                    },

                                    phone: {
                                        type: 'string',
                                        example: '11999999999',
                                    },
                                    role: {
                                        type: 'string',
                                        example: 'Aluno',
                                    },
                                    type: {
                                        type: 'string',
                                        example: 'Aluno',
                                    },
                                },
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
    @ApiResponse({
        status: 400,
        description: 'O ficheiro CSV é obrigatório.',
    })
    @ApiResponse({
        status: 400,
        description: 'O ficheiro deve estar no formato CSV (.csv).',
    })
    @ApiResponse({
        status: 400,
        description: 'O ficheiro CSV não pode estar vazio.',
    })
    @ApiResponse({
        status: 400,
        description: 'Não foi possível interpretar o ficheiro CSV. Verifique a estrutura e o separador das colunas.',
    })
    @ApiResponse({
        status: 400,
        description: 'O ficheiro CSV não contém participantes.',
    })
    async importCsv(
        @Param('eventId') eventId: string,
        @UploadedFile() file: Express.Multer.File,
    ) {
        return this.participantsService.importCsv(
            eventId,
            file,
        );
    }

    @Post()
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'addParticipantToManagedEvent',
        summary: 'Adicionar participante ao evento',
        description:
            `Adiciona um estudante ou participante externo a um evento gerido.

### Adicionar estudante:
\`\`\`json
{
  "type": "STUDENT",
  "userId": "cmxxxxxxxx",
  "name": "António Teca",
  "email": "ateca@example.com",
  "phone": "+244923000000",
  "institution": "42 Luanda",
  "role": "Mentor",
  "category": "PARTICIPANT"
}
\`\`\`

### Adicionar participante externo:
\`\`\`json
{
  "type": "EXTERNAL",
  "name": "João Manuel",
  "email": "joao@example.com",
  "phone": "+244923000000",
  "institution": "UNITEL",
  "role": "Mentor",
  "category": "MENTOR"
}
\`\`\``,
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
    })
    @ApiResponse({
        status: 201,
        description: 'Participante adicionado com sucesso.',
        type: CreateManagedEventParticipantResponseDto,
    })
    @ApiResponse({
        status: 400,
        description: 'Dados inválidos ou participante bloqueado.',
    })
    @ApiResponse({
        status: 404,
        description: 'Evento ou estudante não encontrado.',
    })
    @ApiResponse({
        status: 409,
        description: 'Participante já inscrito.',
    })
    async create(
        @Param('eventId') eventId: string,
        @Body() dto: CreateManagedEventParticipantDto,
    ) {
        return this.participantsService.create(
            eventId,
            dto,
        );
    }

    @Get()
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'listManagedEventParticipants',
        summary: 'Listar participantes do evento',
        description:
            'Lista os participantes de um evento com paginação, pesquisa e filtros.',
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
    })
    @ApiResponse({
        status: 200,
        description: 'Participantes retornados com sucesso.',
        type: ManagedEventParticipantListResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado.',
    })
    async findAll(
        @Param('eventId') eventId: string,
        @Query() query: ManagedEventParticipantQueryDto,
        @Res({ passthrough: true }) response: Response,
    ) {
        const result =
            await this.participantsService.findAll(
                eventId,
                query,
            );

        response.header(
            'x-page',
            String(result.pagination.page),
        );

        response.header(
            'x-per-page',
            String(result.pagination.perPage),
        );

        response.header(
            'x-total',
            String(result.pagination.total),
        );

        response.header(
            'x-total-pages',
            String(result.pagination.totalPages),
        );

        return result;
    }

    @Get(':participantId')
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'getManagedEventParticipantById',
        summary: 'Obter participante',
        description:
            'Obtém os detalhes de um participante específico de um evento.',
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
    })
    @ApiParam({
        name: 'participantId',
        example: 'cm987654321',
        description: 'ID do participante.',
    })
    @ApiResponse({
        type: CreateManagedEventParticipantResponseDto,
        status: 200,
        description: 'Participante encontrado com sucesso.',
    })
    @ApiResponse({
        status: 404,
        description: 'Participante não encontrado neste evento.',
    })
    async findOne(
        @Param('eventId') eventId: string,
        @Param('participantId') participantId: string,
    ) {
        return this.participantsService.findOne(
            eventId,
            participantId,
        );
    }

    @Patch(':participantId')
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'updateManagedEventParticipant',
        summary: 'Actualizar participante',
        description:
            'Actualiza os dados de um participante de um evento.',
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
    })
    @ApiParam({
        name: 'participantId',
        example: 'cm987654321',
        description: 'ID do participante.',
    })
    @ApiResponse({
        status: 200,
        description: 'Participante actualizado com sucesso.',
        type: CreateManagedEventParticipantResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Participante não encontrado neste evento.',
    })
    async update(
        @Param('eventId') eventId: string,
        @Param('participantId') participantId: string,
        @Body() dto: UpdateManagedEventParticipantDto,
    ) {
        return this.participantsService.update(
            eventId,
            participantId,
            dto,
        );
    }

    @Delete(':participantId')
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'removeManagedEventParticipant',
        summary: 'Remover participante',
        description:
            'Remove um participante de um evento gerido, desde que não possua avaliações associadas.',
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
    })
    @ApiParam({
        name: 'participantId',
        example: 'cm987654321',
        description: 'ID do participante.',
    })
    @ApiResponse({
        status: 200,
        description: 'Participante eliminado com sucesso.',
    })
    @ApiResponse({
        status: 404,
        description: 'Participante não encontrado neste evento.',
    })
    @ApiResponse({
        status: 409,
        description: 'Não é possível eliminar um participante que possui uma avaliação.',
    })
    async remove(
        @Param('eventId') eventId: string,
        @Param('participantId') participantId: string,
    ) {
        return this.participantsService.remove(
            eventId,
            participantId,
        );
    }

    @Get(':participantId/qr')
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'generateManagedEventParticipantQr',
        summary: 'Gerar QR Code do participante',
        description:
            'Gera um QR Code para o participante de um evento gerido, que pode ser utilizado para autenticação ou verificação.',
    })
    @ApiParam({
        name: 'eventId',
        example: 'cm123456789',
        description: 'ID do evento gerido.',
    })
    @ApiParam({
        name: 'participantId',
        example: 'cm987654321',
        description: 'ID do participante.',
    })
    @ApiResponse({
        status: 200,
        description: 'QR Code gerado com sucesso.',
        content: {
            'image/png': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({
        status: 404,
        description: 'Participante não encontrado neste evento.',
    })
    async generateQr(
        @Param('eventId') eventId: string,
        @Param('participantId') participantId: string,
        @Res() response: Response,
    ) {
        const qr =
            await this.qrCredentialService.generateParticipantQr(
                eventId,
                participantId,
            );

        response.set({
            'Content-Type': 'image/png',
            'Content-Disposition': `inline; filename="participant-${participantId}-qr.png"`,
            'Cache-Control': 'no-store',
        });

        response.send(qr);
    }
}