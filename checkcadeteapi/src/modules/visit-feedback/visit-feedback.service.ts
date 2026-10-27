import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { VisitFeedbackQueryDto } from './dto/visit-feedback-query.dto';
import { VisitFeedbackSummaryQueryDto } from './dto/visit-feedback-summary-query.dto';
import { VisitFeedbackFilterDto } from './dto/visit-feedback-filter.dto';
import {
    AREAS_INTERESSE,
    DURACOES,
    NIVEIS_URGENCIA,
    OBJECTIVOS_PARCERIA,
    PRAZOS,
    SETORES,
    SIM_NAO_TALVEZ,
    TIPOS_COLABORACAO,
} from './visit-feedback.constants';

const RATING_FIELDS = [
    'notaGeral',
    'notaInstalacoes',
    'notaEquipamentos',
    'notaAmbiente',
    'notaMetodologia',
    'notaOrganizacao',
    'notaReceptividade',
    'notaApresentacao',
    'notaConhecimento',
    'notaProfissionalismo',
    'notaAutonomia',
] as const;

type RatingField = (typeof RATING_FIELDS)[number];

const INFRA_FIELDS: RatingField[] = [
    'notaInstalacoes',
    'notaEquipamentos',
    'notaAmbiente',
    'notaMetodologia',
    'notaOrganizacao',
];

const TEAM_FIELDS: RatingField[] = [
    'notaReceptividade',
    'notaApresentacao',
    'notaConhecimento',
    'notaProfissionalismo',
    'notaAutonomia',
];

export interface ValueCount {
    value: string;
    count: number;
}

function average(values: number[]): number | null {
    if (values.length === 0) {
        return null;
    }

    return Number(
        (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2),
    );
}

function npsOf(scores: number[]) {
    const promotores = scores.filter((score) => score >= 9).length;
    const neutros = scores.filter((score) => score >= 7 && score <= 8).length;
    const detratores = scores.filter((score) => score <= 6).length;

    return {
        score: scores.length
            ? Math.round(((promotores - detratores) / scores.length) * 100)
            : null,
        promotores,
        neutros,
        detratores,
    };
}

/**
 * Conta as ocorrências de cada valor. Inclui todos os valores conhecidos (mesmo com 0)
 * e também valores desconhecidos que existam nos dados, para que nenhuma resposta fique de fora.
 */
function countValues(
    values: (string | null | undefined)[],
    known: readonly string[],
): ValueCount[] {
    const counts = new Map<string, number>(known.map((value) => [value, 0]));

    for (const value of values) {
        if (value === null || value === undefined || value === '') {
            continue;
        }

        counts.set(value, (counts.get(value) ?? 0) + 1);
    }

    return Array.from(counts.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count);
}

function distribution(values: number[], min: number, max: number): Record<string, number> {
    const result: Record<string, number> = {};

    for (let score = min; score <= max; score++) {
        result[String(score)] = 0;
    }

    for (const value of values) {
        result[String(value)] = (result[String(value)] ?? 0) + 1;
    }

    return result;
}

