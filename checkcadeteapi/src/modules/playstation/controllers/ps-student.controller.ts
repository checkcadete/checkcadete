import {
    Body,
    Controller,
    Get,
    HttpCode,
    Param,
    Post,
    Query,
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
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Role } from '../../../../generated/prisma/enums';

import { PsSettingsService } from '../services/ps-settings.service';
import { PsEligibilityService } from '../services/ps-eligibility.service';
import { PsReservationsService } from '../services/ps-reservations.service';
import { PsCatalogService } from '../services/ps-catalog.service';
import { PsDisciplineService } from '../services/ps-discipline.service';

import {
    AvailabilityQueryDto,
    CancelReservationDto,
    CreateReservationDto,
    MyReservationsQueryDto,
} from '../dto/reservation.dto';
import { CreateReportDto, ReportQueryDto } from '../dto/discipline.dto';

// Endpoints usados pela app dos cadetes (checkcadeteapp)
@ApiTags('PlayStation')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({ description: 'Utilizador não autenticado.' })
@Controller('playstation')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.STUDENT, Role.STAFF, Role.ADMIN)
export class PsStudentController {
    constructor(
        private readonly settings: PsSettingsService,
        private readonly eligibility: PsEligibilityService,
        private readonly reservations: PsReservationsService,
        private readonly catalog: PsCatalogService,
        private readonly discipline: PsDisciplineService,
    ) { }

    @Get('rules')
    @ApiOperation({
        operationId: 'psGetRules',
        summary: 'Regras de utilização em vigor',
        description: 'Horário, antecedência mínima, tempo máximo por dia e critérios de acesso configurados pelo staff.',
    })
    async rules() {
        const s = await this.settings.get();

        return {
            success: true,
            data: {
                timezone: s.timezone,
                openWeekdays: s.openWeekdays,
                openTime: s.openTime,
                closeTime: s.closeTime,
                minAdvanceMin: s.minAdvanceMin,
                maxDailyMin: s.maxDailyMin,
                slotStepMin: s.slotStepMin,
                maxAdvanceDays: s.maxAdvanceDays,
                maxUpcomingPerUser: s.maxUpcomingPerUser,
                noShowGraceMin: s.noShowGraceMin,
                maxPace: s.maxPace,
                minEvaluations: s.minEvaluations,
                evaluationWindowDays: s.evaluationWindowDays,
                requiredProjectSlugs: s.requiredProjectSlugs,
            },
        };
    }

    @Get('games')
    @ApiOperation({ operationId: 'psListGames', summary: 'Catálogo de jogos aprovados (Art. 6.º)' })
    async games() {
        return { success: true, data: await this.catalog.listGames(false) };
    }

    @Get('availability')
    @ApiOperation({
        operationId: 'psAvailability',
        summary: 'Disponibilidade de um dia',
        description: 'Períodos livres e ocupados de cada consola (sem identificar quem reservou) e períodos bloqueados.',
    })
    async availability(@Query() query: AvailabilityQueryDto) {
        return this.reservations.availability(query.date);
    }

    @Get('me/eligibility')
    @ApiOperation({
        operationId: 'psMyEligibility',
        summary: 'Os meus critérios de acesso (Art. 3.º)',
        description: 'Resultado de cada critério. refresh=true volta a consultar a Intra (no máximo a cada 5 minutos).',
    })
    @ApiQuery({ name: 'refresh', required: false, enum: ['true', 'false'] })
    async myEligibility(
        @CurrentUser() user: { id: string },
        @Query('refresh') refresh?: string,
    ) {
        return {
            success: true,
            data: await this.eligibility.check(user.id, { refreshIntra: refresh === 'true' }),
        };
    }

    @Get('me/reservations')
    @ApiOperation({ operationId: 'psMyReservations', summary: 'As minhas reservas' })
    async myReservations(
        @CurrentUser() user: { id: string },
        @Query() query: MyReservationsQueryDto,
    ) {
        return this.reservations.listMine(user.id, query);
    }

    @Post('reservations')
    @ApiOperation({
        operationId: 'psCreateReservation',
        summary: 'Requisitar a PlayStation (Art. 5.º)',
        description: 'Reserva um horário. Verifica os critérios de acesso, a antecedência mínima, o horário, o limite diário e a disponibilidade.',
    })
    @ApiResponse({ status: 201, description: 'Reserva confirmada.' })
    @ApiResponse({ status: 400, description: 'Horário inválido (antecedência, horário, duração, período bloqueado).' })
    @ApiResponse({ status: 403, description: 'Não cumpre os critérios de acesso; devolve os critérios em falta.' })
    @ApiResponse({ status: 409, description: 'Horário ocupado, limite diário ou reserva activa já existente.' })
    async createReservation(
        @CurrentUser() user: { id: string },
        @Body() dto: CreateReservationDto,
    ) {
        return this.reservations.create(user.id, dto);
    }

    @Post('reservations/:reservationId/cancel')
    @HttpCode(200)
    @ApiOperation({ operationId: 'psCancelMyReservation', summary: 'Cancelar a minha reserva (antes do início)' })
    async cancelReservation(
        @CurrentUser() user: { id: string },
        @Param('reservationId') reservationId: string,
        @Body() dto: CancelReservationDto,
    ) {
        return this.reservations.cancelByStudent(user.id, reservationId, dto);
    }

    @Post('reports')
    @ApiOperation({
        operationId: 'psCreateReport',
        summary: 'Fazer uma denúncia (Art. 8.º)',
        description: 'Com anonymous=true o autor não é guardado.',
    })
    async createReport(
        @CurrentUser() user: { id: string },
        @Body() dto: CreateReportDto,
    ) {
        return this.discipline.createReport(user.id, dto);
    }

    @Get('me/reports')
    @ApiOperation({ operationId: 'psMyReports', summary: 'As minhas denúncias (não anónimas)' })
    async myReports(
        @CurrentUser() user: { id: string },
        @Query() query: ReportQueryDto,
    ) {
        return this.discipline.listMyReports(user.id, query);
    }

    @Get('me/sanctions')
    @ApiOperation({ operationId: 'psMySanctions', summary: 'As minhas medidas disciplinares' })
    async mySanctions(@CurrentUser() user: { id: string }) {
        return this.discipline.listMySanctions(user.id);
    }
}
