import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Cliente da Intra v2 próprio deste módulo. Usa o token da aplicação (client_credentials)
// com as mesmas credenciais do login (INTRA_CLIENT_ID / INTRA_CLIENT_SECRET), para não
// depender da sessão do cadete nem alterar o módulo de integração existente.

export class PsIntraUnavailableError extends Error { }

interface IntraProjectUser {
    status: string;
    'validated?': boolean | null;
    project: { id: number; name: string; slug: string };
    cursus_ids: number[];
}

interface IntraScaleTeam {
    id: number;
    begin_at: string;
    filled_at: string | null;
}

// Alguns endpoints da Intra demoram 6–15 s por página (ex.: /v2/cursus/:id/projects)
const REQUEST_TIMEOUT_MS = 30_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const PAGE_DELAY_MS = 500;
const MAX_ATTEMPTS = 4;
const NETWORK_RETRIES = 1; // nova tentativa em timeout/erro de rede
const CURSUS_PROJECTS_CACHE_MS = 12 * 60 * 60 * 1000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class PsIntraClient {
    private readonly logger = new Logger(PsIntraClient.name);

    private appToken: { value: string; expiresAt: number } | null = null;

    // O catálogo de projectos do cursus quase nunca muda e é lento a obter
    private readonly cursusProjectsCache = new Map<number, {
        expiresAt: number;
        data: { slug: string; name: string }[];
    }>();

    constructor(
        private readonly config: ConfigService,
    ) { }

    // Projectos validados no cursus (slugs, ex.: "42cursus-libft")
    async getValidatedProjectSlugs(intraId: number, cursusId: number): Promise<string[]> {
        const projects = await this.getCursusProjectsOfUser(intraId, cursusId);

        return projects
            .filter((project) => project['validated?'] === true)
            .map((project) => project.project.slug);
    }

    // Todos os projectos do cadete no cursus (ajuda o staff a escolher os slugs das órbitas)
    async getProjects(intraId: number, cursusId: number) {
        const projects = await this.getCursusProjectsOfUser(intraId, cursusId);

        return projects.map((project) => ({
            slug: project.project.slug,
            name: project.project.name,
            status: project.status,
            validated: project['validated?'] === true,
        }));
    }

    // Catálogo de projectos do cursus (para o staff escolher os slugs das órbitas)
    async getCursusProjects(cursusId: number) {
        const cached = this.cursusProjectsCache.get(cursusId);

        if (cached && cached.expiresAt > Date.now()) {
            return cached.data;
        }

        const projects = await this.getAllPages<{ id: number; name: string; slug: string }>(
            `/v2/cursus/${cursusId}/projects`,
            {},
        );

        const data = projects
            .map((project) => ({ slug: project.slug, name: project.name }))
            .sort((a, b) => a.name.localeCompare(b.name));

        this.cursusProjectsCache.set(cursusId, { expiresAt: Date.now() + CURSUS_PROJECTS_CACHE_MS, data });

        return data;
    }

    // A Intra ignora filter[cursus] neste endpoint (devolve também a Piscine): filtra-se aqui
    private async getCursusProjectsOfUser(intraId: number, cursusId: number): Promise<IntraProjectUser[]> {
        const projects = await this.getAllPages<IntraProjectUser>(`/v2/users/${intraId}/projects_users`, {});
        return projects.filter((project) => project.cursus_ids.includes(cursusId));
    }

    // Avaliações feitas como avaliador (corrector), já preenchidas, desde "from"
    async countEvaluationsAsCorrector(intraId: number, from: Date, to: Date): Promise<number> {
        const scaleTeams = await this.getAllPages<IntraScaleTeam>(
            `/v2/users/${intraId}/scale_teams/as_corrector`,
            { 'range[begin_at]': `${from.toISOString()},${to.toISOString()}` },
        );

        return scaleTeams.filter((team) => team.filled_at !== null).length;
    }

    async getUserIdByLogin(login: string): Promise<number | null> {
        const response = await this.request(`/v2/users/${encodeURIComponent(login.trim().toLowerCase())}`, {});

        if (response.status === 404) {
            return null;
        }

        const user = await response.json() as { id: number };
        return user.id;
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
                throw new PsIntraUnavailableError(`Intra respondeu ${response.status} em ${path}.`);
            }

            const data = await response.json() as T[];
            items.push(...data);

            if (data.length < PAGE_SIZE) {
                break;
            }

            // A Intra limita o token da aplicação a ~2 pedidos por segundo
            await sleep(PAGE_DELAY_MS);
        }

        return items;
    }

    private async request(
        path: string,
        params: Record<string, string>,
        attempt = 1,
        networkRetriesLeft = NETWORK_RETRIES,
    ): Promise<Response> {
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
            if (networkRetriesLeft > 0) {
                this.logger.warn(`Intra lenta ou sem resposta em ${path}; nova tentativa.`);
                await sleep(1000);
                return this.request(path, params, attempt, networkRetriesLeft - 1);
            }

            throw new PsIntraUnavailableError(
                `Falha de ligação à Intra: ${error instanceof Error ? error.message : String(error)}`,
            );
        }

        // Token expirado: pede um novo uma vez
        if (attempt === 1 && response.status === 401) {
            this.appToken = null;
            return this.request(path, params, attempt + 1, networkRetriesLeft);
        }

        // Limite de pedidos: espera e tenta de novo (até MAX_ATTEMPTS)
        if (attempt < MAX_ATTEMPTS && response.status === 429) {
            const waitSeconds = Math.min(Number(response.headers.get('retry-after')) || attempt, 5);
            await sleep(waitSeconds * 1000);
            return this.request(path, params, attempt + 1, networkRetriesLeft);
        }

        if (response.status >= 500 || response.status === 429 || response.status === 401) {
            throw new PsIntraUnavailableError(`Intra respondeu ${response.status} em ${path}.`);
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
            throw new PsIntraUnavailableError(
                `Falha de ligação à Intra: ${error instanceof Error ? error.message : String(error)}`,
            );
        }

        if (!response.ok) {
            this.logger.error(`Não foi possível obter o token da aplicação na Intra (${response.status}).`);
            throw new PsIntraUnavailableError('Não foi possível autenticar a aplicação na Intra.');
        }

        const token = await response.json() as { access_token: string; expires_in: number };
        this.appToken = {
            value: token.access_token,
            expiresAt: Date.now() + token.expires_in * 1000,
        };

        return token.access_token;
    }
}
