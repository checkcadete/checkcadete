import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { StaffArea } from '../../../generated/prisma/enums';

import { ReportsEventsService } from './reports-events.service';
import { ReportsMealsService } from './reports-meals.service';
import { ReportsMealsRecipientsService } from './reports-meals-recipients.service';
import { ReportsUsersService } from './reports-users.service';
import { ReportPeriodDto } from './dto/report-period.dto';
import { EventAttendeesQueryDto } from './dto/event-attendees-query.dto';
import { MealsReportQueryDto } from './dto/meals-report-query.dto';
import { MealsTimelineQueryDto } from './dto/meals-timeline-query.dto';
import { MealsRatingsQueryDto } from './dto/meals-ratings-query.dto';
import { MealsRecipientsQueryDto } from './dto/meals-recipients-query.dto';
import { MealsReceptionsQueryDto } from './dto/meals-receptions-query.dto';
import { UsersActivityQueryDto } from './dto/users-activity-query.dto';
import { ATTENDEE_STATUSES } from './dto/event-attendees-query.dto';

@ApiTags('Relatórios')
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: 'Não autenticado.' })
@ApiForbiddenResponse({ description: 'Sem permissão na área Relatórios.' })
@UseGuards(JwtAuthGuard, RolesGuard)
@RequirePermission(StaffArea.REPORTS)
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly eventsService: ReportsEventsService,
    private readonly mealsService: ReportsMealsService,
    private readonly mealsRecipientsService: ReportsMealsRecipientsService,
    private readonly usersService: ReportsUsersService,
  ) {}

  // ──────────────────────────────────────────────
  // E1 — Relatório de eventos
  // ──────────────────────────────────────────────
  @Get('events')
  @ApiOperation({
    summary: 'Relatório de participação em eventos',
    description:
      'Devolve totais de presença, ocupação, avaliações e destaques de todos os eventos terminados no período.',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    type: String,
    example: '2026-09-01T00:00:00.000Z',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    type: String,
    example: '2026-09-30T23:59:59.999Z',
  })
  @ApiOkResponse({ description: 'Relatório de eventos.' })
  getEventsReport(@Query() query: ReportPeriodDto, @CurrentUser() user: any) {
    return this.eventsService.getEventsReport(query, user);
  }

  // ──────────────────────────────────────────────
  // E2 — Lista nominal de participantes de um evento
  // ──────────────────────────────────────────────
  @Get('events/:eventId/attendees')
  @ApiOperation({
    summary: 'Lista nominal de participantes de um evento',
    description:
      'Devolve os participantes do evento com estado de presença (present/checkinonly/absent) e horários.',
  })
  @ApiParam({
    name: 'eventId',
    type: Number,
    description: 'ID do evento na Intra.',
  })
  @ApiQuery({ name: 'status', required: false, enum: [...ATTENDEE_STATUSES] })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({
    name: 'perPage',
    required: false,
    type: Number,
    example: 100,
    description: 'Máximo 100.',
  })
  @ApiOkResponse({ description: 'Lista paginada de participantes.' })
  getEventAttendees(
    @Param('eventId', ParseIntPipe) eventId: number,
    @Query() query: EventAttendeesQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.eventsService.getEventAttendees(eventId, query, user);
  }

  // ──────────────────────────────────────────────
  // U1 — Actividade por utilizador (agregada)
  // ──────────────────────────────────────────────
  @Get('users/activity')
  @ApiOperation({
    summary: 'Actividade por utilizador no período',
    description:
      'Agrega, por utilizador, os check-ins nos eventos terminados no período (como em GET /reports/events), ' +
      'os levantamentos e as avaliações não anónimas das refeições do período (como em GET /reports/meals, todos os cursus). ' +
      'Devolve os totais e o ranking dos mais activos. Só exige a área Relatórios.',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    type: String,
    example: '2026-09-01T00:00:00.000Z',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    type: String,
    example: '2026-09-30T23:59:59.999Z',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 10,
    description: 'Tamanho do ranking (1–100).',
  })
  @ApiOkResponse({
    description: 'Totais e ranking de actividade por utilizador.',
  })
  getUsersActivity(
    @Query() query: UsersActivityQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.usersService.getUsersActivity(query, user);
  }

  // ──────────────────────────────────────────────
  // M1 — Relatório de refeições
  // ──────────────────────────────────────────────
  @Get('meals')
  @ApiOperation({
    summary: 'Relatório de consumo de refeições',
    description:
      'Devolve totais, distribuição por tipo, top 5, destaques e lista de refeições com estatísticas.',
  })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiQuery({ name: 'cursusId', required: false, type: Number })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['BREAKFAST', 'MORNING_SNACK', 'LUNCH', 'AFTERNOON_SNACK', 'DINNER'],
  })
  @ApiOkResponse({ description: 'Relatório de refeições.' })
  getMealsReport(@Query() query: MealsReportQueryDto) {
    return this.mealsService.getMealsReport(query);
  }

  // ──────────────────────────────────────────────
  // M2 — Timeline de refeições
  // ──────────────────────────────────────────────
  @Get('meals/timeline')
  @ApiOperation({
    summary: 'Série temporal de consumo de refeições',
    description:
      'Devolve pontos agrupados por meal/day/week/month para gráficos de linhas e barras. Intervalos sem refeições são preenchidos com zeros.',
  })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiQuery({ name: 'cursusId', required: false, type: Number })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['BREAKFAST', 'MORNING_SNACK', 'LUNCH', 'AFTERNOON_SNACK', 'DINNER'],
  })
  @ApiQuery({
    name: 'groupBy',
    required: false,
    enum: ['meal', 'day', 'week', 'month'],
    example: 'day',
  })
  @ApiOkResponse({ description: 'Timeline de consumo.' })
  getMealsTimeline(@Query() query: MealsTimelineQueryDto) {
    return this.mealsService.getMealsTimeline(query);
  }

  // ──────────────────────────────────────────────
  // M3 — Ratings de refeições
  // ──────────────────────────────────────────────
  @Get('meals/ratings')
  @ApiOperation({
    summary: 'Ranking e distribuição de avaliações de refeições',
    description:
      'Devolve o ranking de refeições por nota média e a distribuição das notas de 1 a 5.',
  })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiQuery({ name: 'cursusId', required: false, type: Number })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['BREAKFAST', 'MORNING_SNACK', 'LUNCH', 'AFTERNOON_SNACK', 'DINNER'],
  })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiOkResponse({ description: 'Ratings e ranking de refeições.' })
  getMealsRatings(@Query() query: MealsRatingsQueryDto) {
    return this.mealsService.getMealsRatings(query);
  }

  // ──────────────────────────────────────────────
  // M4 — Estudantes que receberam refeições (resumo por estudante)
  // ──────────────────────────────────────────────
  @Get('meals/recipients')
  @ApiOperation({
    summary: 'Estudantes que receberam refeições no período',
    description:
      'Uma linha por estudante, com as refeições recebidas por tipo e por mês, o total, a primeira e a última. ' +
      'Inclui o nível e a situação no cursus, lidos da Intra. Base do relatório em PDF e do CSV de resumo.',
  })
  @ApiQuery({
    name: 'from',
    required: true,
    type: String,
    example: '2026-08-01T00:00:00.000+01:00',
  })
  @ApiQuery({
    name: 'to',
    required: true,
    type: String,
    example: '2026-09-30T23:59:59.999+01:00',
  })
  @ApiQuery({
    name: 'cursusId',
    required: false,
    type: Number,
    example: 21,
    description: 'Sem valor = todos os cursus.',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['BREAKFAST', 'MORNING_SNACK', 'LUNCH', 'AFTERNOON_SNACK', 'DINNER'],
  })
  @ApiOkResponse({ description: 'Resumo por estudante.' })
  getMealsRecipients(
    @Query() query: MealsRecipientsQueryDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.mealsRecipientsService.getRecipients(query, user.id);
  }

  // ──────────────────────────────────────────────
  // M5 — Refeições recebidas (detalhe, uma linha por refeição)
  // ──────────────────────────────────────────────
  @Get('meals/receptions')
  @ApiOperation({
    summary: 'Detalhe das refeições recebidas no período',
    description:
      'Uma linha por refeição recebida, ordenadas pela data da refeição. Base do CSV de detalhe.',
  })
  @ApiQuery({
    name: 'from',
    required: true,
    type: String,
    example: '2026-08-01T00:00:00.000+01:00',
  })
  @ApiQuery({
    name: 'to',
    required: true,
    type: String,
    example: '2026-09-30T23:59:59.999+01:00',
  })
  @ApiQuery({
    name: 'cursusId',
    required: false,
    type: Number,
    example: 21,
    description: 'Sem valor = todos os cursus.',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['BREAKFAST', 'MORNING_SNACK', 'LUNCH', 'AFTERNOON_SNACK', 'DINNER'],
  })
  @ApiQuery({ name: 'login', required: false, type: String })
  @ApiOkResponse({ description: 'Lista de refeições recebidas.' })
  getMealsReceptions(@Query() query: MealsReceptionsQueryDto) {
    return this.mealsRecipientsService.getReceptions(query);
  }
}
