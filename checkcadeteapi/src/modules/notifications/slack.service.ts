import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { NotificationApp } from '../../../generated/prisma/enums';

import { context, escape, link, message, section, SlackMessage } from './slack.format';

// Destinos das mensagens. Cada destino pode ter o seu canal (SLACK_<DESTINO>_CHANNEL_ID);
// sem canal próprio, usa o SLACK_DEFAULT_CHANNEL_ID. Um destino novo: acrescentar aqui e na configuração.
export const SLACK_DESTINATIONS = ['staff', 'meals'] as const;
export type SlackDestination = (typeof SLACK_DESTINATIONS)[number];

export interface SlackAlert {
    title: string;
    body: string;
    url?: string; // Caminho relativo no frontend indicado por app
}

// Resposta da Web API do Slack (só os campos usados)
interface SlackResponse {
    ok: boolean;
    error?: string;
    team?: string;
    user?: string;
}

const SLACK_API = 'https://slack.com/api';
const TIMEOUT_MS = 10_000;

// Publica mensagens nos canais do Slack, com o bot da app CheckCadete.
// Só envia (CheckCadete → Slack): não precisa de a API estar acessível a partir da internet.
// Nunca lança erros: uma falha do Slack não pode afectar a acção que originou a mensagem.
@Injectable()
export class SlackService implements OnModuleInit {
    private readonly logger = new Logger(SlackService.name);

    private readonly botToken?: string;
    private readonly channels: Partial<Record<SlackDestination | 'default', string>>;
    private readonly frontendUrls: Record<NotificationApp, string | undefined>;

    constructor(config: ConfigService) {
        this.botToken = config.get<string>('slack.botToken');
        this.channels = config.get('slack.channels') ?? {};
        this.frontendUrls = {
            [NotificationApp.APP]: config.get<string>('app.frontendUrl')?.replace(/\/+$/, ''),
            [NotificationApp.ADMIN]: config.get<string>('app.adminFrontendUrl')?.replace(/\/+$/, ''),
        };
    }

    get enabled(): boolean {
        return Boolean(this.botToken);
    }

    // Confirma o token no arranque e mostra para onde vai cada destino
    async onModuleInit(): Promise<void> {
        if (!this.enabled) {
            this.logger.warn('SLACK_BOT_TOKEN não definido: mensagens no Slack desactivadas.');
            return;
        }

        const result = await this.call('auth.test', {});

        if (!result.ok) {
            return;
        }

        const routes = SLACK_DESTINATIONS
            .map((destination) => `${destination} → ${this.channelFor(destination) ?? 'sem canal'}`)
            .join(', ');

        this.logger.log(`Slack ligado ao workspace "${result.team ?? '?'}" como ${result.user ?? '?'} (${routes}).`);
    }

    // URL absoluto de uma página do painel (ADMIN) ou da app dos cadetes (APP)
    url(app: NotificationApp, path: string): string | null {
        const base = this.frontendUrls[app];
        return base ? `${base}${path.startsWith('/') ? path : `/${path}`}` : null;
    }

    // Mensagem já formatada (ver slack.format.ts)
    async post(destination: SlackDestination, content: SlackMessage): Promise<void> {
        const channel = this.channelFor(destination);

        if (!this.enabled || !channel) {
            return;
        }

        await this.call('chat.postMessage', {
            channel,
            text: content.text,
            blocks: content.blocks,
            unfurl_links: false,
            unfurl_media: false,
        });
    }

    // Uma notificação do centro de notificações, com o mesmo título e texto
    async postAlert(destination: SlackDestination, app: NotificationApp, alert: SlackAlert): Promise<void> {
        const url = alert.url ? this.url(app, alert.url) : null;
        const label = app === NotificationApp.ADMIN ? 'Abrir no painel do CheckCadete →' : 'Abrir na app CheckCadete →';

        await this.post(destination, message(
            `${alert.title}: ${alert.body}`,
            section(`*${escape(alert.title)}*\n${escape(alert.body)}`),
            context(url && link(url, label)),
        ));
    }

    private channelFor(destination: SlackDestination): string | undefined {
        return this.channels[destination] || this.channels.default;
    }

    private async call(method: string, payload: Record<string, unknown>): Promise<SlackResponse> {
        try {
            const response = await fetch(`${SLACK_API}/${method}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${this.botToken}`,
                    'Content-Type': 'application/json; charset=utf-8',
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });

            const result = (await response.json()) as SlackResponse;

            // O Slack responde 200 com ok=false nos erros (ex.: not_in_channel, invalid_auth)
            if (!result.ok) {
                this.logger.error(`Slack ${method} falhou: ${result.error ?? `HTTP ${response.status}`}${this.hint(result.error)}`);
            }

            return result;
        } catch (error) {
            this.logger.error(`Slack ${method} falhou: ${error instanceof Error ? error.message : String(error)}`);
            return { ok: false };
        }
    }

    private hint(error?: string): string {
        switch (error) {
            case 'not_in_channel':
            case 'channel_not_found':
                return ' (convidar o bot para o canal: /invite @CheckCadete)';
            case 'invalid_auth':
            case 'token_revoked':
            case 'account_inactive':
                return ' (verificar SLACK_BOT_TOKEN)';
            case 'restricted_action':
                return ' (o canal não permite que a app publique)';
            case 'invalid_blocks':
                return ' (mensagem mal formada)';
            default:
                return '';
        }
    }
}
