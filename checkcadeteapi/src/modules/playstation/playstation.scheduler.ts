import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { PsReservationsService } from './services/ps-reservations.service';
import { PsNotificationsService } from './services/ps-notifications.service';

@Injectable()
export class PlaystationScheduler {
    private readonly logger = new Logger(PlaystationScheduler.name);

    private isRunning = false;

    private isSendingReminders = false;

    constructor(
        private readonly reservations: PsReservationsService,
        private readonly notifier: PsNotificationsService,
    ) { }

    // A cada 5 minutos:
    // 1. cancela as reservas de quem passou a estar impedido (bloqueio, freeze, pace, blackhole,
    //    medida disciplinar) — primeiro, para estas não contarem como falta;
    // 2. marca como falta (NO_SHOW) as reservas não levantadas dentro da tolerância,
    //    libertando a consola para outros cadetes.
    @Cron('*/5 * * * *')
    async maintainReservations(): Promise<void> {
        if (this.isRunning) {
            return;
        }

        this.isRunning = true;

        try {
            const cancelled = await this.reservations.cancelBlockedReservations();

            if (cancelled > 0) {
                this.logger.log(`${cancelled} reserva(s) cancelada(s): cadete(s) impedido(s) de usar a PlayStation.`);
            }

            const count = await this.reservations.markExpiredNoShows();

            if (count > 0) {
                this.logger.log(`${count} reserva(s) marcada(s) como falta (não levantadas).`);
            }
        } catch (error) {
            this.logger.error(
                'Erro ao marcar faltas da PlayStation',
                error instanceof Error ? error.stack : String(error),
            );
        } finally {
            this.isRunning = false;
        }
    }

    // A cada minuto: lembretes das reservas (começa em breve, levantar a consola, sessão a terminar,
    // devolução em atraso) e avisos de fim de medidas disciplinares e de excepções ao acesso.
    // Cada lembrete só é enviado uma vez (NotificationsService.notifyOnce).
    @Cron(CronExpression.EVERY_MINUTE)
    async sendReminders(): Promise<void> {
        if (this.isSendingReminders) {
            return;
        }

        this.isSendingReminders = true;

        try {
            await this.notifier.sendReminders();
        } catch (error) {
            this.logger.error(
                'Erro ao enviar os lembretes da PlayStation',
                error instanceof Error ? error.stack : String(error),
            );
        } finally {
            this.isSendingReminders = false;
        }
    }
}
