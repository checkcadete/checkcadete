import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  MessageEvent,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  filter,
  interval,
  map,
  merge,
  Observable,
  Subject,
  takeUntil,
  timer,
} from 'rxjs';

import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../../../generated/prisma/client';
import {
  AccessLevel,
  NotificationApp,
  Role,
  StaffArea,
} from '../../../generated/prisma/enums';

import {
  isNotificationType,
  NOTIFICATION_TYPES,
  NotificationType,
  NotificationTypeInfo,
} from './notifications.catalog';
import { isWithinQuietHours } from './quiet-hours';
import {
  hasPermission,
  hasStaffAccess,
  PermissionMap,
} from '../access/access.utils';
import { AccessService } from '../access/access.service';
import { PushPayload, WebPushService } from './web-push.service';
import { SlackService } from './slack.service';
import {
  NotificationListQueryDto,
  SubscribePushDto,
  UpdateNotificationSettingsDto,
} from './dto/notifications.dto';

export interface NotifyInput {
  userIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  url?: string; // Caminho relativo no frontend do tipo (APP ou ADMIN)
  data?: Record<string, unknown>;
  urgency?: 'normal' | 'high';
  tag?: string; // Agrupa no dispositivo: uma notificação nova com a mesma tag substitui a anterior
  // Texto do aviso no dispositivo, quando não deve ser o mesmo do sino (assuntos sensíveis:
  // o ecrã bloqueado mostra só "há uma actualização"; o detalhe fica dentro da app)
  push?: { title: string; body: string };
}

type Actor = {
  id: string;
  role: Role;
  isSuperAdmin?: boolean;
  permissions?: PermissionMap;
};

const READ_RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
const RETENTION_MS = 180 * 24 * 60 * 60 * 1000;
const MAX_PUSH_FAILURES = 10; // Falhas seguidas antes de desistir de um dispositivo
const HEARTBEAT_MS = 25_000;

