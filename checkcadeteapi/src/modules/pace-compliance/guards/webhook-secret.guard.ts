import {
    CanActivate,
    ExecutionContext,
    Injectable,
    Logger,
    ServiceUnavailableException,
    SetMetadata,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'crypto';
import type { Request } from 'express';

import { WEBHOOK_SECRET_HEADER } from '../pace-compliance.constants';

const WEBHOOK_SECRET_CONFIG_KEY = 'webhookSecretConfigKey';

// Indica qual a chave de configuração com o secret esperado (ex.: 'pace.paceWebhookSecret')
export const WebhookSecret = (configKey: string) =>
    SetMetadata(WEBHOOK_SECRET_CONFIG_KEY, configKey);

// Compara via hash para que a comparação demore o mesmo tempo, seja qual for o tamanho recebido
function safeEqual(received: string, expected: string): boolean {
    const receivedHash = createHash('sha256').update(received).digest();
    const expectedHash = createHash('sha256').update(expected).digest();
    return timingSafeEqual(receivedHash, expectedHash);
}

@Injectable()
export class WebhookSecretGuard implements CanActivate {
    private readonly logger = new Logger(WebhookSecretGuard.name);

    constructor(
        private readonly reflector: Reflector,
        private readonly config: ConfigService,
    ) { }

    canActivate(context: ExecutionContext): boolean {
        const configKey = this.reflector.getAllAndOverride<string>(
            WEBHOOK_SECRET_CONFIG_KEY,
            [context.getHandler(), context.getClass()],
        );

        const expected = configKey ? this.config.get<string>(configKey) : undefined;

        if (!expected) {
            this.logger.error(`Webhook recebido sem secret configurado (${configKey}).`);
            throw new ServiceUnavailableException('Webhook não configurado.');
        }

        const request = context.switchToHttp().getRequest<Request>();
        const received = request.headers[WEBHOOK_SECRET_HEADER];

        if (typeof received !== 'string' || !safeEqual(received, expected)) {
            this.logger.warn(`Webhook rejeitado: X-Secret inválido (${request.ip}).`);
            throw new UnauthorizedException();
        }

        return true;
    }
}
