import {
    Body,
    Controller,
    Get,
    HttpCode,
    Param,
    Patch,
    Post,
    Put,
    Query,
    ServiceUnavailableException,
    UseGuards,
} from '@nestjs/common';
import {
    ApiCookieAuth,
    ApiOperation,
    ApiResponse,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { RequirePermission } from '../../access/decorators/require-permission.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AccessLevel, StaffArea } from '../../../../generated/prisma/enums';

import { WsWorkstationsService } from '../services/ws-workstations.service';
import { WsTicketsService } from '../services/ws-tickets.service';
import { WsLocationsService } from '../services/ws-locations.service';
import { WsIntraUnavailableError } from '../intra/ws-intra.client';

import {
    BulkCreateWorkstationsDto,
    CreateClusterDto,
    CreateWorkstationDto,
    PaginationDto,
    SetMaintenanceDto,
    UpdateClusterDto,
    UpdateWorkstationDto,
    WorkstationQueryDto,
} from '../dto/workstation.dto';
import {
    AssignTicketDto,
    StaffTicketQueryDto,
    TicketCommentDto,
    UpdateTicketStatusDto,
} from '../dto/ticket.dto';

type Staff = { id: string };

// Endpoints usados pelo painel de administração (checkcadeteadmin)
@ApiTags('Postos e Helpdesk (staff)')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({ description: 'Utilizador não autenticado.' })
@ApiResponse({ status: 403, description: 'Sem permissão na área Postos (VIEW para consultar, MANAGE para alterar).' })
@Controller('workstations/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission(StaffArea.WORKSTATIONS)
export class WsAdminController {
    constructor(
        private readonly workstations: WsWorkstationsService,
        private readonly tickets: WsTicketsService,
        private readonly locations: WsLocationsService,
    ) { }

    @Get('overview')
    @ApiOperation({
        operationId: 'wsAdminOverview',
        summary: 'Resumo para o painel',
        description: 'Postos por estado, % de disponibilidade e tickets activos por estado.',
    })
    async overview() {
        return this.workstations.overview();
    }

    /*
     * ============================================================
     * CLUSTERS
     * ============================================================
     */

    @Get('clusters')
    @ApiOperation({ operationId: 'wsAdminListClusters', summary: 'Clusters (inclui desactivados)' })
    async clusters() {
        return this.workstations.listClusters(true);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('clusters')
    @ApiOperation({ operationId: 'wsAdminCreateCluster', summary: 'Criar cluster' })
    async createCluster(@Body() dto: CreateClusterDto) {
        return this.workstations.createCluster(dto);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Patch('clusters/:clusterId')
    @ApiOperation({ operationId: 'wsAdminUpdateCluster', summary: 'Editar cluster (nome, zona, ordem, layout, activo)' })
    async updateCluster(
        @Param('clusterId') clusterId: string,
        @Body() dto: UpdateClusterDto,
    ) {
        return this.workstations.updateCluster(clusterId, dto);
    }

    /*
     * ============================================================
     * POSTOS
     * ============================================================
     */

    @Get('workstations')
    @ApiOperation({ operationId: 'wsAdminListWorkstations', summary: 'Postos (com QR Code e tickets activos)' })
    async listWorkstations(@Query() query: WorkstationQueryDto) {
        return this.workstations.listWorkstations(query);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('workstations')
    @ApiOperation({ operationId: 'wsAdminCreateWorkstation', summary: 'Registar um posto' })
    async createWorkstation(@Body() dto: CreateWorkstationDto) {
        return this.workstations.createWorkstation(dto);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('workstations/bulk')
    @ApiOperation({
        operationId: 'wsAdminBulkCreateWorkstations',
        summary: 'Registar os postos de um cluster de uma vez',
        description: 'Os hosts que já existem são ignorados e devolvidos em skippedHosts.',
    })
    async bulkCreateWorkstations(@Body() dto: BulkCreateWorkstationsDto) {
        return this.workstations.bulkCreateWorkstations(dto);
    }

    @Get('workstations/:workstationId')
    @ApiOperation({ operationId: 'wsAdminGetWorkstation', summary: 'Posto (dados completos)' })
    async getWorkstation(@Param('workstationId') workstationId: string) {
        return this.workstations.getWorkstation(workstationId);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Patch('workstations/:workstationId')
    @ApiOperation({
        operationId: 'wsAdminUpdateWorkstation',
        summary: 'Editar posto',
        description: 'Posição no mapa, cluster, host, inventário, notas. active=false desactiva o posto (RETIRED).',
    })
    async updateWorkstation(
        @Param('workstationId') workstationId: string,
        @Body() dto: UpdateWorkstationDto,
    ) {
        return this.workstations.updateWorkstation(workstationId, dto);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Put('workstations/:workstationId/maintenance')
    @ApiOperation({
        operationId: 'wsAdminSetMaintenance',
        summary: 'Pôr ou retirar de manutenção',
        description: 'Em manutenção o posto aparece como MAINTENANCE no mapa e não aceita reportes.',
    })
    async setMaintenance(
        @Param('workstationId') workstationId: string,
        @Body() dto: SetMaintenanceDto,
    ) {
        return this.workstations.setMaintenance(workstationId, dto);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('workstations/:workstationId/qr')
    @HttpCode(200)
    @ApiOperation({ operationId: 'wsAdminRegenerateQr', summary: 'Gerar um novo QR Code (invalida o anterior)' })
    async regenerateQr(@Param('workstationId') workstationId: string) {
        return this.workstations.regenerateQr(workstationId);
    }

    @Get('workstations/:workstationId/history')
    @ApiOperation({
        operationId: 'wsAdminWorkstationHistory',
        summary: 'Ficha do posto',
        description: 'Todos os tickets do posto e resumo por categoria e causa real.',
    })
    async history(
        @Param('workstationId') workstationId: string,
        @Query() query: PaginationDto,
    ) {
        return this.tickets.workstationHistory(workstationId, query);
    }

    @Get('workstations/:workstationId/sessions')
    @ApiOperation({
        operationId: 'wsAdminWorkstationSessions',
        summary: 'Sessões recentes do posto',
        description: 'Quem usou o posto e durante quanto tempo (vindo da Intra). Útil para confirmar um reporte.',
    })
    async sessions(
        @Param('workstationId') workstationId: string,
        @Query() query: PaginationDto,
    ) {
        return this.locations.workstationSessions(workstationId, query);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('workstations/:workstationId/suspect/dismiss')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'wsAdminDismissSuspect',
        summary: 'Descartar o alerta de posto suspeito',
        description: 'O staff verificou e o posto está bem; os sinais até agora deixam de contar.',
    })
    async dismissSuspect(@Param('workstationId') workstationId: string) {
        return this.workstations.dismissSuspect(workstationId);
    }

    /*
     * ============================================================
     * SESSÕES DA INTRA
     * ============================================================
     */

    @Get('discovered-hosts')
    @ApiOperation({
        operationId: 'wsAdminDiscoveredHosts',
        summary: 'Hosts vistos na Intra ainda sem posto registado',
        description: 'Use esta lista para registar os postos de cada cluster (POST workstations/bulk).',
    })
    async discoveredHosts() {
        return this.locations.discoveredHosts();
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('clusters/:clusterId/import-discovered')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'wsAdminImportDiscovered',
        summary: 'Importar os postos descobertos de um cluster',
        description: 'Regista todos os hosts vistos na Intra com o prefixo do cluster (ex.: c2r5s7 → fila 5, lugar 7).',
    })
    async importDiscovered(@Param('clusterId') clusterId: string) {
        return this.locations.importDiscovered(clusterId);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('locations/sync')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'wsAdminSyncLocations',
        summary: 'Sincronizar já as sessões da Intra',
        description: 'Corre automaticamente a cada 2 minutos; isto força uma sincronização e reavalia os postos suspeitos.',
    })
    @ApiResponse({ status: 503, description: 'Intra indisponível.' })
    async syncLocations() {
        try {
            const result = await this.locations.sync();
            const flagged = await this.locations.evaluateSuspects();

            return { success: true, data: { ...result, newSuspects: flagged } };
        } catch (error) {
            if (error instanceof WsIntraUnavailableError) {
                throw new ServiceUnavailableException(error.message);
            }

            throw error;
        }
    }

    /*
     * ============================================================
     * TICKETS
     * ============================================================
     */

    @Get('tickets')
    @ApiOperation({
        operationId: 'wsAdminListTickets',
        summary: 'Fila de atendimento',
        description: 'Por defeito ordenada por prioridade: BLOCKING primeiro, depois mais confirmações, depois mais antigos.',
    })
    async listTickets(
        @CurrentUser() staff: Staff,
        @Query() query: StaffTicketQueryDto,
    ) {
        return this.tickets.listForStaff(staff, query);
    }

    @Get('tickets/:ticketId')
    @ApiOperation({
        operationId: 'wsAdminGetTicket',
        summary: 'Detalhe do ticket',
        description: 'Fotos, linha do tempo completa (com notas internas), ticket anterior se for reincidência e estados possíveis.',
    })
    async getTicket(@Param('ticketId') ticketId: string) {
        return this.tickets.getForStaff(ticketId);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Patch('tickets/:ticketId/status')
    @ApiOperation({
        operationId: 'wsAdminUpdateTicketStatus',
        summary: 'Mudar o estado do ticket',
        description: 'RESOLVED exige rootCause e resolutionNote; REJECTED exige rejectReason.',
    })
    async updateStatus(
        @CurrentUser() staff: Staff,
        @Param('ticketId') ticketId: string,
        @Body() dto: UpdateTicketStatusDto,
    ) {
        return this.tickets.updateStatus(staff, ticketId, dto);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('tickets/:ticketId/assign')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'wsAdminAssignTicket',
        summary: 'Atribuir responsável',
        description: 'Sem login = atribuir a mim. Um ticket OPEN passa a ACKNOWLEDGED.',
    })
    async assign(
        @CurrentUser() staff: Staff,
        @Param('ticketId') ticketId: string,
        @Body() dto: AssignTicketDto,
    ) {
        return this.tickets.assign(staff, ticketId, dto);
    }

    @RequirePermission(StaffArea.WORKSTATIONS, AccessLevel.MANAGE)
    @Post('tickets/:ticketId/comments')
    @ApiOperation({
        operationId: 'wsAdminCommentTicket',
        summary: 'Comentar',
        description: 'internal=true: nota só para o staff (ex.: passagem de turno).',
    })
    async comment(
        @CurrentUser() staff: Staff,
        @Param('ticketId') ticketId: string,
        @Body() dto: TicketCommentDto,
    ) {
        return this.tickets.comment(staff, ticketId, dto);
    }
}