// Centro de notificações + Web Push, usado por todos os módulos.
// notify() nunca lança erros: uma falha nas notificações não pode estragar a acção que as originou.
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  private readonly live = new Subject<{
    userId: string;
    app: NotificationApp;
    data: unknown;
  }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly webPush: WebPushService,
    private readonly access: AccessService,
    private readonly slack: SlackService,
  ) {}

  /*
   * ============================================================
   * ENVIO (usado pelos outros módulos)
   * ============================================================
   */

  async notify(input: NotifyInput): Promise<void> {
    try {
      await this.deliver(input);
    } catch (error) {
      this.logger.error(
        `Falha ao enviar a notificação ${input.type}`,
        error instanceof Error ? error.stack : String(error),
      );
    }

    // Tipos marcados no catálogo: uma mensagem no Slack por evento (não por pessoa)
    const info: NotificationTypeInfo = NOTIFICATION_TYPES[input.type];

    if (info.slack) {
      await this.slack.postAlert(info.slack, info.app, input);
    }
  }

  // Envia só se a chave ainda não tiver sido usada (lembretes de agendadores que correm várias vezes).
  // Devolve false se já tinha sido enviada.
  async notifyOnce(key: string, input: NotifyInput): Promise<boolean> {
    try {
      const { count } = await this.prisma.notificationOnce.createMany({
        data: [{ key }],
        skipDuplicates: true,
      });

      if (count === 0) {
        return false;
      }
    } catch (error) {
      this.logger.error(
        `Falha ao reservar a chave de envio único ${key}`,
        error instanceof Error ? error.stack : String(error),
      );
      return false;
    }

    await this.notify(input);
    return true;
  }

  // O staff com acesso à área do tipo (ADMIN, super admins e STAFF com a permissão), excepto quem fez a acção
  async notifyStaff(
    input: Omit<NotifyInput, 'userIds'> & { exceptUserId?: string | null },
  ): Promise<void> {
    try {
      const info: NotificationTypeInfo = NOTIFICATION_TYPES[input.type];
      const area: StaffArea | undefined = info.area;
      const userIds = area
        ? await this.access.userIdsWithAccess(
            area,
            AccessLevel.VIEW,
            input.exceptUserId,
          )
        : (
            await this.prisma.user.findMany({
              where: {
                role: { in: [Role.STAFF, Role.ADMIN] },
                ...(input.exceptUserId
                  ? { id: { not: input.exceptUserId } }
                  : {}),
              },
              select: { id: true },
            })
          ).map((user) => user.id);

      await this.notify({ ...input, userIds });
    } catch (error) {
      this.logger.error(
        `Falha ao notificar o staff (${input.type})`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async deliver(input: NotifyInput): Promise<void> {
    const userIds = [...new Set(input.userIds)];

    if (userIds.length === 0) {
      return;
    }

    const app = NOTIFICATION_TYPES[input.type].app;

    // 1. Centro de notificações (sempre, mesmo sem push)
    const notifications = await this.prisma.notification.createManyAndReturn({
      data: userIds.map((userId) => ({
        userId,
        app,
        type: input.type,
        title: input.title,
        body: input.body,
        url: input.url,
        data: input.data as Prisma.InputJsonValue | undefined,
      })),
    });

    // 2. Ecrãs abertos (sino 🔔 actualiza sem recarregar)
    notifications.forEach((notification) =>
      this.live.next({ userId: notification.userId, app, data: notification }),
    );

    // 3. Web Push, respeitando as preferências e o horário de silêncio de cada pessoa
    if (!this.webPush.enabled) {
      return;
    }

    const [settings, subscriptions] = await Promise.all([
      this.prisma.notificationSettings.findMany({
        where: { userId: { in: userIds } },
      }),
      this.prisma.pushSubscription.findMany({
        where: { userId: { in: userIds }, app },
      }),
    ]);

    const settingsByUser = new Map(settings.map((row) => [row.userId, row]));
    const notificationByUser = new Map(
      notifications.map((notification) => [notification.userId, notification]),
    );
    const now = new Date();

    const targets = subscriptions.filter((subscription) => {
      const userSettings = settingsByUser.get(subscription.userId);

      return (
        !userSettings ||
        (!userSettings.mutedTypes.includes(input.type) &&
          !isWithinQuietHours(
            now,
            userSettings.quietHoursStart,
            userSettings.quietHoursEnd,
          ))
      );
    });

    await Promise.all(
      targets.map((subscription) =>
        this.push(
          subscription,
          {
            notificationId:
              notificationByUser.get(subscription.userId)?.id ?? null,
            type: input.type,
            title: input.push?.title ?? input.title,
            body: input.push?.body ?? input.body,
            url: input.url ?? null,
            tag: input.tag ?? null,
          },
          input,
        ),
      ),
    );
  }

  private async push(
    subscription: {
      id: string;
      endpoint: string;
      p256dh: string;
      auth: string;
      failureCount: number;
    },
    payload: PushPayload,
    options: { urgency?: 'normal' | 'high'; tag?: string },
  ): Promise<'ok' | 'gone' | 'error'> {
    const result = await this.webPush.send(subscription, payload, {
      urgency: options.urgency,
      topic: options.tag ? toTopic(options.tag) : undefined,
    });

    if (result === 'ok') {
      await this.prisma.pushSubscription.update({
        where: { id: subscription.id },
        data: { failureCount: 0, lastSuccessAt: new Date() },
      });
    } else if (
      result === 'gone' ||
      subscription.failureCount + 1 >= MAX_PUSH_FAILURES
    ) {
      // O utilizador desinstalou a app, limpou os dados ou retirou a permissão
      await this.prisma.pushSubscription.deleteMany({
        where: { id: subscription.id },
      });
    } else {
      await this.prisma.pushSubscription.update({
        where: { id: subscription.id },
        data: { failureCount: { increment: 1 } },
      });
    }

    return result;
  }

  /*
   * ============================================================
   * CENTRO DE NOTIFICAÇÕES (utilizador)
   * ============================================================
   */

  async list(userId: string, query: NotificationListQueryDto) {
    const where: Prisma.NotificationWhereInput = {
      userId,
      app: query.app,
      ...(query.unread === 'true' ? { readAt: null } : {}),
    };

    const [data, total, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.perPage,
        take: query.perPage,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, app: query.app, readAt: null },
      }),
    ]);

    const totalPages = Math.ceil(total / query.perPage);

    return {
      success: true,
      data,
      unreadCount,
      pagination: {
        page: query.page,
        perPage: query.perPage,
        total,
        totalPages,
        hasNextPage: query.page < totalPages,
        hasPreviousPage: query.page > 1,
      },
    };
  }

  async unreadCount(userId: string, app: NotificationApp) {
    const count = await this.prisma.notification.count({
      where: { userId, app, readAt: null },
    });
    return { success: true, data: { unreadCount: count } };
  }

  async markRead(userId: string, notificationId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });

    if (count === 0) {
      throw new NotFoundException('Notificação não encontrada.');
    }

    return { success: true };
  }

  async markAllRead(userId: string, app: NotificationApp) {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId, app, readAt: null },
      data: { readAt: new Date() },
    });

    return { success: true, data: { marked: count } };
  }

  // Notificações novas do utilizador em tempo real (SSE), para o sino 🔔
  // maxLifetimeMs: a autenticação só é verificada ao abrir a ligação, por isso o controller
  // fecha-a quando o access token expira; o cliente renova a sessão e volta a ligar, e um
  // bloqueio ou perda de acesso passa a valer também para o stream.
  stream(
    userId: string,
    app: NotificationApp,
    maxLifetimeMs?: number,
  ): Observable<MessageEvent> {
    const updates = this.live.pipe(
      filter((event) => event.userId === userId && event.app === app),
      map((event): MessageEvent => ({
        type: 'notification',
        data: event.data as object,
      })),
    );

    const heartbeat = interval(HEARTBEAT_MS).pipe(
      map((): MessageEvent => ({
        type: 'heartbeat',
        data: { at: new Date().toISOString() },
      })),
    );

    const events = merge(updates, heartbeat);
    return maxLifetimeMs === undefined
      ? events
      : events.pipe(takeUntil(timer(maxLifetimeMs)));
  }

  /*
   * ============================================================
   * PREFERÊNCIAS
   * ============================================================
   */

  async getSettings(user: Actor) {
    const settings = await this.prisma.notificationSettings.findUnique({
      where: { userId: user.id },
    });

    return {
      success: true,
      data: {
        mutedTypes: settings?.mutedTypes ?? [],
        quietHoursStart: settings?.quietHoursStart ?? null,
        quietHoursEnd: settings?.quietHoursEnd ?? null,
        // Tipos que este utilizador pode receber, para o ecrã de preferências
        types: Object.entries(NOTIFICATION_TYPES)
          .filter(([, info]: [string, NotificationTypeInfo]) =>
            info.area
              ? hasPermission(user, info.area, AccessLevel.VIEW)
              : info.roles.includes(user.role),
          )
          .map(([type, info]) => ({
            type,
            app: info.app,
            label: info.label,
            description: info.description,
          })),
      },
    };
  }

  async updateSettings(userId: string, dto: UpdateNotificationSettingsDto) {
    const unknown = (dto.mutedTypes ?? []).filter(
      (type) => !isNotificationType(type),
    );

    if (unknown.length > 0) {
      throw new BadRequestException(
        `Tipos de notificação desconhecidos: ${unknown.join(', ')}.`,
      );
    }

    const current = await this.prisma.notificationSettings.findUnique({
      where: { userId },
    });
    const quietHoursStart =
      dto.quietHoursStart !== undefined
        ? dto.quietHoursStart
        : (current?.quietHoursStart ?? null);
    const quietHoursEnd =
      dto.quietHoursEnd !== undefined
        ? dto.quietHoursEnd
        : (current?.quietHoursEnd ?? null);

    if ((quietHoursStart === null) !== (quietHoursEnd === null)) {
      throw new BadRequestException(
        'Indique o início e o fim do horário de silêncio (ou nenhum).',
      );
    }

    const data = {
      mutedTypes: dto.mutedTypes
        ? [...new Set(dto.mutedTypes)]
        : (current?.mutedTypes ?? []),
      quietHoursStart,
      quietHoursEnd,
    };

    const settings = await this.prisma.notificationSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });

    return {
      success: true,
      message: 'Preferências guardadas.',
      data: settings,
    };
  }

  /*
   * ============================================================
   * DISPOSITIVOS (Web Push)
   * ============================================================
   */

  publicKey() {
    return {
      success: true,
      data: {
        enabled: this.webPush.enabled,
        publicKey: this.webPush.publicKey,
      },
    };
  }

  async subscribe(user: Actor, dto: SubscribePushDto) {
    if (dto.app === NotificationApp.ADMIN && !hasStaffAccess(user)) {
      throw new ForbiddenException(
        'Só o staff pode receber notificações do painel.',
      );
    }

    // O mesmo browser pode ter sido usado por outra conta: o endpoint passa para quem está agora
    const data = {
      userId: user.id,
      app: dto.app,
      p256dh: dto.keys.p256dh,
      auth: dto.keys.auth,
      userAgent: dto.userAgent?.slice(0, 300),
      failureCount: 0,
    };

    await this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      create: { endpoint: dto.endpoint, ...data },
      update: data,
    });

    return {
      success: true,
      message: 'Notificações activadas neste dispositivo.',
    };
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
    return {
      success: true,
      message: 'Notificações desactivadas neste dispositivo.',
    };
  }

  // Envia um push de teste para os dispositivos do utilizador (não fica no centro de notificações)
  async sendTest(userId: string, app: NotificationApp) {
    if (!this.webPush.enabled) {
      throw new ServiceUnavailableException(
        'O Web Push não está configurado no servidor.',
      );
    }

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId, app },
    });

    if (subscriptions.length === 0) {
      throw new BadRequestException(
        'Este utilizador não tem nenhum dispositivo registado para notificações.',
      );
    }

    const results = await Promise.all(
      subscriptions.map((subscription) =>
        this.push(
          subscription,
          {
            notificationId: null,
            type: 'TEST',
            title: 'Notificações activas',
            body: 'Vais receber aqui os avisos da CheckCadete.',
            url: null,
            tag: 'test',
          },
          {},
        ),
      ),
    );

    return {
      success: true,
      data: {
        devices: subscriptions.length,
        sent: results.filter((result) => result === 'ok').length,
        removed: results.filter((result) => result === 'gone').length,
        failed: results.filter((result) => result === 'error').length,
      },
    };
  }

  /*
   * ============================================================
   * LIMPEZA
   * ============================================================
   */

  async purgeOld(): Promise<number> {
    const now = Date.now();

    const { count } = await this.prisma.notification.deleteMany({
      where: {
        OR: [
          { readAt: { lt: new Date(now - READ_RETENTION_MS) } },
          { createdAt: { lt: new Date(now - RETENTION_MS) } },
        ],
      },
    });

    // As chaves de envio único só precisam de durar enquanto o lembrete poderia repetir-se
    await this.prisma.notificationOnce.deleteMany({
      where: { createdAt: { lt: new Date(now - RETENTION_MS) } },
    });

    return count;
  }
}

// O "topic" do Web Push só aceita até 32 caracteres [A-Za-z0-9_-]
function toTopic(tag: string): string {
  return tag.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 32);
}
