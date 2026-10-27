import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationsScheduler {
    private readonly logger = new Logger(NotificationsScheduler.name);

    constructor(
        private readonly notifications: NotificationsService,
    ) { }

    // Apaga as notificações lidas há mais de 60 dias e todas as com mais de 180 dias
    @Cron('30 3 * * *')
    async purge(): Promise<void> {
        try {
            const count = await this.notifications.purgeOld();

            if (count > 0) {
                this.logger.log(`${count} notificação(ões) antiga(s) apagada(s).`);
            }
        } catch (error) {
            this.logger.error(
                'Erro ao apagar notificações antigas',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }
}