// Valores iniciados por estes caracteres podem ser interpretados como fórmulas pelo Excel
function csvCell(value: unknown): string {
    if (value === null || value === undefined) {
        return '';
    }

    let text: string;

    if (value instanceof Date) {
        text = value.toISOString();
    } else if (Array.isArray(value)) {
        text = value.join(', ');
    } else if (typeof value === 'boolean') {
        text = value ? 'sim' : 'nao';
    } else if (typeof value === 'string' || typeof value === 'number') {
        text = String(value);
    } else {
        text = JSON.stringify(value);
    }

    if (/^[=@\t\r]/.test(text) || /^[+-][^\d\s]/.test(text)) {
        text = `'${text}`;
    }

    if (/[";\n\r]/.test(text)) {
        text = `"${text.replace(/"/g, '""')}"`;
    }

    return text;
}

@Injectable()
export class VisitFeedbackService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    async findAll(query: VisitFeedbackQueryDto) {
        const {
            page = 1,
            perPage = 20,
            sortBy = 'submittedAt',
            sortOrder = 'desc',
        } = query;

        const where = this.buildWhere(query);

        const skip = (page - 1) * perPage;

        const [data, total] = await Promise.all([
            this.prisma.visitFeedback.findMany({
                where,
                orderBy: [
                    { [sortBy]: sortOrder },
                    { id: 'asc' }, // Ordem estável entre páginas
                ],
                skip,
                take: perPage,

                select: {
                    id: true,
                    inviteId: true,
                    managedEventId: true,
                    participantId: true,
                    submittedAt: true,

                    nomeEmpresa: true,
                    setor: true,
                    nomeRepresentante: true,
                    cargo: true,
                    email: true,
                    telefone: true,
                    dataVisita: true,
                    duracaoVisita: true,
                    numeroParticipantes: true,

                    nivelUrgencia: true,

                    notaGeral: true,
                    recomendacaoNps: true,

                    interessadoParceria: true,
                    prazoInicio: true,
                    numeroVagas: true,
                    aceitaSeguimento: true,
                    autorizaDivulgacao: true,

                    managedEvent: {
                        select: {
                            id: true,
                            name: true,
                            date: true,
                        },
                    },
                },
            }),

            this.prisma.visitFeedback.count({
                where,
            }),
        ]);

        const totalPages = Math.ceil(total / perPage);

        return {
            data,
            pagination: {
                page,
                perPage,
                total,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        };
    }

    async findOne(id: string) {
        const feedback = await this.prisma.visitFeedback.findUnique({
            where: {
                id,
            },
            include: {
                managedEvent: {
                    select: {
                        id: true,
                        name: true,
                        type: true,
                        date: true,
                        location: true,
                        organizer: true,
                    },
                },
                managedEventParticipant: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        phone: true,
                        institution: true,
                        role: true,
                        category: true,
                    },
                },
                invite: {
                    select: {
                        id: true,
                        externalInviteId: true,
                        sentAt: true,
                        expiresAt: true,
                        usedAt: true,
                    },
                },
            },
        });

        if (!feedback) {
            throw new NotFoundException(
                'Avaliação de visita não encontrada.',
            );
        }

        return feedback;
    }

    async remove(id: string): Promise<void> {
        const feedback = await this.prisma.visitFeedback.findUnique({
            where: {
                id,
            },
            select: {
                id: true,
            },
        });

        if (!feedback) {
            throw new NotFoundException(
                'Avaliação de visita não encontrada.',
            );
        }

        await this.prisma.visitFeedback.delete({
            where: {
                id,
            },
        });
    }

    async getSummary(
        query: VisitFeedbackSummaryQueryDto,
    ) {
        const where = this.buildWhere(query);

        const [feedbacks, invites] = await Promise.all([
            this.prisma.visitFeedback.findMany({
                where,
                select: {
                    submittedAt: true,
                    managedEventId: true,

                    setor: true,
                    duracaoVisita: true,
                    numeroParticipantes: true,

                    areasInteresse: true,
                    objectivosParceria: true,
                    nivelUrgencia: true,

                    notaGeral: true,
                    notaInstalacoes: true,
                    notaEquipamentos: true,
                    notaAmbiente: true,
                    notaMetodologia: true,
                    notaOrganizacao: true,
                    conheciaMetodologia: true,

                    notaReceptividade: true,
                    notaApresentacao: true,
                    notaConhecimento: true,
                    notaProfissionalismo: true,
                    notaAutonomia: true,

                    interessadoParceria: true,
                    tiposColaboracao: true,
                    prazoInicio: true,
                    numeroVagas: true,
                    aceitaSeguimento: true,

                    recomendacaoNps: true,
                    autorizaDivulgacao: true,

                    managedEvent: {
                        select: {
                            name: true,
                            date: true,
                        },
                    },
                },
            }),

            this.getInviteStats(query.managedEventId),
        ]);

        const total = feedbacks.length;

        const averages = Object.fromEntries(
            RATING_FIELDS.map((field) => [
                field,
                average(feedbacks.map((feedback) => feedback[field])),
            ]),
        ) as Record<RatingField, number | null>;

        const ratingDistribution = Object.fromEntries(
            RATING_FIELDS.map((field) => [
                field,
                distribution(feedbacks.map((feedback) => feedback[field]), 1, 5),
            ]),
        ) as Record<RatingField, Record<string, number>>;

        const groupAverage = (fields: RatingField[]) =>
            average(
                feedbacks.flatMap((feedback) =>
                    fields.map((field) => feedback[field]),
                ),
            );

        const npsScores = feedbacks.map((feedback) => feedback.recomendacaoNps);

        const partnership = {
            sim: feedbacks.filter((f) => f.interessadoParceria === 'sim').length,
            nao: feedbacks.filter((f) => f.interessadoParceria === 'nao').length,
            talvez: feedbacks.filter((f) => f.interessadoParceria === 'talvez').length,
        };

        // Potenciais parceiros com quem a 42 pode avançar de imediato
        const leads = feedbacks.filter(
            (f) =>
                f.interessadoParceria !== 'nao' &&
                f.aceitaSeguimento,
        ).length;

        const byEventMap = new Map<
            string,
            {
                managedEventId: string | null;
                eventName: string | null;
                eventDate: Date | null;
                notas: number[];
                nps: number[];
            }
        >();

        const timelineMap = new Map<string, { notas: number[]; nps: number[] }>();

        for (const feedback of feedbacks) {
            const eventKey = feedback.managedEventId ?? '__sem_evento__';
            const eventEntry = byEventMap.get(eventKey) ?? {
                managedEventId: feedback.managedEventId,
                eventName: feedback.managedEvent?.name ?? null,
                eventDate: feedback.managedEvent?.date ?? null,
                notas: [],
                nps: [],
            };
            eventEntry.notas.push(feedback.notaGeral);
            eventEntry.nps.push(feedback.recomendacaoNps);
            byEventMap.set(eventKey, eventEntry);

            const month = feedback.submittedAt.toISOString().slice(0, 7);
            const monthEntry = timelineMap.get(month) ?? { notas: [], nps: [] };
            monthEntry.notas.push(feedback.notaGeral);
            monthEntry.nps.push(feedback.recomendacaoNps);
            timelineMap.set(month, monthEntry);
        }

        const byEvent = Array.from(byEventMap.values())
            .map((entry) => ({
                managedEventId: entry.managedEventId,
                eventName: entry.eventName,
                eventDate: entry.eventDate,
                total: entry.notas.length,
                notaGeral: average(entry.notas),
                nps: npsOf(entry.nps).score,
            }))
            .sort((a, b) => b.total - a.total);

        const timeline = Array.from(timelineMap.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([month, entry]) => ({
                month,
                total: entry.notas.length,
                notaGeral: average(entry.notas),
                nps: npsOf(entry.nps).score,
            }));

        return {
            total,

            averages,

            groupAverages: {
                infraestrutura: groupAverage(INFRA_FIELDS),
                equipa: groupAverage(TEAM_FIELDS),
            },

            ratingDistribution,

            nps: {
                ...npsOf(npsScores),
                distribution: distribution(npsScores, 0, 10),
            },

            partnership,

            followUp: {
                leads,
                aceitaSeguimento: feedbacks.filter((f) => f.aceitaSeguimento).length,
                autorizaDivulgacao: feedbacks.filter((f) => f.autorizaDivulgacao).length,
            },

            totals: {
                numeroParticipantes: feedbacks.reduce(
                    (sum, f) => sum + f.numeroParticipantes,
                    0,
                ),
                numeroVagas: feedbacks.reduce(
                    (sum, f) => sum + (f.numeroVagas ?? 0),
                    0,
                ),
            },

            sectors: countValues(
                feedbacks.map((f) => f.setor),
                SETORES,
            ).map(({ value, count }) => ({ sector: value, count })),

            distributions: {
                areasInteresse: countValues(
                    feedbacks.flatMap((f) => f.areasInteresse),
                    AREAS_INTERESSE,
                ),
                objectivosParceria: countValues(
                    feedbacks.flatMap((f) => f.objectivosParceria),
                    OBJECTIVOS_PARCERIA,
                ),
                tiposColaboracao: countValues(
                    feedbacks.flatMap((f) => f.tiposColaboracao),
                    TIPOS_COLABORACAO,
                ),
                nivelUrgencia: countValues(
                    feedbacks.map((f) => f.nivelUrgencia),
                    NIVEIS_URGENCIA,
                ),
                prazoInicio: countValues(
                    feedbacks.map((f) => f.prazoInicio),
                    PRAZOS,
                ),
                duracaoVisita: countValues(
                    feedbacks.map((f) => f.duracaoVisita),
                    DURACOES,
                ),
                conheciaMetodologia: countValues(
                    feedbacks.map((f) => f.conheciaMetodologia),
                    SIM_NAO_TALVEZ,
                ),
            },

            byEvent,

            timeline,

            invites,
        };
    }

    /**
     * Exporta todas as avaliações que correspondem aos filtros, com todos os campos,
     * em CSV (separador ";" e BOM UTF-8 para abrir correctamente no Excel).
     */
    async exportCsv(filters: VisitFeedbackFilterDto): Promise<string> {
        const feedbacks = await this.prisma.visitFeedback.findMany({
            where: this.buildWhere(filters),
            orderBy: [
                { submittedAt: 'asc' },
                { id: 'asc' },
            ],
            include: {
                managedEvent: {
                    select: {
                        name: true,
                        date: true,
                    },
                },
            },
        });

        const columns: [string, (f: (typeof feedbacks)[number]) => unknown][] = [
            ['ID', (f) => f.id],
            ['Submetido em', (f) => f.submittedAt],
            ['Evento', (f) => f.managedEvent?.name],
            ['Data do evento', (f) => f.managedEvent?.date],
            ['ID do evento', (f) => f.managedEventId],
            ['ID do participante', (f) => f.participantId],

            ['Empresa', (f) => f.nomeEmpresa],
            ['Sector', (f) => f.setor],
            ['Representante', (f) => f.nomeRepresentante],
            ['Cargo', (f) => f.cargo],
            ['Email', (f) => f.email],
            ['Telefone', (f) => f.telefone],
            ['Data da visita', (f) => f.dataVisita],
            ['Duração da visita', (f) => f.duracaoVisita],
            ['Número de participantes', (f) => f.numeroParticipantes],

            ['Áreas de interesse', (f) => f.areasInteresse],
            ['Objectivos de parceria', (f) => f.objectivosParceria],
            ['Perfil procurado', (f) => f.perfilProcurado],
            ['Nível de urgência', (f) => f.nivelUrgencia],

            ['Nota instalações', (f) => f.notaInstalacoes],
            ['Nota equipamentos', (f) => f.notaEquipamentos],
            ['Nota ambiente', (f) => f.notaAmbiente],
            ['Nota metodologia', (f) => f.notaMetodologia],
            ['Nota organização', (f) => f.notaOrganizacao],
            ['Conhecia a metodologia', (f) => f.conheciaMetodologia],
            ['Comentário infraestrutura', (f) => f.comentarioInfra],

            ['Nota receptividade', (f) => f.notaReceptividade],
            ['Nota apresentação', (f) => f.notaApresentacao],
            ['Nota conhecimento', (f) => f.notaConhecimento],
            ['Nota profissionalismo', (f) => f.notaProfissionalismo],
            ['Nota autonomia', (f) => f.notaAutonomia],
            ['Destaque positivo', (f) => f.destaquePositivo],

            ['Interessado em parceria', (f) => f.interessadoParceria],
            ['Tipos de colaboração', (f) => f.tiposColaboracao],
            ['Prazo de início', (f) => f.prazoInicio],
            ['Número de vagas', (f) => f.numeroVagas],
            ['Aceita seguimento', (f) => f.aceitaSeguimento],
            ['Observações parceria', (f) => f.observacoesParceria],

            ['Nota geral', (f) => f.notaGeral],
            ['Recomendação (NPS 0-10)', (f) => f.recomendacaoNps],
            ['Pontos fortes', (f) => f.pontosFortes],
            ['Sugestões de melhoria', (f) => f.sugestoesMelhoria],
            ['Autoriza divulgação', (f) => f.autorizaDivulgacao],
        ];

        const lines = [
            columns.map(([header]) => csvCell(header)).join(';'),
            ...feedbacks.map((feedback) =>
                columns.map(([, getter]) => csvCell(getter(feedback))).join(';'),
            ),
        ];

        // BOM UTF-8 para o Excel reconhecer a acentuação
        const bom = String.fromCharCode(0xfeff);

        return `${bom}${lines.join('\r\n')}\r\n`;
    }

    private buildWhere(
        filters: VisitFeedbackFilterDto,
    ): Prisma.VisitFeedbackWhereInput {
        const submittedAt: Prisma.DateTimeFilter = {};

        if (filters.from) {
            submittedAt.gte = new Date(filters.from);
        }

        if (filters.to) {
            // Uma data sem hora (AAAA-MM-DD) inclui o dia inteiro
            submittedAt.lte = /^\d{4}-\d{2}-\d{2}$/.test(filters.to)
                ? new Date(`${filters.to}T23:59:59.999Z`)
                : new Date(filters.to);
        }

        const npsFilter: Record<string, Prisma.IntFilter> = {
            promotor: { gte: 9 },
            neutro: { gte: 7, lte: 8 },
            detrator: { lte: 6 },
        };

        const search = filters.search?.trim();

        return {
            ...(filters.managedEventId && { managedEventId: filters.managedEventId }),
            ...(filters.participantId && { participantId: filters.participantId }),
            ...(filters.setor && { setor: filters.setor }),
            ...(filters.interessadoParceria && { interessadoParceria: filters.interessadoParceria }),
            ...(filters.nivelUrgencia && { nivelUrgencia: filters.nivelUrgencia }),
            ...(filters.prazoInicio && { prazoInicio: filters.prazoInicio }),
            ...(filters.aceitaSeguimento !== undefined && { aceitaSeguimento: filters.aceitaSeguimento }),
            ...(filters.autorizaDivulgacao !== undefined && { autorizaDivulgacao: filters.autorizaDivulgacao }),
            ...(filters.npsCategoria && { recomendacaoNps: npsFilter[filters.npsCategoria] }),
            ...((filters.from || filters.to) && { submittedAt }),
            ...(search && {
                OR: [
                    { nomeEmpresa: { contains: search, mode: 'insensitive' } },
                    { nomeRepresentante: { contains: search, mode: 'insensitive' } },
                    { email: { contains: search, mode: 'insensitive' } },
                    { cargo: { contains: search, mode: 'insensitive' } },
                ],
            }),
        };
    }

    /**
     * Taxa de resposta aos convites (global ou de um evento).
     * Não depende dos restantes filtros, que se aplicam apenas às respostas.
     */
    private async getInviteStats(managedEventId?: string) {
        const now = new Date();
        const base: Prisma.VisitFeedbackInviteWhereInput = managedEventId
            ? { managedEventId }
            : {};

        const answeredFilter: Prisma.VisitFeedbackInviteWhereInput = {
            OR: [
                { usedAt: { not: null } },
                { visitFeedback: { isNot: null } },
            ],
        };

        const notAnswered: Prisma.VisitFeedbackInviteWhereInput = {
            usedAt: null,
            visitFeedback: { is: null },
        };

        const [sent, answered, pending, expired] = await Promise.all([
            this.prisma.visitFeedbackInvite.count({ where: base }),
            this.prisma.visitFeedbackInvite.count({ where: { ...base, ...answeredFilter } }),
            this.prisma.visitFeedbackInvite.count({
                where: { ...base, ...notAnswered, expiresAt: { gt: now } },
            }),
            this.prisma.visitFeedbackInvite.count({
                where: { ...base, ...notAnswered, expiresAt: { lte: now } },
            }),
        ]);

        return {
            sent,
            answered,
            pending,
            expired,
            responseRate: sent ? Number(((answered / sent) * 100).toFixed(2)) : null,
        };
    }
}
