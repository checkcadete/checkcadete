import {
  Injectable,
  Logger,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { VisitFeedbackSyncService } from './visit-feedback-sync.service';
import { PingConnectionError } from '../integrations/42ping/42ping.service';

@Injectable()
export class VisitFeedbackSyncScheduler {

  private readonly logger = new Logger( // Instância do logger
    VisitFeedbackSyncScheduler.name,
  );

  constructor(
    private readonly syncService: VisitFeedbackSyncService,
  ) { }

  @Cron('*/60 * * * *') // 1h
  async syncVisitFeedbacks(): Promise<void> {
    // O estado é partilhado com a sincronização manual (POST /visit-feedback/sync)
    if (this.syncService.isRunning) {
      this.logger.warn(
        'Sincronização anterior ainda está em execução. Ignorando esta execução.',
      );

      return;
    }

    try {
      this.logger.log(
        'Iniciando sincronização de feedbacks do 42Ping...',
      );

      const result =
        await this.syncService.syncPending();

      this.logger.log(
        `Sincronização concluída: encontrados=${result.found}, ` +
        `sincronizados=${result.synced}, ` +
        `falhados=${result.failed}`,
      );
    } catch (error) {
      // Falha de rede: o motivo já vem na mensagem, o stack trace não acrescenta nada
      if (error instanceof PingConnectionError) {
        this.logger.warn(error.message);

        return;
      }

      this.logger.error(
        'Erro durante a sincronização de feedbacks do 42Ping',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}