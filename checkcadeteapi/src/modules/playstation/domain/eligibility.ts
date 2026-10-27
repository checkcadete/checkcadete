// Critérios de acesso à PlayStation (Art. 3.º): função pura, sem base de dados nem Intra.

export type EligibilityCriterionId =
    | 'a_cadet'
    | 'b_orbit'
    | 'c_pace'
    | 'd_evaluations'
    | 'e_disciplinary_history'
    | 'f_academic'
    | 'g_conduct'
    | 'h_active_sanction';

export interface EligibilityCriterion {
    id: EligibilityCriterionId;
    article: string;
    label: string;
    passed: boolean;
    detail: string;
}

export interface EligibilitySettings {
    campusId: number;
    requiredProjectSlugs: string[];
    maxPace: number;
    minEvaluations: number;
    evaluationWindowDays: number;
    checkMilestoneDeadline: boolean;
}

export interface EligibilityInput {
    user: {
        role: 'STUDENT' | 'STAFF' | 'ADMIN';
        campusId: number | null;
        manuallyBlocked: boolean;
    };
    // Estado guardado pelo módulo de pace (webhooks da Intra v3 e CSV do SMT); null = sem dados
    pace: {
        pace: number | null;
        milestoneDeadline: Date | null;
        paceSuspended: boolean; // Benefícios suspensos por incumprimento do pace
        isFrozen: boolean;
        blackholed: boolean;
        closed: boolean; // Conta fechada na Intra (agu, black_hole, ...)
    } | null;
    // Dados da Intra; null = não foi possível obter
    intra: {
        validatedProjectSlugs: string[];
        evaluationsCount: number;
    } | null;
    sanctions: {
        type: 'ACCESS_SUSPENSION' | 'WARNING' | 'COMPENSATION' | 'OTHER';
        severity: 'MINOR' | 'SERIOUS';
        startsAt: Date;
        endsAt: Date | null;
        revokedAt: Date | null;
    }[];
    override: {
        mode: 'ALLOW' | 'DENY';
        reason: string;
        expiresAt: Date | null;
    } | null;
}

