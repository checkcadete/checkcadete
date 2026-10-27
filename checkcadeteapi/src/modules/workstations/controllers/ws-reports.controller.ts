import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import {
    ApiCookieAuth,
    ApiOperation,
    ApiProduces,
    ApiResponse,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { RequirePermission } from '../../access/decorators/require-permission.decorator';
import { StaffArea } from '../../../../generated/prisma/enums';

import { WsReportsService } from '../services/ws-reports.service';
import { WsReportQueryDto, WsTopWorkstationsQueryDto } from '../dto/report.dto';

// Relatórios do SGA (checkcadeteadmin). Período por defeito: últimos 30 dias.
@ApiTags('Postos e Helpdesk (relatórios)')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({ description: 'Utilizador não autenticado.' })
@ApiResponse({ status: 403, description: 'Sem permissão na área Postos.' })
@Controller('workstations/admin/reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission(StaffArea.WORKSTATIONS)
export class WsReportsController {
    constructor(
        private readonly reports: WsReportsService,
    ) { }

    @Get('summary')
    @ApiOperation({
        operationId: 'wsReportSummary',
        summary: 'Indicadores principais',
        description: 'Tickets criados/resolvidos/rejeitados, reincidências, tempo até à primeira resposta (MTTA) e até à resolução (MTTR), % dentro do SLA.',
    })
    async summary(@Query() query: WsReportQueryDto) {
        return this.reports.summary(query);
    }

    @Get('timeline')
    @ApiOperation({ operationId: 'wsReportTimeline', summary: 'Tickets criados e resolvidos por dia' })
    async timeline(@Query() query: WsReportQueryDto) {
        return this.reports.timeline(query);
    }

    @Get('categories')
    @ApiOperation({
        operationId: 'wsReportCategories',
        summary: 'Tipos de avaria',
        description: 'Por categoria e subcategoria (sintoma), por causa real e a matriz sintoma × causa.',
    })
    async categories(@Query() query: WsReportQueryDto) {
        return this.reports.categories(query);
    }

    @Get('top-workstations')
    @ApiOperation({
        operationId: 'wsReportTopWorkstations',
        summary: 'Postos com mais problemas',
        description: 'Ordenados por nº de tickets; inclui reincidências e horas com problema bloqueante (aprox.).',
    })
    async topWorkstations(@Query() query: WsTopWorkstationsQueryDto) {
        return this.reports.topWorkstations(query);
    }

    @Get('clusters')
    @ApiOperation({
        operationId: 'wsReportClusters',
        summary: 'Comparação entre clusters',
        description: 'Tickets por posto, MTTR, disponibilidade e ocupação médias (clusterId é ignorado).',
    })
    async clusters(@Query() query: WsReportQueryDto) {
        return this.reports.clusters(query);
    }

    @Get('staff')
    @ApiOperation({
        operationId: 'wsReportStaff',
        summary: 'Trabalho do staff',
        description: 'Tickets resolvidos e MTTR por membro do staff no período, e tickets activos atribuídos agora.',
    })
    async staff(@Query() query: WsReportQueryDto) {
        return this.reports.staff(query);
    }

    @Get('backlog')
    @ApiOperation({
        operationId: 'wsReportBacklog',
        summary: 'Tickets em aberto agora',
        description: 'Por antiguidade, sem resposta dentro do SLA, atrasados, à espera de peças e sem responsável (from/to são ignorados).',
    })
    async backlog(@Query() query: WsReportQueryDto) {
        return this.reports.backlog(query);
    }

    @Get('availability')
    @ApiOperation({
        operationId: 'wsReportAvailability',
        summary: 'Disponibilidade e ocupação por dia',
        description: '% de postos a funcionar, média de postos em baixo, ocupação média e pico (fotografias horárias).',
    })
    async availability(@Query() query: WsReportQueryDto) {
        return this.reports.availability(query);
    }

    @Get('occupancy-heatmap')
    @ApiOperation({
        operationId: 'wsReportOccupancyHeatmap',
        summary: 'Ocupação por dia da semana e hora',
        description: 'Grelha 7 × 24 (weekday 1 = segunda), em hora de Luanda.',
    })
    async occupancyHeatmap(@Query() query: WsReportQueryDto) {
        return this.reports.occupancyHeatmap(query);
    }

    @Get('tickets.csv')
    @Header('Content-Type', 'text/csv; charset=utf-8')
    @Header('Content-Disposition', 'attachment; filename="sga-tickets.csv"')
    @ApiProduces('text/csv')
    @ApiOperation({
        operationId: 'wsReportTicketsCsv',
        summary: 'Exportar tickets (CSV)',
        description: 'Todos os tickets do período (máx. 10 000), separados por ";" para abrir no Excel.',
    })
    async ticketsCsv(@Query() query: WsReportQueryDto) {
        return this.reports.ticketsCsv(query);
    }
}
