import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { WsTicketsService } from './services/ws-tickets.service';
import { WsLocationsService } from './services/ws-locations.service';
import { WsWorkstationsService } from './services/ws-workstations.service';
import { WsNotificationsService } from './services/ws-notifications.service';
import { WsIntraUnavailableError } from './intra/ws-intra.client';

@Injectable()
export class WorkstationsScheduler {
    private readonly logger = new Logger(WorkstationsScheduler.name);

    private isSyncing = false;

    constructor(
        private readonly tickets: WsTicketsService,
        private readonly locations: WsLocationsService,
        private readonly workstations: WsWorkstationsService,
        private readonly notifier: WsNotificationsService,
    ) { }

    // Ocupação dos postos: lê as sessões da Intra
    @Cron('*/2 * * * *')
    async syncLocations(): Promise<void> {
        if (!this.locations.enabled || this.isSyncing) {
            return;
        }

        this.isSyncing = true;

        try {
            await this.locations.sync();
        } catch (error) {
            // Intra em baixo: tenta outra vez no próximo ciclo, sem stack trace
            if (error instanceof WsIntraUnavailableError) {
                this.logger.warn(`Sessões da Intra não sincronizadas: ${error.message}`);
                return;
            }

            this.logger.error(
                'Erro ao sincronizar as sessões da Intra',
                error instanceof Error ? error.stack : String(error),
            );
        } finally {
            this.isSyncing = false;
        }
    }

    // Postos com sinais de avaria que ninguém reportou
    @Cron(CronExpression.EVERY_30_MINUTES)
    async evaluateSuspects(): Promise<void> {
        if (!this.locations.enabled) {
            return;
        }

        try {
            const count = await this.locations.evaluateSuspects();

            if (count > 0) {
                this.logger.log(`${count} posto(s) novo(s) marcado(s) como suspeito(s).`);
            }
        } catch (error) {
            this.logger.error(
                'Erro ao avaliar postos suspeitos',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }

    // Fotografia horária dos clusters (disponibilidade e ocupação nos relatórios).
    // Ao minuto 5, depois de uma sincronização das sessões.
    @Cron('5 * * * *')
    async snapshot(): Promise<void> {
        try {
            await this.workstations.snapshotClusters();
        } catch (error) {
            this.logger.error(
                'Erro ao guardar a fotografia horária dos clusters',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }

    // Avisa o staff dos tickets sem resposta ou fora do prazo de resolução (SLA)
    @Cron(CronExpression.EVERY_10_MINUTES)
    async checkSla(): Promise<void> {
        try {
            const count = await this.notifier.checkSla();

            if (count > 0) {
                this.logger.log(`${count} aviso(s) de SLA enviado(s).`);
            }
        } catch (error) {
            this.logger.error(
                'Erro ao verificar os prazos (SLA) dos tickets',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }

    // Fecha os tickets resolvidos que quem reportou não confirmou a tempo
    @Cron(CronExpression.EVERY_HOUR)
    async autoClose(): Promise<void> {
        try {
            const count = await this.tickets.autoCloseResolved();

            if (count > 0) {
                this.logger.log(`${count} ticket(s) resolvido(s) fechado(s) automaticamente.`);
            }
        } catch (error) {
            this.logger.error(
                'Erro ao fechar tickets resolvidos',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }

    // Liberta espaço: apaga fotos de tickets fechados há muito tempo, sessões e fotografias antigas
    @Cron(CronExpression.EVERY_DAY_AT_3AM)
    async purge(): Promise<void> {
        try {
            const photos = await this.tickets.purgeOldAttachments();
            const sessions = await this.locations.purgeOldSessions();
            const snapshots = await this.workstations.purgeOldSnapshots();

            if (photos > 0 || sessions > 0 || snapshots > 0) {
                this.logger.log(
                    `Limpeza: ${photos} foto(s), ${sessions} sessão(ões) e ${snapshots} fotografia(s) horária(s) apagada(s).`,
                );
            }
        } catch (error) {
            this.logger.error(
                'Erro na limpeza de fotos e sessões antigas',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }
}
