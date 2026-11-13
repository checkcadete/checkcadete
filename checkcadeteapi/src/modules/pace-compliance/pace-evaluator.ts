// Avaliador do pace: função pura (sem base de dados) para ser fácil de testar.
// Decide, para um estudante, se os benefícios devem ser suspensos segundo as regras do staff.

export interface PaceRuleInput {
    id: string;
    name: string;
    cursusStartFrom: Date;
    cursusStartTo: Date;
    maxPace: number;
    enforceFrom: Date;
    mode: 'DRY_RUN' | 'ENFORCE';
    active: boolean;
}

export interface PaceStatusInput {
    campusId: number | null;
    cursusBeginDate: Date | null;
    pace: number | null;
    milestone: number | null;
    deadline: Date | null;
    paceActivated: boolean | null;
    paceSource: 'WEBHOOK' | 'CSV' | null;
    isFrozen: boolean;
    blackholeStatus: string | null;
    closedKind: string | null;
    exempt: boolean;
}

export type PaceSkipReason =
    | 'NO_RULE' // Nenhuma regra activa cobre a turma do estudante
    | 'OTHER_CAMPUS'
    | 'EXEMPT' // Isenção manual do staff
    | 'BLACKHOLED'
    | 'CLOSED' // Conta fechada (agu, black_hole, ...)
    | 'FROZEN'
    | 'PACE_NOT_ACTIVATED'
    | 'NO_PACE_DATA';

export type PaceDecision =
    | { outcome: 'SUSPEND'; rule: PaceRuleInput; reason: string }
    | { outcome: 'PENDING_DEADLINE'; rule: PaceRuleInput; reason: string } // Não cumpre, mas o prazo ainda não passou
    | { outcome: 'COMPLIANT'; rule: PaceRuleInput }
    // Regra da 42 Luanda: quem concluiu o Common Core (Transcender) perde os benefícios, com ou sem regra de pace
    | { outcome: 'TRANSCENDER'; rule: PaceRuleInput | null; reason: string }
    | { outcome: 'SKIPPED'; reason: PaceSkipReason; rule: PaceRuleInput | null };

export interface EvaluateOptions {
    now: Date;
    campusId: number;
    ignoreDeadline?: boolean; // Usado no relatório: "quem seria suspenso quando o prazo passar"
}

const DAY_MS = 24 * 60 * 60 * 1000;

export const TRANSCENDER_SUSPENSION_REASON =
    'Transcender: concluiu o Common Core e deixou de ter direito aos benefícios.';

// O SMT deixa pace, milestone e deadline vazios a quem concluiu o Common Core (Transcender).
// Só conta o CSV: um registo criado apenas pelo webhook de freeze também não tem pace.
export function isTranscender(
    status: Pick<PaceStatusInput, 'pace' | 'milestone' | 'deadline' | 'paceSource'>,
): boolean {
    return status.paceSource === 'CSV' &&
        status.pace === null &&
        status.milestone === null &&
        status.deadline === null;
}

// As datas @db.Date chegam como meia-noite UTC; compara-se apenas o dia.
function toDay(date: Date): number {
    return Math.floor(date.getTime() / DAY_MS);
}

export function findRuleForStatus(
    status: Pick<PaceStatusInput, 'cursusBeginDate'>,
    rules: PaceRuleInput[],
): PaceRuleInput | null {
    if (!status.cursusBeginDate) {
        return null;
    }

    const day = toDay(status.cursusBeginDate);

    return rules.find((rule) =>
        rule.active &&
        toDay(rule.cursusStartFrom) <= day &&
        day <= toDay(rule.cursusStartTo),
    ) ?? null;
}

export function evaluatePace(
    status: PaceStatusInput,
    rules: PaceRuleInput[],
    options: EvaluateOptions,
): PaceDecision {
    const rule = findRuleForStatus(status, rules);
    const transcender = isTranscender(status);

    if (!rule && !transcender) {
        return { outcome: 'SKIPPED', reason: 'NO_RULE', rule: null };
    }

    // A ordem importa: primeiro tudo o que isenta o estudante, só depois o pace.
    if (status.campusId !== null && status.campusId !== options.campusId) {
        return { outcome: 'SKIPPED', reason: 'OTHER_CAMPUS', rule };
    }

    if (status.exempt) {
        return { outcome: 'SKIPPED', reason: 'EXEMPT', rule };
    }

    // O CSV do SMT tem casos "blackholed" com a coluna closed vazia: verificar as duas.
    if (status.blackholeStatus === 'blackholed') {
        return { outcome: 'SKIPPED', reason: 'BLACKHOLED', rule };
    }

    if (status.closedKind) {
        return { outcome: 'SKIPPED', reason: 'CLOSED', rule };
    }

    if (status.isFrozen) {
        return { outcome: 'SKIPPED', reason: 'FROZEN', rule };
    }

    // Depois das isenções (staff, blackhole, conta fechada, freeze) e antes do pace
    if (transcender) {
        return { outcome: 'TRANSCENDER', rule, reason: TRANSCENDER_SUSPENSION_REASON };
    }

    if (!rule) {
        return { outcome: 'SKIPPED', reason: 'NO_RULE', rule: null };
    }

    if (status.paceActivated === false) {
        return { outcome: 'SKIPPED', reason: 'PACE_NOT_ACTIVATED', rule };
    }

    if (status.pace === null) {
        return { outcome: 'SKIPPED', reason: 'NO_PACE_DATA', rule };
    }

    if (status.pace <= rule.maxPace) {
        return { outcome: 'COMPLIANT', rule };
    }

    const reason = `Pace ${status.pace} acima do limite ${rule.maxPace} (${rule.name}).`;

    if (!options.ignoreDeadline && options.now < rule.enforceFrom) {
        return { outcome: 'PENDING_DEADLINE', rule, reason };
    }

    return { outcome: 'SUSPEND', rule, reason };
}

// Só há suspensão por pace quando a regra está em ENFORCE; em DRY_RUN fica apenas no relatório.
// Os Transcender são sempre suspensos (não dependem de regra nem de prazo).
export function shouldBeSuspended(decision: PaceDecision): boolean {
    return decision.outcome === 'TRANSCENDER' ||
        (decision.outcome === 'SUSPEND' && decision.rule.mode === 'ENFORCE');
}

export function rulesOverlap(
    a: Pick<PaceRuleInput, 'cursusStartFrom' | 'cursusStartTo'>,
    b: Pick<PaceRuleInput, 'cursusStartFrom' | 'cursusStartTo'>,
): boolean {
    return toDay(a.cursusStartFrom) <= toDay(b.cursusStartTo) &&
        toDay(b.cursusStartFrom) <= toDay(a.cursusStartTo);
}
