import {
    Body,
    Controller,
    Param,
    Post,
    Req,
    Query,
    Res,
    Get,
    UseGuards,
} from '@nestjs/common';
import {
    ApiTags,
    ApiCookieAuth,
    ApiUnauthorizedResponse,
    ApiOperation,
    ApiParam,
    ApiBody,
    ApiOkResponse,
    ApiResponse
} from '@nestjs/swagger';

import type { Request, Response } from 'express';

import { RequirePermission } from '../../access/decorators/require-permission.decorator';
import { AccessLevel, StaffArea } from '../../../../generated/prisma/enums';

import { JwtAuthGuard } from '../../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';

import { AttendanceService } from './attendance.service';
import { ManagedEventAttendanceDto } from './dto/managed-event-attendance.dto';
import { ManagedEventAttendanceResponseDto } from './dto/managed-event-attendance-response.dto';
import { ManagedEventAttendanceQueryDto } from './dto/managed-event-attendance-query.dto';
import { ManagedEventAttendanceListResponseDto } from './dto/managed-event-attendance-list-response-dto';
import { ManagedEventAttendanceSummaryResponseDto } from './dto/managed-event-attendance-summary-response.dto';

@ApiTags('Eventos Geridos - Presenças')
@Controller('managed-events/:eventId/attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
@ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
}) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
export class AttendanceController {
    constructor(
        private readonly attendanceService: AttendanceService,
    ) { }

    @Post('checkin')
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'checkInParticipant',
        summary: 'Registar presença de um participante através do QR Code.',
        description: 'Este endpoint permite que um participante seja registrado como presente em um evento gerido, utilizando o token lido através do QR Code do participante.',
    })
    @ApiParam({
        name: 'eventId',
        description: 'ID do evento gerido.',
        required: true,
    })
    @ApiBody({
        type: ManagedEventAttendanceDto,
        description: 'Token lido através do QR Code do participante.',
    })
    @ApiOkResponse({
        description: 'Check-in realizado com sucesso.',
        type: ManagedEventAttendanceResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'QR Code inválido ou participante não pertence a este evento.',
    })
    @ApiResponse({
        status: 409,
        description: 'Conflito ao tentar realizar o check-in (ex.: participante já realizou o check-in, evento cancelado ou concluído).',
    })
    async checkIn(
        @Param('eventId') eventId: string,
        @Body() dto: ManagedEventAttendanceDto,
        @Req() request: Request,
    ) {
        const user = request.user as { id: string };

        return this.attendanceService.checkIn(
            eventId,
            dto.token,
            user.id,
        );
    }

    @Post('checkout')
    @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'checkOutParticipant',
        summary: 'Registrar saída de um participante através do QR Code.',
        description: 'Este endpoint permite que um participante seja registrado como ausente em um evento gerido, utilizando o token lido através do QR Code do participante.',
    })
    @ApiParam({
        name: 'eventId',
        description: 'ID do evento gerido.',
        required: true,
    })
    @ApiBody({
        type: ManagedEventAttendanceDto,
        description: 'Token lido através do QR Code do participante.',
    })
    @ApiOkResponse({
        description: 'Check-out realizado com sucesso.',
        type: ManagedEventAttendanceResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'QR Code inválido ou participante não pertence a este evento.',
    })
    @ApiResponse({
        status: 409,
        description: 'Conflito ao tentar realizar o check-out (ex.: participante já realizou o check-out, evento cancelado ou concluído).',
    })
    async checkOut(
        @Param('eventId') eventId: string,
        @Body() dto: ManagedEventAttendanceDto,
        @Req() request: Request,
    ) {
        const user = request.user as { id: string };

        return this.attendanceService.checkOut(
            eventId,
            dto.token,
            user.id,
        );
    }

    @Get()
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'getEventAttendance',
        summary: 'Obter lista de presenças de um evento gerido.',
        description: 'Este endpoint permite obter a lista de presenças de um evento gerido, com suporte para paginação e filtros.',
    })
    @ApiParam({
        name: 'eventId',
        description: 'ID do evento gerido.',
        required: true,
    })
    @ApiResponse({
        status: 200,
        description: 'Lista de presenças obtida com sucesso.',
        type: ManagedEventAttendanceListResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado.',
    })
    async findAll(
        @Param('eventId') eventId: string,
        @Query() query: ManagedEventAttendanceQueryDto,
        @Res({ passthrough: true }) response: Response,
    ) {
        const result = await this.attendanceService.findAll(
            eventId,
            query,
        );

        response.setHeader(
            'x-page',
            result.pagination.page.toString(),
        );

        response.setHeader(
            'x-per-page',
            result.pagination.perPage.toString(),
        );

        response.setHeader(
            'x-total',
            result.pagination.total.toString(),
        );

        response.setHeader(
            'x-total-pages',
            result.pagination.totalPages.toString(),
        );

        return result;
    }

    @Get('summary')
    @RequirePermission(StaffArea.MANAGED_EVENTS)
    @ApiOperation({
        operationId: 'getEventAttendanceSummary',
        summary: 'Obter resumo de presenças de um evento gerido.',
        description: `
        Este endpoint permite obter um resumo das presenças de um evento gerido, incluindo contagem de participantes presentes, ausentes e não registrados.
        
        ┌──────────────────────────────────────┐
        │ Hackathon de IA                      │
        ├──────────────┬──────────────┬────────┤
        │ Participantes│ Presentes    │ Ausentes│
        │     150      │     112      │    38   │
        ├──────────────┴──────────────┴────────┤
        │ Check-out: 64                        │
        │ Ainda presentes: 48                  │
        │ Taxa de presença: 74,67%             │
        └──────────────────────────────────────┘
        
        `,
    })
    @ApiParam({
        name: 'eventId',
        description: 'ID do evento gerido.',
        required: true,
    })
    @ApiResponse({
        status: 200,
        description: 'Resumo de presenças obtido com sucesso.',
        type: ManagedEventAttendanceSummaryResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Evento não encontrado.',
    })
    async getSummary(
        @Param('eventId') eventId: string,
    ) {
        return this.attendanceService.getSummary(eventId);
    }
}