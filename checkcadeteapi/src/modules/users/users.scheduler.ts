import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { AccountNotificationsService } from './account-notifications.service';

@Injectable()
export class UsersScheduler {
    private readonly logger = new Logger(UsersScheduler.name);

    constructor(
        private readonly accountNotifications: AccountNotificationsService,
    ) { }

    // Avisa quem tinha um bloqueio temporário que já terminou
    @Cron(CronExpression.EVERY_5_MINUTES)
    async notifyExpiredBlocks(): Promise<void> {
        try {
            const count = await this.accountNotifications.notifyExpiredBlocks();

            if (count > 0) {
                this.logger.log(`${count} aviso(s) de fim de bloqueio enviado(s).`);
            }
        } catch (error) {
            this.logger.error(
                'Erro ao avisar os fins de bloqueio',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }
}
