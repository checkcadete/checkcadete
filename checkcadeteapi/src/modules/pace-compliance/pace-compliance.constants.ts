import type { PaceSkipReason } from './pace-evaluator';

// Mensagens usadas no relatório e na auditoria quando um estudante não é (ou deixa de ser) suspenso.
export const PACE_SKIP_REASON_LABELS: Record<PaceSkipReason, string> = {
    NO_RULE: 'Nenhuma regra activa abrange a turma do estudante.',
    OTHER_CAMPUS: 'Estudante de outro campus.',
    EXEMPT: 'Isento pelo staff.',
    BLACKHOLED: 'Estudante em blackhole.',
    CLOSED: 'Conta fechada na Intra.',
    FROZEN: 'Estudante em freeze.',
    PACE_NOT_ACTIVATED: 'Sistema de pace não activado para o estudante.',
    NO_PACE_DATA: 'Sem dados de pace.',
};

export const PACE_SUSPENSION_MESSAGE =
    'Benefícios suspensos por incumprimento do pace.';

export const TRANSCENDER_BENEFIT_RESTRICTION_MESSAGE =
    'Benefícios indisponíveis: estudante Transcender (concluiu o Common Core).';

export const FREEZE_BENEFIT_RESTRICTION_MESSAGE =
    'Benefícios indisponíveis enquanto o estudante estiver em freeze.';

// Header enviado pela Intra v3 em todos os webhooks (valor em texto simples, não é HMAC)
export const WEBHOOK_SECRET_HEADER = 'x-secret';
