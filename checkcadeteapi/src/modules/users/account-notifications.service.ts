import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { APP_ROUTES } from '../notifications/frontend-routes';

const TIMEZONE = 'Africa/Luanda';
const EXPIRY_LOOKBACK_MS = 24 * 60 * 60 * 1000; // Fins de bloqueio ainda por avisar (ex.: a API esteve parada)

const formatDateTime = (date: Date) =>
    new Intl.DateTimeFormat('pt-PT', {
        timeZone: TIMEZONE,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).format(date);

// Avisos do bloqueio manual da conta (PATCH /users/:id/block e /unblock).
// Um utilizador bloqueado não consegue entrar na API, por isso não lê o sino: o aviso no
// dispositivo tem de ser completo (motivo e duração), ao contrário dos outros assuntos sensíveis.
@Injectable()
export class AccountNotificationsService {
    private readonly logger = new Logger(AccountNotificationsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
    ) { }

    blocked(userId: string): void {
        this.run('blocked', async () => {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { isBlocked: true, blockedUntil: true, blockedReason: true },
            });

            if (!user?.isBlocked) {
                return;
            }

            const duration = user.blockedUntil
                ? `Até ${formatDateTime(user.blockedUntil)}.`
                : 'Por tempo indeterminado.';

            await this.notifications.notify({
                userIds: [userId],
                type: 'ACCOUNT_BLOCK',
                title: '🔒 A tua conta CheckCadete foi bloqueada',
                body: `${duration} Motivo: ${user.blockedReason ?? 'não indicado'}. Para esclarecimentos, fala com o staff.`,
                urgency: 'high',
                tag: 'account-block',
            });
        });
    }

    unblocked(userId: string): void {
        this.run('unblocked', async () => {
            await this.notifications.notify({
                userIds: [userId],
                type: 'ACCOUNT_BLOCK',
                title: '🔓 A tua conta foi desbloqueada',
                body: 'Já podes voltar a usar a CheckCadete.',
                url: APP_ROUTES.home,
                tag: 'account-block',
            });
        });
    }

    // Agendador: bloqueios temporários que terminaram (a conta fica utilizável sem ninguém a desbloquear)
    async notifyExpiredBlocks(now = new Date()): Promise<number> {
        const users = await this.prisma.user.findMany({
            where: {
                isBlocked: true,
                blockedUntil: { lte: now, gt: new Date(now.getTime() - EXPIRY_LOOKBACK_MS) },
            },
            select: { id: true, blockedUntil: true },
        });

        let sent = 0;

        for (const user of users) {
            const notified = await this.notifications.notifyOnce(`account-unblocked:${user.id}:${user.blockedUntil!.getTime()}`, {
                userIds: [user.id],
                type: 'ACCOUNT_BLOCK',
                title: '🔓 O bloqueio da tua conta terminou',
                body: 'Já podes voltar a usar a CheckCadete.',
                url: APP_ROUTES.home,
                tag: 'account-block',
            });

            sent += notified ? 1 : 0;
        }

        return sent;
    }

    private run(name: string, task: () => Promise<void>): void {
        task().catch((error) => this.logger.error(
            `Falha nas notificações da conta (${name})`,
            error instanceof Error ? error.stack : String(error),
        ));
    }
}
