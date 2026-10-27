// Conversão dos dados externos (webhooks da Intra v3 e CSV do SMT) para o nosso formato.
// Os payloads vêm de fora: tudo é validado campo a campo e nunca se confia nos tipos.

export const SMT_CSV_HEADERS = [
    'login',
    'blackhole_status',
    'closed',
    'campus_name',
    'start_cursus',
    'pace',
    'milestone',
    'deadline',
] as const;

export interface PaceUserPayload {
    intraId: number;
    campusId: number | null;
    cursusBeginDate: Date | null;
    pace: number | null;
    milestone: number | null;
    deadline: Date | null;
    cumulativeFreezeDays: number | null;
    paceActivated: boolean | null;
}

export interface FreezeUserPayload {
    intraId: number;
    login: string | null;
    isFrozen: boolean;
}

export interface SmtCsvRow {
    line: number;
    login: string;
    blackholeStatus: string | null;
    closedKind: string | null;
    campusName: string;
    cursusBeginDate: Date | null;
    pace: number | null;
    milestone: number | null;
    deadline: Date | null;
}

export class PayloadError extends Error { }

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})/;

// Aceita "2025-06-09" ou "2025-06-09T..." e devolve a meia-noite UTC desse dia (formato @db.Date).
export function parseDateOnly(value: unknown): Date | null {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    if (typeof value !== 'string') {
        throw new PayloadError(`Data inválida: ${JSON.stringify(value)}`);
    }

    const match = DATE_ONLY.exec(value.trim());

    if (!match) {
        throw new PayloadError(`Data inválida: ${value}`);
    }

    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

    if (date.getUTCMonth() !== Number(month) - 1) {
        throw new PayloadError(`Data inválida: ${value}`);
    }

    return date;
}

function parseOptionalInt(value: unknown, field: string): number | null {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    const parsed =
        typeof value === 'number' ? value :
            typeof value === 'string' ? Number(value.trim()) :
                NaN;

    if (!Number.isInteger(parsed)) {
        throw new PayloadError(`Campo ${field} inválido: ${JSON.stringify(value)}`);
    }

    return parsed;
}

function parseOptionalBoolean(value: unknown, field: string): boolean | null {
    if (value === null || value === undefined) {
        return null;
    }

    if (typeof value !== 'boolean') {
        throw new PayloadError(`Campo ${field} inválido: ${JSON.stringify(value)}`);
    }

    return value;
}

function requireObject(body: unknown): Record<string, unknown> {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new PayloadError('O corpo do webhook não é um objecto JSON.');
    }

    return body as Record<string, unknown>;
}

function requireIntraId(payload: Record<string, unknown>): number {
    const intraId = parseOptionalInt(payload.user_id, 'user_id');

    if (intraId === null || intraId <= 0) {
        throw new PayloadError('Campo user_id em falta.');
    }

    return intraId;
}

function emptyToNull(value: string | undefined): string | null {
    const trimmed = value?.trim() ?? '';
    return trimmed === '' ? null : trimmed;
}

// Webhook "Pace System → User"
export function mapPaceUserPayload(body: unknown): PaceUserPayload {
    const payload = requireObject(body);

    return {
        intraId: requireIntraId(payload),
        campusId: parseOptionalInt(payload.campus_id, 'campus_id'),
        cursusBeginDate: parseDateOnly(payload.cursus_begin_date),
        pace: parseOptionalInt(payload.pace, 'pace'),
        milestone: parseOptionalInt(payload.milestone, 'milestone'),
        deadline: parseDateOnly(payload.deadline),
        cumulativeFreezeDays: parseOptionalInt(payload.cumulative_freeze_days, 'cumulative_freeze_days'),
        paceActivated: parseOptionalBoolean(payload.is_activated, 'is_activated'),
    };
}

// Webhook "Freeze Management → User"
export function mapFreezeUserPayload(body: unknown): FreezeUserPayload {
    const payload = requireObject(body);
    const isFrozen = parseOptionalBoolean(payload.is_freeze, 'is_freeze');

    if (isFrozen === null) {
        throw new PayloadError('Campo is_freeze em falta.');
    }

    return {
        intraId: requireIntraId(payload),
        login: typeof payload.login === 'string' ? emptyToNull(payload.login) : null,
        isFrozen,
    };
}

// Uma linha do CSV exportado no Student Management Tool (SMT).
// line é o número da linha no ficheiro (o cabeçalho é a linha 1), para as mensagens de erro.
export function mapSmtCsvRow(record: Record<string, string>, line: number): SmtCsvRow {
    const login = emptyToNull(record.login);

    if (!login) {
        throw new PayloadError('Login em falta.');
    }

    return {
        line,
        login,
        blackholeStatus: emptyToNull(record.blackhole_status),
        closedKind: emptyToNull(record.closed),
        campusName: record.campus_name?.trim() ?? '',
        cursusBeginDate: parseDateOnly(record.start_cursus),
        pace: parseOptionalInt(record.pace, 'pace'),
        milestone: parseOptionalInt(record.milestone, 'milestone'),
        deadline: parseDateOnly(record.deadline),
    };
}
