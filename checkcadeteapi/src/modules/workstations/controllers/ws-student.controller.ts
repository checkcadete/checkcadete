import {
    Body,
    Controller,
    FileTypeValidator,
    Get,
    HttpCode,
    MaxFileSizeValidator,
    MessageEvent,
    Param,
    ParseFilePipe,
    Post,
    Query,
    Sse,
    UploadedFiles,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Observable } from 'rxjs';
import {
    ApiBody,
    ApiConsumes,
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
import { AccessLevel, Role, StaffArea, WsTicketCategory, WsTicketImpact } from '../../../../generated/prisma/enums';
import { hasPermission, PermissionMap } from '../../access/access.utils';

import { WsWorkstationsService } from '../services/ws-workstations.service';
import { WsTicketsService } from '../services/ws-tickets.service';
import { WsLiveService } from '../services/ws-live.service';
import { WS_MAX_PHOTO_BYTES, WS_MAX_PHOTOS } from '../workstations.constants';

import { CreateTicketDto, MyTicketsQueryDto, VerifyTicketDto } from '../dto/ticket.dto';

type User = { id: string };

// Endpoints usados pela app dos cadetes (checkcadeteapp)
@ApiTags('Postos e Helpdesk')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({ description: 'Utilizador não autenticado.' })
@Controller('workstations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.STUDENT, Role.STAFF, Role.ADMIN)
export class WsStudentController {
    constructor(
        private readonly workstations: WsWorkstationsService,
        private readonly tickets: WsTicketsService,
        private readonly live: WsLiveService,
    ) { }

    @Get('catalog')
    @ApiOperation({
        operationId: 'wsCatalog',
        summary: 'Categorias e subcategorias de problemas',
        description: 'Lista padronizada usada no formulário de reporte.',
    })
    catalog() {
        return this.tickets.catalog();
    }

    @Get('clusters')
    @ApiOperation({ operationId: 'wsListClusters', summary: 'Clusters com o número de postos por estado' })
    async clusters() {
        return this.workstations.listClusters();
    }

    @Get('clusters/:clusterId/map')
    @ApiOperation({
        operationId: 'wsClusterMap',
        summary: 'Mapa de um cluster',
        description: 'Postos com posição, estado (OK, DEGRADED, DOWN, MAINTENANCE) e problemas activos, sem identificar quem reportou.',
    })
    async clusterMap(@Param('clusterId') clusterId: string) {
        return this.workstations.clusterMap(clusterId);
    }

    @Sse('stream')
    @ApiOperation({
        operationId: 'wsLiveStream',
        summary: 'Actualizações em tempo real (SSE)',
        description:
            'Server-Sent Events. Eventos: "health" (estado do posto mudou), "occupancy" (alguém entrou/saiu), ' +
            '"ticket" (um ticket mudou: novo, estado, +1, atribuição, comentário, fecho automático), ' +
            '"suspect" (só staff: posto marcado/desmarcado como suspeito) e "heartbeat". ' +
            'Notas internas e suspeitos só chegam a STAFF/ADMIN. No browser: new EventSource(url, { withCredentials: true }).',
    })
    @ApiQuery({ name: 'clusterId', required: false, description: 'Só eventos deste cluster.' })
    stream(
        @CurrentUser() user: { permissions?: PermissionMap },
        @Query('clusterId') clusterId?: string,
    ): Observable<MessageEvent> {
        return this.live.stream({ clusterId, isStaff: hasPermission(user, StaffArea.WORKSTATIONS, AccessLevel.VIEW) });
    }

    @Get('qr/:qrToken')
    @ApiOperation({
        operationId: 'wsWorkstationByQr',
        summary: 'Posto pelo QR Code colado no monitor',
        description: 'Devolve o posto e os problemas activos, para o cadete confirmar (+1) ou reportar um novo.',
    })
    async byQr(@Param('qrToken') qrToken: string) {
        return this.workstations.findPublicByQr(qrToken);
    }

    @Get('me/tickets')
    @ApiOperation({ operationId: 'wsMyTickets', summary: 'Os meus reportes' })
    async myTickets(
        @CurrentUser() user: User,
        @Query() query: MyTicketsQueryDto,
    ) {
        return this.tickets.listMine(user, query);
    }

    @Get('tickets/:ticketId')
    @ApiOperation({
        operationId: 'wsGetMyTicket',
        summary: 'Detalhe de um reporte meu ou que confirmei',
        description: 'Inclui as fotos (links temporários) e a linha do tempo, sem notas internas do staff.',
    })
    async ticket(
        @CurrentUser() user: User,
        @Param('ticketId') ticketId: string,
    ) {
        return this.tickets.getForStudent(user, ticketId);
    }

    @Post('tickets/:ticketId/confirm')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'wsConfirmTicket',
        summary: 'Também me aconteceu (+1)',
        description: 'Confirma um problema já reportado em vez de abrir outro igual.',
    })
    @ApiResponse({ status: 409, description: 'Já confirmou este problema.' })
    async confirm(
        @CurrentUser() user: User,
        @Param('ticketId') ticketId: string,
    ) {
        return this.tickets.confirm(user, ticketId);
    }

    @Post('tickets/:ticketId/verify')
    @HttpCode(200)
    @ApiOperation({
        operationId: 'wsVerifyTicket',
        summary: 'Confirmar a reparação',
        description: 'Só quem reportou, depois de o staff marcar como RESOLVED. fixed=false reabre o problema.',
    })
    async verify(
        @CurrentUser() user: User,
        @Param('ticketId') ticketId: string,
        @Body() dto: VerifyTicketDto,
    ) {
        return this.tickets.verify(user, ticketId, dto);
    }

    @Get(':workstationId')
    @ApiOperation({ operationId: 'wsGetWorkstation', summary: 'Posto e problemas activos' })
    async workstation(@Param('workstationId') workstationId: string) {
        return this.workstations.findPublicById(workstationId);
    }

    @Post(':workstationId/tickets')
    @ApiOperation({
        operationId: 'wsCreateTicket',
        summary: 'Reportar um problema num posto',
        description:
            `Até ${WS_MAX_PHOTOS} fotos (campo "photos", JPEG/PNG/WebP, máx. ${WS_MAX_PHOTO_BYTES / 1024 / 1024} MB cada; ` +
            'comprimir no cliente). O estado do posto no mapa é actualizado logo.',
    })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            required: ['category', 'impact'],
            properties: {
                category: { type: 'string', enum: Object.values(WsTicketCategory) },
                subcategory: { type: 'string', example: 'MOUSE' },
                impact: { type: 'string', enum: Object.values(WsTicketImpact) },
                description: { type: 'string' },
                photos: { type: 'array', items: { type: 'string', format: 'binary' } },
            },
        },
    })
    @ApiResponse({ status: 201, description: 'Problema reportado.' })
    @ApiResponse({ status: 409, description: 'O mesmo problema já está reportado (devolve ticketId para confirmar) ou o posto está em manutenção.' })
    @ApiResponse({ status: 429, description: 'Limite de reportes por hora atingido.' })
    @UseInterceptors(
        FilesInterceptor('photos', WS_MAX_PHOTOS, { limits: { fileSize: WS_MAX_PHOTO_BYTES } }),
    )
    async createTicket(
        @CurrentUser() user: User,
        @Param('workstationId') workstationId: string,
        @Body() dto: CreateTicketDto,
        @UploadedFiles(
            new ParseFilePipe({
                validators: [
                    new MaxFileSizeValidator({ maxSize: WS_MAX_PHOTO_BYTES }),
                    new FileTypeValidator({ fileType: /^image\/(png|jpeg|webp)$/ }),
                ],
                fileIsRequired: false,
            }),
        )
        photos?: Express.Multer.File[],
    ) {
        return this.tickets.create(user, workstationId, dto, photos ?? []);
    }
}
