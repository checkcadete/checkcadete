import {
    BadGatewayException,
    ConflictException,
    HttpException,
    Injectable,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface CreateFeedbackInviteInput {
    participantId: string;
    managedEventId: string;

    name: string;
    email: string;
    phone?: string | null;
    institution?: string | null;
    role?: string | null;

    eventName: string;
    eventDate: string;

    reenviar?: boolean;
}

export interface PendingVisitFeedback {
    id: string;
    invite_id: string;
    participant_id: string | null;
    managed_event_id: string | null;
    submitted_at: string;

    nome_empresa: string;
    setor: string;
    nome_representante: string;
    cargo: string;
    email: string;
    telefone: string;
    data_visita: string;
    duracao_visita: string;
    numero_participantes: number;

    areas_interesse: string[];
    objectivos_parceria: string[];
    perfil_procurado: string | null;
    nivel_urgencia: string;

    nota_instalacoes: number;
    nota_equipamentos: number;
    nota_ambiente: number;
    nota_metodologia: number;
    nota_organizacao: number;
    conhecia_metodologia: string;
    comentario_infra: string | null;

    nota_receptividade: number;
    nota_apresentacao: number;
    nota_conhecimento: number;
    nota_profissionalismo: number;
    nota_autonomia: number;
    destaque_positivo: string | null;

    interessado_parceria: string;
    tipos_colaboracao: string[];
    prazo_inicio: string | null;
    numero_vagas: number | null;
    aceita_seguimento: boolean;
    observacoes_parceria: string | null;

    nota_geral: number;
    recomendacao_nps: number;
    pontos_fortes: string | null;
    sugestoes_melhoria: string | null;
    autoriza_divulgacao: boolean;

    created_at: string;
    synced_at: string | null;
}

export interface FeedbackInviteStatus {
    participant_id: string;
    sent_at: string;
    expires_at: string;
    used_at: string | null;
}

export interface PendingVisitFeedbackResponse {
    data: PendingVisitFeedback[];
}

export interface SyncVisitFeedbackResponse {
    id: string;
    syncedAt: string;
}

export interface CreateFeedbackInviteResponse {
    id: string;
    participantId: string;
    email: string;
    sentAt: string;
    expiresAt: string;
    url: string;
}

/**
 * Erro lançado quando não é possível estabelecer ligação com o 42Ping
 * (ligação recusada, DNS, timeout, etc.), ou seja, antes de existir resposta HTTP.
 */
export class PingConnectionError extends Error {
    constructor(
        readonly url: string,
        readonly reason: string,
        options?: { cause?: unknown },
    ) {
        super(`Não foi possível ligar ao 42Ping (${url}): ${reason}`, options);
        this.name = PingConnectionError.name;
    }
}

function describeFetchFailure(error: unknown): string {
    if (!(error instanceof Error)) {
        return String(error);
    }

    const cause = error.cause;

    if (!(cause instanceof Error)) {
        return error.message;
    }

    const code = (cause as NodeJS.ErrnoException).code;

    // Quando o host resolve para vários endereços (ex.: localhost -> ::1 e 127.0.0.1),
    // o Node agrega as falhas de cada tentativa num AggregateError.
    if (cause instanceof AggregateError && cause.errors.length > 0) {
        const attempts = cause.errors
            .map((e: Error) => e.message)
            .join('; ');

        return code ? `${code} (${attempts})` : attempts;
    }

    if (code && !cause.message.includes(code)) {
        return `${code} - ${cause.message}`;
    }

    return cause.message || code || error.message;
}

// Tempo máximo de espera por uma resposta do 42Ping, para não bloquear pedidos nem o scheduler.
const PING_REQUEST_TIMEOUT_MS = 15_000;

@Injectable()
export class PingService {
    private readonly apiUrl: string;
    private readonly syncSecret: string;

    constructor(private readonly configService: ConfigService) {
        this.apiUrl =
            this.configService.get<string>('PING_API_URL')?.replace(/\/$/, '') ?? '';

        this.syncSecret =
            this.configService.get<string>('PING_SYNC_SECRET') ?? '';
    }

    async createFeedbackInvite(
        input: CreateFeedbackInviteInput,
    ): Promise<CreateFeedbackInviteResponse> {
        this.ensureConfigured();

        try {
            const response = await this.request(
                `${this.apiUrl}/api/internal/feedback-invites`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${this.syncSecret}`,
                    },
                    body: JSON.stringify(input),
                },
            );

            const data = (await response.json().catch(() => null)) as
                | (Partial<CreateFeedbackInviteResponse> & { message?: string })
                | null;

            if (!response.ok) {
                console.error(`Erro ao criar convite de feedback no 42Ping: ${response.status} - ${response.statusText}`, data);

                // 409 é uma regra de negócio (já respondeu / convite pendente), não uma falha do 42Ping
                if (response.status === 409) {
                    throw new ConflictException(
                        data?.message ?? 'Não foi possível criar o convite.',
                    );
                }

                throw new BadGatewayException(
                    data?.message ?? 'Erro ao comunicar com o 42Ping.',
                );
            }

            return data as CreateFeedbackInviteResponse;
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }

            throw new ServiceUnavailableException(
                'Não foi possível comunicar com o 42Ping.',
            );
        }
    }

    private ensureConfigured(): void {
        if (!this.apiUrl || !this.syncSecret) {
            throw new ServiceUnavailableException(
                'Integração com 42Ping não está configurada.',
            );
        }
    }

    private async request(url: string, init: RequestInit): Promise<Response> {
        try {
            return await fetch(url, {
                ...init,
                signal: AbortSignal.timeout(PING_REQUEST_TIMEOUT_MS),
            });
        } catch (error) {
            throw new PingConnectionError(url, describeFetchFailure(error), {
                cause: error,
            });
        }
    }

    async getPendingVisitFeedbacks(
        options: { limit?: number; offset?: number } = {},
    ): Promise<PendingVisitFeedback[]> {
        this.ensureConfigured();

        const params = new URLSearchParams({
            limit: String(options.limit ?? 50),
            offset: String(options.offset ?? 0),
        });

        const response = await this.request(
            `${this.apiUrl}/api/internal/visit-feedbacks/pending?${params.toString()}`,
            {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${this.syncSecret}`,
                },
                cache: 'no-store',
            },
        );

        if (!response.ok) {
            const body = await response.text();

            throw new Error(
                `Erro ao obter feedbacks pendentes do 42Ping: ${response.status} ${body}`,
            );
        }

        const data =
            (await response.json()) as PendingVisitFeedbackResponse;

        return data.data;
    }

    async markVisitFeedbackAsSynced(
        feedbackId: string,
    ): Promise<SyncVisitFeedbackResponse> {
        this.ensureConfigured();

        const response = await this.request(
            `${this.apiUrl}/api/internal/visit-feedbacks/${encodeURIComponent(feedbackId)}/sync`,
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${this.syncSecret}`,
                },
            },
        );

        if (!response.ok) {
            const body = await response.text();

            throw new Error(
                `Erro ao confirmar sincronização do feedback ${feedbackId}: ${response.status} ${body}`,
            );
        }

        return (await response.json()) as SyncVisitFeedbackResponse;
    }
}