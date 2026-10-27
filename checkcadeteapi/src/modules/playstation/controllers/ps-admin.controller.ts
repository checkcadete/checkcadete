import {
    Body,
    Controller,
    Delete,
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
    ApiQuery,
    ApiResponse,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { RequirePermission } from '../../access/decorators/require-permission.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AccessLevel, Role, StaffArea } from '../../../../generated/prisma/enums';

import { PsSettingsService } from '../services/ps-settings.service';
import { PsEligibilityService } from '../services/ps-eligibility.service';
import { PsReservationsService } from '../services/ps-reservations.service';
import { PsCatalogService } from '../services/ps-catalog.service';
import { PsDisciplineService } from '../services/ps-discipline.service';
import { PsAuditService } from '../services/ps-audit.service';
import { PsUsersService } from '../services/ps-users.service';
import { PsIntraClient, PsIntraUnavailableError } from '../intra/ps-intra.client';

import { UpdatePsSettingsDto } from '../dto/settings.dto';
import {
    CancelReservationDto,
    CheckOutDto,
    ExtendDto,
    ReturnDto,
    StaffReservationsQueryDto,
} from '../dto/reservation.dto';
import {
    CreateBlackoutDto,
    CreateConsoleDto,
    CreateGameDto,
    UpdateConsoleDto,
    UpdateGameDto,
} from '../dto/catalog.dto';
import {
    AuditQueryDto,
    CreateIncidentDto,
    CreateSanctionDto,
    IncidentQueryDto,
    ReportQueryDto,
    RevokeSanctionDto,
    SanctionQueryDto,
    SetOverrideDto,
    UpdateIncidentDto,
    UpdateReportDto,
} from '../dto/discipline.dto';

type Staff = { id: string };

// Endpoints usados pelo painel de administração (checkcadeteadmin)
@ApiTags('PlayStation (staff)')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({ description: 'Utilizador não autenticado.' })
@ApiResponse({ status: 403, description: 'Sem permissão na área PlayStation (VIEW para consultar, MANAGE para alterar).' })
@Controller('playstation/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission(StaffArea.PLAYSTATION)
export class PsAdminController {
    constructor(
        private readonly settings: PsSettingsService,
        private readonly eligibility: PsEligibilityService,
        private readonly reservations: PsReservationsService,
        private readonly catalog: PsCatalogService,
        private readonly discipline: PsDisciplineService,
        private readonly audit: PsAuditService,
        private readonly users: PsUsersService,
        private readonly intra: PsIntraClient,
    ) { }

    /*
     * ============================================================
     * RECEPÇÃO
     * ============================================================
     */

    @Get('dashboard')
    @ApiOperation({
        operationId: 'psAdminDashboard',
        summary: 'Visão do dia',
        description: 'Estado de cada consola, devoluções em atraso, reservas de hoje, faltas por marcar, denúncias e incidentes abertos.',
    })
    async dashboard() {
        return this.reservations.dashboard();
    }

    @Get('reservations')
    @ApiOperation({ operationId: 'psAdminListReservations', summary: 'Listar reservas' })
    async listReservations(@Query() query: StaffReservationsQueryDto) {
        return this.reservations.listForStaff(query);
    }

    @Get('reservations/:reservationId')
    @ApiOperation({
        operationId: 'psAdminGetReservation',
        summary: 'Detalhe de uma reserva',
        description: 'Inclui os critérios de acesso do cadete quando a reserva ainda não foi levantada.',
    })
    async getReservation(@Param('reservationId') reservationId: string) {
        return this.reservations.getForStaff(reservationId);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('reservations/:reservationId/check-out')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'psAdminCheckOut',
        summary: 'Entregar a consola (levantamento na recepção)',
        description: 'Exige identityVerified=true (Passe de Identificação, Art. 4.º-g). Confirma de novo os critérios de acesso. Possível de 10 min antes até ao fim da tolerância.',
    })
    async checkOut(
        @CurrentUser() staff: Staff,
        @Param('reservationId') reservationId: string,
        @Body() dto: CheckOutDto,
    ) {
        return this.reservations.checkOut(reservationId, dto, staff.id);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('reservations/:reservationId/return')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'psAdminReturn',
        summary: 'Registar a devolução (Art. 4.º-h)',
        description: 'Com condition=DAMAGED é aberto automaticamente um incidente.',
    })
    async returnConsole(
        @CurrentUser() staff: Staff,
        @Param('reservationId') reservationId: string,
        @Body() dto: ReturnDto,
    ) {
        return this.reservations.returnConsole(reservationId, dto, staff.id);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('reservations/:reservationId/extend')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'psAdminExtend',
        summary: 'Prolongar a sessão (sem lista de espera — Art. 4.º-f)',
        description: 'Só se não houver reserva a seguir na mesma consola, dentro do horário e do máximo de prolongamento.',
    })
    async extend(
        @CurrentUser() staff: Staff,
        @Param('reservationId') reservationId: string,
        @Body() dto: ExtendDto,
    ) {
        return this.reservations.extend(reservationId, dto, staff.id);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('reservations/:reservationId/cancel')
    @HttpCode(200)
    @ApiOperation({ operationId: 'psAdminCancel', summary: 'Cancelar uma reserva' })
    async cancel(
        @CurrentUser() staff: Staff,
        @Param('reservationId') reservationId: string,
        @Body() dto: CancelReservationDto,
    ) {
        return this.reservations.cancelByStaff(reservationId, dto, staff.id);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('reservations/:reservationId/no-show')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'psAdminNoShow',
        summary: 'Marcar falta (consola não levantada)',
        description: 'Também é feito automaticamente a cada 5 minutos depois da tolerância.',
    })
    async noShow(
        @CurrentUser() staff: Staff,
        @Param('reservationId') reservationId: string,
    ) {
        return this.reservations.markNoShow(reservationId, staff.id);
    }

    /*
     * ============================================================
     * CADETES: ELEGIBILIDADE E EXCEPÇÕES
     * ============================================================
     */

    @Get('students/:login/eligibility')
    @ApiOperation({ operationId: 'psAdminStudentEligibility', summary: 'Critérios de acesso de um cadete' })
    @ApiQuery({ name: 'refresh', required: false, enum: ['true', 'false'] })
    async studentEligibility(
        @Param('login') login: string,
        @Query('refresh') refresh?: string,
    ) {
        const user = await this.users.findByLoginOrFail(login);
        return {
            success: true,
            data: { user, ...(await this.eligibility.check(user.id, { refreshIntra: refresh === 'true' })) },
        };
    }

    @Get('students/:login/override')
    @ApiOperation({ operationId: 'psAdminGetOverride', summary: 'Excepção à elegibilidade de um cadete' })
    async getOverride(@Param('login') login: string) {
        return this.discipline.getOverride(login);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Put('students/:login/override')
    @ApiOperation({
        operationId: 'psAdminSetOverride',
        summary: 'Definir excepção (ALLOW / DENY)',
        description: 'ALLOW: acesso apesar dos critérios académicos/Intra (Art. 10.º). DENY: acesso restringido (Art. 3.º); cancela as reservas futuras.',
    })
    async setOverride(
        @CurrentUser() staff: Staff,
        @Param('login') login: string,
        @Body() dto: SetOverrideDto,
    ) {
        return this.discipline.setOverride(login, dto, staff.id);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Delete('students/:login/override')
    @ApiOperation({ operationId: 'psAdminRemoveOverride', summary: 'Remover excepção' })
    async removeOverride(
        @CurrentUser() staff: Staff,
        @Param('login') login: string,
    ) {
        return this.discipline.removeOverride(login, staff.id);
    }

    @Get('students/:login/intra-projects')
    @ApiOperation({
        operationId: 'psAdminIntraProjects',
        summary: 'Projectos de um cadete na Intra',
        description: 'Ajuda a escolher os slugs das órbitas do Holy Graph (requiredProjectSlugs).',
    })
    async intraProjects(@Param('login') login: string) {
        const s = await this.settings.get();

        try {
            const local = await this.users.findByLogin(login);
            const intraId = local?.intraId ?? await this.intra.getUserIdByLogin(login);

            if (!intraId) {
                return { success: true, data: [] };
            }

            return { success: true, data: await this.intra.getProjects(intraId, s.cursusId) };
        } catch (error) {
            if (error instanceof PsIntraUnavailableError) {
                throw new ServiceUnavailableException('A Intra não está disponível. Tente mais tarde.');
            }

            throw error;
        }
    }

    @Get('intra/cursus-projects')
    @ApiOperation({
        operationId: 'psAdminCursusProjects',
        summary: 'Projectos do cursus na Intra',
        description: 'Lista de nomes e slugs (ex.: "42cursus-libft") para configurar as órbitas do Holy Graph em requiredProjectSlugs.',
    })
    async cursusProjects() {
        const s = await this.settings.get();

        try {
            return { success: true, data: await this.intra.getCursusProjects(s.cursusId) };
        } catch (error) {
            if (error instanceof PsIntraUnavailableError) {
                throw new ServiceUnavailableException('A Intra não está disponível. Tente mais tarde.');
            }

            throw error;
        }
    }

    /*
     * ============================================================
     * CONSOLAS, JOGOS E PERÍODOS BLOQUEADOS
     * ============================================================
     */

    @Get('consoles')
    @ApiOperation({ operationId: 'psAdminListConsoles', summary: 'Listar consolas' })
    async listConsoles() {
        return { success: true, data: await this.catalog.listConsoles() };
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('consoles')
    @ApiOperation({ operationId: 'psAdminCreateConsole', summary: 'Adicionar consola' })
    async createConsole(@CurrentUser() staff: Staff, @Body() dto: CreateConsoleDto) {
        return { success: true, data: await this.catalog.createConsole(dto, staff.id) };
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Patch('consoles/:consoleId')
    @ApiOperation({
        operationId: 'psAdminUpdateConsole',
        summary: 'Alterar ou desactivar consola',
        description: 'Desactivar cancela as reservas futuras desta consola.',
    })
    async updateConsole(
        @CurrentUser() staff: Staff,
        @Param('consoleId') consoleId: string,
        @Body() dto: UpdateConsoleDto,
    ) {
        return { success: true, data: await this.catalog.updateConsole(consoleId, dto, staff.id) };
    }

    @Get('games')
    @ApiOperation({ operationId: 'psAdminListGames', summary: 'Listar jogos (incluindo inactivos)' })
    async listGames() {
        return { success: true, data: await this.catalog.listGames(true) };
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('games')
    @ApiOperation({ operationId: 'psAdminCreateGame', summary: 'Aprovar jogo (Art. 6.º)' })
    async createGame(@CurrentUser() staff: Staff, @Body() dto: CreateGameDto) {
        return { success: true, data: await this.catalog.createGame(dto, staff.id) };
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Patch('games/:gameId')
    @ApiOperation({ operationId: 'psAdminUpdateGame', summary: 'Alterar ou retirar jogo do catálogo' })
    async updateGame(
        @CurrentUser() staff: Staff,
        @Param('gameId') gameId: string,
        @Body() dto: UpdateGameDto,
    ) {
        return { success: true, data: await this.catalog.updateGame(gameId, dto, staff.id) };
    }

    @Get('blackouts')
    @ApiOperation({ operationId: 'psAdminListBlackouts', summary: 'Períodos bloqueados (actuais e futuros)' })
    async listBlackouts() {
        return { success: true, data: await this.catalog.listBlackouts(new Date()) };
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('blackouts')
    @ApiOperation({
        operationId: 'psAdminCreateBlackout',
        summary: 'Bloquear um período (exames, avaliações, eventos — Art. 4.º-e)',
        description: 'As reservas que coincidem são canceladas, com o motivo.',
    })
    async createBlackout(@CurrentUser() staff: Staff, @Body() dto: CreateBlackoutDto) {
        return { success: true, data: await this.catalog.createBlackout(dto, staff.id) };
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Delete('blackouts/:blackoutId')
    @HttpCode(204)
    @ApiOperation({ operationId: 'psAdminDeleteBlackout', summary: 'Remover período bloqueado' })
    async deleteBlackout(@CurrentUser() staff: Staff, @Param('blackoutId') blackoutId: string) {
        await this.catalog.deleteBlackout(blackoutId, staff.id);
    }

    /*
     * ============================================================
     * DENÚNCIAS, MEDIDAS DISCIPLINARES E INCIDENTES
     * ============================================================
     */

    @Get('reports')
    @ApiOperation({ operationId: 'psAdminListReports', summary: 'Denúncias (Art. 8.º)' })
    async listReports(@Query() query: ReportQueryDto) {
        return this.discipline.listReports(query);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Patch('reports/:reportId')
    @ApiOperation({
        operationId: 'psAdminUpdateReport',
        summary: 'Actualizar o estado de uma denúncia',
        description: 'Para RESOLVED ou DISMISSED é obrigatória a conclusão (resolutionNote).',
    })
    async updateReport(
        @CurrentUser() staff: Staff,
        @Param('reportId') reportId: string,
        @Body() dto: UpdateReportDto,
    ) {
        return this.discipline.updateReport(reportId, dto, staff.id);
    }

    @Get('sanctions')
    @ApiOperation({ operationId: 'psAdminListSanctions', summary: 'Medidas disciplinares (Art. 9.º)' })
    async listSanctions(@Query() query: SanctionQueryDto) {
        return this.discipline.listSanctions(query);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('sanctions')
    @ApiOperation({
        operationId: 'psAdminCreateSanction',
        summary: 'Registar medida disciplinar',
        description: 'ACCESS_SUSPENSION ou gravidade SERIOUS impedem o acesso e cancelam as reservas abrangidas.',
    })
    async createSanction(@CurrentUser() staff: Staff, @Body() dto: CreateSanctionDto) {
        return this.discipline.createSanction(dto, staff.id);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('sanctions/:sanctionId/revoke')
    @HttpCode(200)
    @ApiOperation({ operationId: 'psAdminRevokeSanction', summary: 'Revogar medida disciplinar' })
    async revokeSanction(
        @CurrentUser() staff: Staff,
        @Param('sanctionId') sanctionId: string,
        @Body() dto: RevokeSanctionDto,
    ) {
        return this.discipline.revokeSanction(sanctionId, dto, staff.id);
    }

    @Get('incidents')
    @ApiOperation({ operationId: 'psAdminListIncidents', summary: 'Incidentes e danos (Art. 7.º)' })
    async listIncidents(@Query() query: IncidentQueryDto) {
        return this.discipline.listIncidents(query);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Post('incidents')
    @ApiOperation({ operationId: 'psAdminCreateIncident', summary: 'Registar incidente' })
    async createIncident(@CurrentUser() staff: Staff, @Body() dto: CreateIncidentDto) {
        return this.discipline.createIncident(dto, staff.id);
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Patch('incidents/:incidentId')
    @ApiOperation({
        operationId: 'psAdminUpdateIncident',
        summary: 'Actualizar incidente',
        description: 'Para RESOLVED é obrigatório indicar como foi resolvido (resolutionNote).',
    })
    async updateIncident(
        @CurrentUser() staff: Staff,
        @Param('incidentId') incidentId: string,
        @Body() dto: UpdateIncidentDto,
    ) {
        return this.discipline.updateIncident(incidentId, dto, staff.id);
    }

    /*
     * ============================================================
     * CONFIGURAÇÃO E AUDITORIA
     * ============================================================
     */

    @Get('settings')
    @ApiOperation({ operationId: 'psAdminGetSettings', summary: 'Configuração' })
    async getSettings() {
        return { success: true, data: await this.settings.get() };
    }

    @RequirePermission(StaffArea.PLAYSTATION, AccessLevel.MANAGE)
    @Patch('settings')
    @Roles(Role.ADMIN)
    @ApiOperation({
        operationId: 'psAdminUpdateSettings',
        summary: 'Alterar configuração (apenas ADMIN)',
        description: 'Horário, limites e critérios de acesso. Os valores por defeito seguem a Política de Agosto 2025.',
    })
    async updateSettings(@CurrentUser() staff: Staff, @Body() dto: UpdatePsSettingsDto) {
        return { success: true, data: await this.settings.update(dto, staff.id) };
    }

    @Get('audit')
    @ApiOperation({ operationId: 'psAdminAudit', summary: 'Histórico de acções' })
    async auditLog(@Query() query: AuditQueryDto) {
        return this.audit.list(query);
    }
}
