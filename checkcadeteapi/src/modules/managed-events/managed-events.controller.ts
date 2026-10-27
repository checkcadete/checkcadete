import {
    Body,
    Controller,
    Post,
    Get,
    Query,
    Param,
    Patch,
    Res,
    UseGuards,
    Delete,
} from '@nestjs/common';
import {
    ApiBody,
    ApiCreatedResponse,
    ApiOperation,
    ApiResponse,
    ApiTags,
    ApiCookieAuth,
    ApiUnauthorizedResponse,
    ApiQuery,
    ApiParam
} from '@nestjs/swagger';

import { ManagedEventsService } from './managed-events.service';
import { ManagedEventQueryDto } from './dto/managed-event-query.dto';
import { CreateManagedEventDto } from './dto/create-managed-event.dto';
import { ManagedEventResponseDto, ManagedEventDetailResponseDto } from './dto/managed-event-response.dto';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';

import type { Response } from 'express';
import { ManagedEventListResponseDto } from './dto/managed-event-list-response.dto';
import { UpdateManagedEventDto } from './dto/update-managed-event.dto';

@ApiTags('Eventos Geridos')
@Controller('managed-events')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
@ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
}) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
export class ManagedEventsController {
    constructor(
        private readonly managedEventsService: ManagedEventsService,
    ) { }

    @Post()
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'createManagedEvent',
        summary: 'Criar evento gerido',
        description:
            'Cria um evento realizado no campus pela escola ou por uma entidade externa.',
    })
    @ApiBody({
        type: CreateManagedEventDto,
    })
    @ApiCreatedResponse({
        description: 'Evento criado com sucesso.',
        type: ManagedEventResponseDto,
    })
    @ApiResponse({
        status: 409,
        description:
            'Já existe um evento associado ao evento indicado da Intra.',
    })
    async create(
        @Body() dto: CreateManagedEventDto,
    ) {
        return this.managedEventsService.create(dto);
    }

    @Get()
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'listManagedEvents',
        summary: 'Listar eventos geridos',
        description:
            'Lista eventos geridos com paginação, pesquisa e filtros.',
    })
    @ApiQuery({
        name: 'page',
        required: false,
        type: Number,
        description: 'Número da página a ser retornada.',
        example: 1,
    })
    @ApiQuery({
        name: 'perPage',
        required: false,
        type: Number,
        description: 'Número de estudantes por página.',
        example: 20,
    })
    @ApiResponse({
        status: 200,
        description: 'Lista de eventos retornada com sucesso.',
        type: ManagedEventListResponseDto,
    })
    async findAll(
        @Query() query: ManagedEventQueryDto,
        @Res({ passthrough: true }) response: Response, // passthrough para permitir que o NestJS continue a processar a resposta
    ) {
        const result = await this.managedEventsService.findAll(query);

        response.header('x-page', String(result.pagination.page));
        response.header('x-per-page', String(result.pagination.perPage));
        response.header('x-total', String(result.pagination.total));
        response.header(
            'x-total-pages',
            String(result.pagination.totalPages),
        );
        return result;
    }

    @Get(':id')
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'getManagedEventById',
        summary: 'Obter evento gerido',
        description:
            'Obtém os detalhes de um evento gerido pelo seu ID.',
    })
    @ApiParam({
        name: 'id',
        required: true,
        description: 'ID do evento gerido.',
        example: '1',
    })
    @ApiResponse({
        status: 200,
        description: 'Evento encontrado com sucesso.',
        type: ManagedEventDetailResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado.',
    })
    async findOne(@Param('id') id: string) {
        return this.managedEventsService.findOne(id);
    }

    @Patch(':id')
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'updateManagedEvent',
        summary: 'Actualizar evento gerido',
        description:
            'Actualiza os dados e o estado de um evento gerido.',
    })
    @ApiResponse({
        status: 200,
        description: 'Evento actualizado com sucesso.',
        type: ManagedEventResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Já existe outro evento associado ao evento indicado da Intra.',
    })
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateManagedEventDto,
    ) {
        return this.managedEventsService.update(id, dto);
    }

    @Delete(':id')
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'deleteManagedEvent',
        summary: 'Eliminar evento gerido',
        description:
            'Elimina um evento gerido que ainda não possui participantes.',
    })
    @ApiResponse({
        status: 200,
        description: 'Evento eliminado com sucesso.',
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Não é possível eliminar um evento que possui participantes.',
    })
    async remove(@Param('id') id: string) {
        return this.managedEventsService.remove(id);
    }
}