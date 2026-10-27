import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Cliente da Intra v2 próprio deste módulo. Usa o token da aplicação (client_credentials)
// com as mesmas credenciais do login (INTRA_CLIENT_ID / INTRA_CLIENT_SECRET).

export class WsIntraUnavailableError extends Error { }

export interface IntraLocation {
    id: number;
    begin_at: string;
    end_at: string | null;
    host: string;
    campus_id: number;
    user: { id: number; login: string };
}

const REQUEST_TIMEOUT_MS = 30_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const PAGE_DELAY_MS = 500; // A Intra limita o token da aplicação a ~2 pedidos por segundo
const MAX_ATTEMPTS = 4;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class WsIntraClient {
    private readonly logger = new Logger(WsIntraClient.name);

    private appToken: { value: string; expiresAt: number } | null = null;

    constructor(
        private readonly config: ConfigService,
    ) { }

    // Sessões a decorrer no campus
    getActiveLocations(campusId: number): Promise<IntraLocation[]> {
        return this.getAllPages<IntraLocation>(`/v2/campus/${campusId}/locations`, {
            'filter[active]': 'true',
        });
    }

    // Sessões terminadas no intervalo [from, to]
    getEndedLocations(campusId: number, from: Date, to: Date): Promise<IntraLocation[]> {
        return this.getAllPages<IntraLocation>(`/v2/campus/${campusId}/locations`, {
            'range[end_at]': `${from.toISOString()},${to.toISOString()}`,
        });
    }

    private async getAllPages<T>(path: string, params: Record<string, string>): Promise<T[]> {
        const items: T[] = [];

        for (let page = 1; page <= MAX_PAGES; page++) {
            const response = await this.request(path, {
                ...params,
                'page[size]': String(PAGE_SIZE),
                'page[number]': String(page),
            });

            if (!response.ok) {
                throw new WsIntraUnavailableError(`Intra respondeu ${response.status} em ${path}.`);
            }

            const data = await response.json() as T[];
            items.push(...data);

            if (data.length < PAGE_SIZE) {
                break;
            }

            await sleep(PAGE_DELAY_MS);
        }

        return items;
    }

    private async request(path: string, params: Record<string, string>, attempt = 1): Promise<Response> {
        const baseUrl = this.config.getOrThrow<string>('oauth.baseUrl');
        const url = new URL(path, baseUrl);
        Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

        let response: Response;

        try {
            response = await fetch(url, {
                headers: { Authorization: `Bearer ${await this.getAppToken()}` },
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
        } catch (error) {
            throw new WsIntraUnavailableError(
                `Falha de ligação à Intra: ${error instanceof Error ? error.message : String(error)}`,
            );
        }

        // Token expirado: pede um novo uma vez
        if (attempt === 1 && response.status === 401) {
            this.appToken = null;
            return this.request(path, params, attempt + 1);
        }

        // Limite de pedidos: espera e tenta de novo
        if (attempt < MAX_ATTEMPTS && response.status === 429) {
            const waitSeconds = Math.min(Number(response.headers.get('retry-after')) || attempt, 5);
            await sleep(waitSeconds * 1000);
            return this.request(path, params, attempt + 1);
        }

        return response;
    }

    private async getAppToken(): Promise<string> {
        if (this.appToken && this.appToken.expiresAt > Date.now() + 60_000) {
            return this.appToken.value;
        }

        const oauthUrl = this.config.getOrThrow<string>('oauth.oauthUrl');

        let response: Response;

        try {
            response = await fetch(`${oauthUrl}/token`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'client_credentials',
                    client_id: this.config.getOrThrow<string>('oauth.clientId'),
                    client_secret: this.config.getOrThrow<string>('oauth.clientSecret'),
                }),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
        } catch (error) {
            throw new WsIntraUnavailableError(
                `Falha de ligação à Intra: ${error instanceof Error ? error.message : String(error)}`,
            );
        }

        if (!response.ok) {
            this.logger.error(`Não foi possível obter o token da aplicação na Intra (${response.status}).`);
            throw new WsIntraUnavailableError('Não foi possível autenticar a aplicação na Intra.');
        }

        const token = await response.json() as { access_token: string; expires_in: number };
        this.appToken = {
            value: token.access_token,
            expiresAt: Date.now() + token.expires_in * 1000,
        };

        return token.access_token;
    }
}
