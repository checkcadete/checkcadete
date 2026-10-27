import {
    evaluatePace,
    rulesOverlap,
    shouldBeSuspended,
    type PaceRuleInput,
    type PaceStatusInput,
} from './pace-evaluator';

const LUANDA = 68;

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

const turma2Rule: PaceRuleInput = {
    id: 'rule-t2',
    name: 'Turma 2 – Pace 18',
    cursusStartFrom: day('2025-06-09'),
    cursusStartTo: day('2025-06-09'),
    maxPace: 18,
    enforceFrom: new Date('2026-11-06T00:00:00+01:00'),
    mode: 'ENFORCE',
    active: true,
};

const activeStudent = (overrides: Partial<PaceStatusInput> = {}): PaceStatusInput => ({
    campusId: LUANDA,
    cursusBeginDate: day('2025-06-09'),
    pace: 22,
    paceActivated: true,
    isFrozen: false,
    blackholeStatus: 'still_running',
    closedKind: null,
    exempt: false,
    ...overrides,
});

const afterDeadline = { now: new Date('2026-11-06T10:00:00+01:00'), campusId: LUANDA };
const beforeDeadline = { now: new Date('2026-11-05T23:59:00+01:00'), campusId: LUANDA };

describe('evaluatePace', () => {
    it('suspende um estudante activo acima do pace depois do prazo', () => {
        const decision = evaluatePace(activeStudent({ pace: 24 }), [turma2Rule], afterDeadline);

        expect(decision.outcome).toBe('SUSPEND');
        expect(shouldBeSuspended(decision)).toBe(true);
    });

    it('não suspende antes do prazo (fim do dia 5 em Luanda)', () => {
        const decision = evaluatePace(activeStudent(), [turma2Rule], beforeDeadline);

        expect(decision.outcome).toBe('PENDING_DEADLINE');
        expect(shouldBeSuspended(decision)).toBe(false);
    });

    it('com ignoreDeadline, o relatório mostra quem seria suspenso antes do prazo', () => {
        const decision = evaluatePace(activeStudent(), [turma2Rule], { ...beforeDeadline, ignoreDeadline: true });

        expect(decision.outcome).toBe('SUSPEND');
    });

    it('pace igual ao limite cumpre (só é suspenso se for maior)', () => {
        expect(evaluatePace(activeStudent({ pace: 18 }), [turma2Rule], afterDeadline).outcome).toBe('COMPLIANT');
        expect(evaluatePace(activeStudent({ pace: 15 }), [turma2Rule], afterDeadline).outcome).toBe('COMPLIANT');
    });

    it('em DRY_RUN decide SUSPEND mas não suspende', () => {
        const decision = evaluatePace(activeStudent(), [{ ...turma2Rule, mode: 'DRY_RUN' }], afterDeadline);

        expect(decision.outcome).toBe('SUSPEND');
        expect(shouldBeSuspended(decision)).toBe(false);
    });

    it('ignora estudantes em blackhole mesmo com a coluna closed vazia (caso real do SMT)', () => {
        const decision = evaluatePace(
            activeStudent({ blackholeStatus: 'blackholed', closedKind: null }),
            [turma2Rule],
            afterDeadline,
        );

        expect(decision).toMatchObject({ outcome: 'SKIPPED', reason: 'BLACKHOLED' });
    });

    it('ignora contas fechadas (AGU)', () => {
        const decision = evaluatePace(activeStudent({ closedKind: 'agu' }), [turma2Rule], afterDeadline);

        expect(decision).toMatchObject({ outcome: 'SKIPPED', reason: 'CLOSED' });
    });

    it('não suspende estudantes em freeze', () => {
        const decision = evaluatePace(activeStudent({ isFrozen: true }), [turma2Rule], afterDeadline);

        expect(decision).toMatchObject({ outcome: 'SKIPPED', reason: 'FROZEN' });
    });

    it('a isenção do staff tem prioridade', () => {
        const decision = evaluatePace(activeStudent({ exempt: true, pace: 24 }), [turma2Rule], afterDeadline);

        expect(decision).toMatchObject({ outcome: 'SKIPPED', reason: 'EXEMPT' });
    });

    it('não suspende sem dados de pace nem com o pace desactivado', () => {
        expect(evaluatePace(activeStudent({ pace: null }), [turma2Rule], afterDeadline))
            .toMatchObject({ reason: 'NO_PACE_DATA' });
        expect(evaluatePace(activeStudent({ paceActivated: false }), [turma2Rule], afterDeadline))
            .toMatchObject({ reason: 'PACE_NOT_ACTIVATED' });
    });

    it('não suspende turmas sem regra (ex.: Turma 1) nem outros campus', () => {
        expect(evaluatePace(activeStudent({ cursusBeginDate: day('2024-05-13') }), [turma2Rule], afterDeadline))
            .toMatchObject({ outcome: 'SKIPPED', reason: 'NO_RULE' });
        expect(evaluatePace(activeStudent({ cursusBeginDate: null }), [turma2Rule], afterDeadline))
            .toMatchObject({ outcome: 'SKIPPED', reason: 'NO_RULE' });
        expect(evaluatePace(activeStudent({ campusId: 1 }), [turma2Rule], afterDeadline))
            .toMatchObject({ outcome: 'SKIPPED', reason: 'OTHER_CAMPUS' });
    });

    it('ignora regras desactivadas', () => {
        const decision = evaluatePace(activeStudent(), [{ ...turma2Rule, active: false }], afterDeadline);

        expect(decision).toMatchObject({ outcome: 'SKIPPED', reason: 'NO_RULE' });
    });

    it('o intervalo de datas da regra é inclusivo', () => {
        const rule = { ...turma2Rule, cursusStartFrom: day('2025-06-01'), cursusStartTo: day('2025-06-30') };

        expect(evaluatePace(activeStudent({ cursusBeginDate: day('2025-06-01') }), [rule], afterDeadline).outcome).toBe('SUSPEND');
        expect(evaluatePace(activeStudent({ cursusBeginDate: day('2025-06-30') }), [rule], afterDeadline).outcome).toBe('SUSPEND');
        expect(evaluatePace(activeStudent({ cursusBeginDate: day('2025-07-01') }), [rule], afterDeadline).outcome).toBe('SKIPPED');
    });
});

describe('rulesOverlap', () => {
    it('detecta intervalos sobrepostos, incluindo o mesmo dia', () => {
        const a = { cursusStartFrom: day('2025-06-09'), cursusStartTo: day('2025-06-09') };

        expect(rulesOverlap(a, { cursusStartFrom: day('2025-06-01'), cursusStartTo: day('2025-06-09') })).toBe(true);
        expect(rulesOverlap(a, { cursusStartFrom: day('2025-06-10'), cursusStartTo: day('2025-07-01') })).toBe(false);
    });
});
