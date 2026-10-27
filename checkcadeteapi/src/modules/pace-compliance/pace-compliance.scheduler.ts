import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { PaceAuditTrigger } from '../../../generated/prisma/enums';

import { PaceEnforcementService } from './pace-enforcement.service';

@Injectable()
export class PaceComplianceScheduler {
    private readonly logger = new Logger(PaceComplianceScheduler.name);

    constructor(
        private readonly enforcement: PaceEnforcementService,
    ) { }

    // A cada hora (minuto 5). Necessário porque, quando o prazo de uma regra passa,
    // nenhum webhook chega: é esta avaliação que aplica as suspensões nesse momento.
    @Cron('5 * * * *')
    async evaluatePace(): Promise<void> {
        if (this.enforcement.isRunning) {
            this.logger.warn('Avaliação do pace anterior ainda em execução. Ignorando esta execução.');
            return;
        }

        try {
            await this.enforcement.evaluateAll(PaceAuditTrigger.CRON);
        } catch (error) {
            this.logger.error(
                'Erro durante a avaliação automática do pace',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }
}
