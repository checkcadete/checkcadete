import {
  Body,
  Controller,
  Get,
  HttpCode,
  MessageEvent,
  Param,
  Post,
  Put,
  Query,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Observable } from 'rxjs';
import type { Request } from 'express';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '../../../generated/prisma/enums';

import { NotificationsService } from './notifications.service';
import {
  NotificationAppQueryDto,
  NotificationListQueryDto,
  SubscribePushDto,
  UnsubscribePushDto,
  UpdateNotificationSettingsDto,
} from './dto/notifications.dto';

type User = { id: string; role: Role };

// Limites do tempo de vida de uma ligação SSE (ver streamLifetimeMs)
const STREAM_MAX_LIFETIME_MS = 15 * 60 * 1000; // Nunca mais do que a duração normal do access token
const STREAM_MIN_LIFETIME_MS = 5_000; // Evita ciclos de ligar/desligar com um token prestes a expirar

/**
 * Tempo até o access token deste pedido expirar. O JwtAuthGuard já verificou a assinatura,
 * por isso aqui basta ler o "exp" do payload.
 */
function streamLifetimeMs(request: Request): number {
  const token: unknown = request.cookies?.access_token;
  let remaining = STREAM_MAX_LIFETIME_MS;

  if (typeof token === 'string') {
    try {
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
      ) as { exp?: unknown };
      if (typeof payload.exp === 'number') {
        remaining = payload.exp * 1000 - Date.now();
      }
    } catch {
      // Payload ilegível: fica o máximo
    }
  }

  return Math.min(
    Math.max(remaining, STREAM_MIN_LIFETIME_MS),
    STREAM_MAX_LIFETIME_MS,
  );
}

// Centro de notificações e Web Push (checkcadeteapp e checkcadeteadmin)
@ApiTags('Notificações')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({ description: 'Utilizador não autenticado.' })
@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.STUDENT, Role.STAFF, Role.ADMIN)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({
    operationId: 'notificationsList',
    summary: 'As minhas notificações',
    description:
      'Da mais recente para a mais antiga; inclui unreadCount (para o sino).',
  })
  async list(
    @CurrentUser() user: User,
    @Query() query: NotificationListQueryDto,
  ) {
    return this.notifications.list(user.id, query);
  }

  @Get('unread-count')
  @ApiOperation({
    operationId: 'notificationsUnreadCount',
    summary: 'Nº de notificações por ler',
  })
  async unreadCount(
    @CurrentUser() user: User,
    @Query() query: NotificationAppQueryDto,
  ) {
    return this.notifications.unreadCount(user.id, query.app);
  }

  @Sse('stream')
  @ApiOperation({
    operationId: 'notificationsStream',
    summary: 'Notificações novas em tempo real (SSE)',
    description:
      'Eventos "notification" (a notificação criada) e "heartbeat". new EventSource(url, { withCredentials: true }). ' +
      'Com app=ADMIN a ligação é fechada pelo servidor quando o access token expira (máx. 15 min): o cliente deve renovar a sessão (/auth/refresh) e voltar a ligar.',
  })
  stream(
    @CurrentUser() user: User,
    @Query() query: NotificationAppQueryDto,
    @Req() request: Request,
  ): Observable<MessageEvent> {
    // Só o painel (que já renova a sessão e volta a ligar) tem a ligação limitada à validade
    // do token. TODO: aplicar também a APP quando o cliente do checkcadeteapp fizer o mesmo;
    // até lá cortar a ligação deixava o sino do app sem tempo real ao expirar o token.
    const maxLifetimeMs =
      query.app === 'ADMIN' ? streamLifetimeMs(request) : undefined;
    return this.notifications.stream(user.id, query.app, maxLifetimeMs);
  }

  @Post('read-all')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'notificationsReadAll',
    summary: 'Marcar todas como lidas',
  })
  async readAll(
    @CurrentUser() user: User,
    @Body() dto: NotificationAppQueryDto,
  ) {
    return this.notifications.markAllRead(user.id, dto.app);
  }

  @Get('settings')
  @ApiOperation({
    operationId: 'notificationsGetSettings',
    summary: 'As minhas preferências',
    description:
      'Tipos silenciados, horário de silêncio e a lista de tipos que posso receber.',
  })
  async settings(@CurrentUser() user: User) {
    return this.notifications.getSettings(user);
  }

  @Put('settings')
  @ApiOperation({
    operationId: 'notificationsUpdateSettings',
    summary: 'Alterar as minhas preferências',
    description:
      'Os tipos silenciados e o horário de silêncio só afectam o push; o centro de notificações recebe tudo.',
  })
  async updateSettings(
    @CurrentUser() user: User,
    @Body() dto: UpdateNotificationSettingsDto,
  ) {
    return this.notifications.updateSettings(user.id, dto);
  }

  @Get('push/public-key')
  @ApiOperation({
    operationId: 'notificationsPublicKey',
    summary: 'Chave pública VAPID',
    description:
      'Usada em pushManager.subscribe({ applicationServerKey }). enabled=false: o servidor não tem Web Push.',
  })
  publicKey() {
    return this.notifications.publicKey();
  }

  @Post('push/subscriptions')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'notificationsSubscribe',
    summary: 'Registar este dispositivo',
    description:
      'Enviar o resultado de pushManager.subscribe(). Repetir sem problema (actualiza).',
  })
  @ApiResponse({ status: 403, description: 'app=ADMIN só para STAFF/ADMIN.' })
  async subscribe(@CurrentUser() user: User, @Body() dto: SubscribePushDto) {
    return this.notifications.subscribe(user, dto);
  }

  @Post('push/subscriptions/remove')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'notificationsUnsubscribe',
    summary: 'Remover este dispositivo',
    description:
      'Chamar ao terminar a sessão ou quando o utilizador desactiva as notificações.',
  })
  async unsubscribe(
    @CurrentUser() user: User,
    @Body() dto: UnsubscribePushDto,
  ) {
    return this.notifications.unsubscribe(user.id, dto.endpoint);
  }

  @Post('push/test')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'notificationsTest',
    summary: 'Enviar um push de teste para os meus dispositivos',
  })
  @ApiResponse({
    status: 503,
    description: 'Web Push não configurado no servidor.',
  })
  async test(@CurrentUser() user: User, @Body() dto: NotificationAppQueryDto) {
    return this.notifications.sendTest(user.id, dto.app);
  }

  @Post(':notificationId/read')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'notificationsRead',
    summary: 'Marcar como lida',
  })
  async read(
    @CurrentUser() user: User,
    @Param('notificationId') notificationId: string,
  ) {
    return this.notifications.markRead(user.id, notificationId);
  }
}
