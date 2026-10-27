import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import webpush, { WebPushError } from 'web-push';

export interface PushTarget {
    endpoint: string;
    p256dh: string;
    auth: string;
}

// O que o service worker do frontend recebe (ver o guia de frontend)
export interface PushPayload {
    notificationId: string | null; // null = notificação de teste (não fica no centro de notificações)
    type: string;
    title: string;
    body: string;
    url: string | null;
    tag: string | null; // Notificações com a mesma tag substituem-se (ex.: o mesmo ticket)
}

// gone = o browser cancelou a subscrição (apagá-la); error = falha temporária
export type PushResult = 'ok' | 'gone' | 'error';

const TTL_SECONDS = 24 * 60 * 60; // Um aviso com mais de um dia já não interessa

// Envio de Web Push com chaves VAPID (sem Firebase nem serviços externos)
@Injectable()
export class WebPushService implements OnModuleInit {
    private readonly logger = new Logger(WebPushService.name);

    private configured = false;

    constructor(
        private readonly config: ConfigService,
    ) { }

    onModuleInit(): void {
        const publicKey = this.config.get<string>('notifications.vapidPublicKey');
        const privateKey = this.config.get<string>('notifications.vapidPrivateKey');

        if (!publicKey || !privateKey) {
            this.logger.warn('VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY não definidas: Web Push desactivado.');
            return;
        }

        try {
            webpush.setVapidDetails(
                this.config.getOrThrow<string>('notifications.vapidSubject'),
                publicKey,
                privateKey,
            );
            this.configured = true;
        } catch (error) {
            this.logger.error(`Chaves VAPID inválidas: Web Push desactivado. ${String(error)}`);
        }
    }

    get enabled(): boolean {
        return this.configured;
    }

    get publicKey(): string | null {
        return this.configured ? this.config.get<string>('notifications.vapidPublicKey') ?? null : null;
    }

    async send(
        target: PushTarget,
        payload: PushPayload,
        options: { urgency?: 'normal' | 'high'; topic?: string } = {},
    ): Promise<PushResult> {
        if (!this.configured) {
            return 'error';
        }

        try {
            await webpush.sendNotification(
                { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
                JSON.stringify(payload),
                {
                    TTL: TTL_SECONDS,
                    urgency: options.urgency ?? 'normal',
                    // O serviço de push guarda só a última mensagem de cada tópico enquanto o dispositivo está offline
                    ...(options.topic ? { topic: options.topic } : {}),
                },
            );

            return 'ok';
        } catch (error) {
            if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
                return 'gone';
            }

            this.logger.warn(
                `Falha no envio de push (${error instanceof WebPushError ? error.statusCode : 'rede'}): ${
                    error instanceof Error ? error.message : String(error)
                }`,
            );

            return 'error';
        }
    }
}