export interface EligibilityResult {
    eligible: boolean;
    criteria: EligibilityCriterion[];
    override: { mode: 'ALLOW' | 'DENY'; reason: string; expiresAt: Date | null } | null;
    // Impedimento que nenhuma excepção dispensa (null = nenhum)
    blockedBy: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isSanctionInForce(
    sanction: EligibilityInput['sanctions'][number],
    now: Date,
): boolean {
    return sanction.revokedAt === null &&
        sanction.startsAt <= now &&
        (sanction.endsAt === null || sanction.endsAt > now);
}

export function evaluateEligibility(
    input: EligibilityInput,
    settings: EligibilitySettings,
    now: Date,
): EligibilityResult {
    const criteria: EligibilityCriterion[] = [];
    const add = (criterion: EligibilityCriterion) => criteria.push(criterion);

    // a) Cadete da 42 Luanda
    const isCadet = input.user.role === 'STUDENT' && input.user.campusId === settings.campusId;
    add({
        id: 'a_cadet',
        article: '3.º-a',
        label: 'Cadete da 42 Luanda',
        passed: isCadet,
        detail: isCadet
            ? 'Cadete do campus.'
            : input.user.role !== 'STUDENT'
                ? 'A conta não é de cadete.'
                : 'O campus principal na Intra não é a 42 Luanda.',
    });

    // b) 2.ª Órbita do Holy Graph concluída
    if (settings.requiredProjectSlugs.length === 0) {
        add({
            id: 'b_orbit',
            article: '3.º-b',
            label: '2.ª Órbita do Holy Graph concluída',
            passed: false,
            detail: 'O staff ainda não configurou os projectos das órbitas.',
        });
    } else if (!input.intra) {
        add({
            id: 'b_orbit',
            article: '3.º-b',
            label: '2.ª Órbita do Holy Graph concluída',
            passed: false,
            detail: 'Não foi possível consultar os projectos na Intra. Tente mais tarde.',
        });
    } else {
        const validated = new Set(input.intra.validatedProjectSlugs);
        const missing = settings.requiredProjectSlugs.filter((slug) => !validated.has(slug));
        add({
            id: 'b_orbit',
            article: '3.º-b',
            label: '2.ª Órbita do Holy Graph concluída',
            passed: missing.length === 0,
            detail: missing.length === 0
                ? 'Todos os projectos das órbitas validados.'
                : `Projectos por validar: ${missing.join(', ')}.`,
        });
    }

    // c) Ritmo igual ou inferior ao máximo
    const pace = input.pace?.pace ?? null;
    add({
        id: 'c_pace',
        article: '3.º-c',
        label: `Ritmo igual ou inferior a ${settings.maxPace}`,
        passed: pace !== null && pace <= settings.maxPace,
        detail: pace === null
            ? 'Sem dados de pace.'
            : pace <= settings.maxPace
                ? `Pace ${pace}.`
                : `Pace ${pace} acima de ${settings.maxPace}.`,
    });

    // d) Avaliações feitas como avaliador
    const minEvaluations = settings.minEvaluations;
    add({
        id: 'd_evaluations',
        article: '3.º-d',
        label: `Pelo menos ${minEvaluations} avaliações feitas nos últimos ${settings.evaluationWindowDays} dias`,
        passed: !!input.intra && input.intra.evaluationsCount >= minEvaluations,
        detail: !input.intra
            ? 'Não foi possível consultar as avaliações na Intra. Tente mais tarde.'
            : `${input.intra.evaluationsCount} avaliação(ões) feita(s) nos últimos ${settings.evaluationWindowDays} dias.`,
    });

    // e) Sem histórico disciplinar grave (sanção grave não revogada, mesmo que já terminada)
    const seriousHistory = input.sanctions.some((sanction) =>
        sanction.severity === 'SERIOUS' && sanction.revokedAt === null);
    add({
        id: 'e_disciplinary_history',
        article: '3.º-e',
        label: 'Sem histórico disciplinar grave',
        passed: !seriousHistory,
        detail: seriousHistory ? 'Existe uma medida disciplinar grave no histórico.' : 'Sem registos graves.',
    });

    // f) Situação académica regular.
    // "hard": estado decidido noutro lado (Intra, freeze, módulo de pace) que nenhuma excepção dispensa.
    const academicProblem = ((): { message: string; hard: boolean } | null => {
        if (!input.pace) {
            return { message: 'Sem dados académicos (pace).', hard: false };
        }

        if (input.pace.blackholed || input.pace.closed) {
            return { message: 'Conta em blackhole ou fechada na Intra.', hard: true };
        }

        // Durante o freeze o percurso está pausado: o cadete não está em situação académica activa
        if (input.pace.isFrozen) {
            return { message: 'Em freeze: a PlayStation não está disponível durante o freeze.', hard: true };
        }

        if (input.pace.paceSuspended) {
            return { message: 'Benefícios suspensos por incumprimento do pace.', hard: true };
        }

        if (
            settings.checkMilestoneDeadline &&
            input.pace.milestoneDeadline &&
            input.pace.milestoneDeadline.getTime() + DAY_MS <= now.getTime()
        ) {
            return { message: 'O prazo da milestone actual já passou.', hard: false };
        }

        return null;
    })();
    add({
        id: 'f_academic',
        article: '3.º-f',
        label: 'Situação académica regular, sem atrasos graves',
        passed: academicProblem === null,
        detail: academicProblem?.message ?? 'Situação regular.',
    });

    // g) Comportamento adequado (bloqueio manual na CheckCadete)
    add({
        id: 'g_conduct',
        article: '3.º-g',
        label: 'Comportamento adequado',
        passed: !input.user.manuallyBlocked,
        detail: input.user.manuallyBlocked ? 'Conta bloqueada pelo staff na CheckCadete.' : 'Sem bloqueios.',
    });

    // h) Sem sanção disciplinar em vigor (suspensão do acesso)
    const activeSuspension = input.sanctions.some((sanction) =>
        sanction.type === 'ACCESS_SUSPENSION' && isSanctionInForce(sanction, now));
    add({
        id: 'h_active_sanction',
        article: '3.º-h',
        label: 'Sem sanção disciplinar em vigor',
        passed: !activeSuspension,
        detail: activeSuspension ? 'Acesso suspenso por medida disciplinar.' : 'Sem sanções em vigor.',
    });

    // Só os campos relevantes (a linha da BD tem também quem a criou, que não é exposto)
    const override = input.override && (input.override.expiresAt === null || input.override.expiresAt > now)
        ? { mode: input.override.mode, reason: input.override.reason, expiresAt: input.override.expiresAt }
        : null;

    // Impedimentos que nenhuma excepção ALLOW dispensa: decisões ou estados que pertencem a
    // outro lado (bloqueio manual, medidas disciplinares, freeze, pace, blackhole) e só se
    // levantam na origem. Também são estes que cancelam automaticamente as reservas futuras.
    const criterion = (id: EligibilityCriterionId) => criteria.find((item) => item.id === id)!;
    const blockedBy =
        (!criterion('g_conduct').passed && criterion('g_conduct').detail) ||
        (!criterion('h_active_sanction').passed && criterion('h_active_sanction').detail) ||
        (!criterion('e_disciplinary_history').passed && criterion('e_disciplinary_history').detail) ||
        (academicProblem?.hard && academicProblem.message) ||
        (override?.mode === 'DENY' && `Acesso restringido pelo staff: ${override.reason}`) ||
        null;

    // A excepção ALLOW só dispensa os critérios de avaliação: órbita, pace, avaliações,
    // prazo da milestone, dados em falta ou a Intra indisponível.
    const eligible = blockedBy === null && (
        override?.mode === 'ALLOW' || criteria.every((item) => item.passed)
    );

    return { eligible, criteria, override, blockedBy };
}
