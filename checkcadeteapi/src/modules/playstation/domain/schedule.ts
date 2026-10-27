// Regras de horário das reservas (Art. 4.º): funções puras, sem base de dados.
// Todas as horas "locais" são no fuso configurado (Africa/Luanda por defeito).

export interface ScheduleSettings {
    timezone: string;
    openWeekdays: number[]; // 1 = segunda ... 7 = domingo
    openTime: string; // "08:00"
    closeTime: string; // "17:00"
    minAdvanceMin: number;
    maxDailyMin: number;
    slotStepMin: number;
    maxAdvanceDays: number;
}

export interface TimeRange {
    startsAt: Date;
    endsAt: Date;
}

export interface LocalParts {
    year: number;
    month: number;
    day: number;
    weekday: number; // 1 = segunda ... 7 = domingo
    minuteOfDay: number;
    dateKey: string; // "AAAA-MM-DD"
}

const MINUTE_MS = 60_000;
const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function parseHHMM(value: string): number {
    const match = /^(\d{2}):(\d{2})$/.exec(value);

    if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) {
        throw new Error(`Hora inválida: ${value}`);
    }

    return Number(match[1]) * 60 + Number(match[2]);
}

export function formatMinuteOfDay(minutes: number): string {
    const h = Math.floor(minutes / 60).toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
}

export function getLocalParts(date: Date, timezone: string): LocalParts {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(date);

    const get = (type: string) => parts.find((part) => part.type === type)!.value;
    const year = Number(get('year'));
    const month = Number(get('month'));
    const day = Number(get('day'));

    return {
        year,
        month,
        day,
        weekday: WEEKDAYS[get('weekday')],
        minuteOfDay: Number(get('hour')) * 60 + Number(get('minute')),
        dateKey: `${get('year')}-${get('month')}-${get('day')}`,
    };
}

// Converte "dia local + minutos" num instante UTC
export function localToUtc(dateKey: string, minuteOfDay: number, timezone: string): Date {
    const [year, month, day] = dateKey.split('-').map(Number);
    const guess = Date.UTC(year, month - 1, day, 0, minuteOfDay);
    const local = getLocalParts(new Date(guess), timezone);
    const localAsUtc = Date.UTC(local.year, local.month - 1, local.day, 0, local.minuteOfDay);
    const offsetMs = localAsUtc - guess;

    return new Date(guess - offsetMs);
}

export function overlaps(a: TimeRange, b: TimeRange): boolean {
    return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

export function addMinutes(date: Date, minutes: number): Date {
    return new Date(date.getTime() + minutes * MINUTE_MS);
}

// Valida o pedido de reserva contra as regras de horário. Devolve a mensagem de erro ou null.
export function validateReservationWindow(
    request: { startsAt: Date; durationMin: number },
    settings: ScheduleSettings,
    now: Date,
    blackouts: (TimeRange & { reason: string })[],
): string | null {
    const { startsAt, durationMin } = request;
    const step = settings.slotStepMin;

    if (!Number.isInteger(durationMin) || durationMin < step || durationMin % step !== 0) {
        return `A duração tem de ser múltipla de ${step} minutos.`;
    }

    if (durationMin > settings.maxDailyMin) {
        return `A duração máxima é de ${settings.maxDailyMin} minutos por dia.`;
    }

    const endsAt = addMinutes(startsAt, durationMin);
    const start = getLocalParts(startsAt, settings.timezone);
    const end = getLocalParts(endsAt, settings.timezone);

    if (startsAt.getUTCSeconds() !== 0 || startsAt.getUTCMilliseconds() !== 0 || start.minuteOfDay % step !== 0) {
        return `A hora de início tem de ser múltipla de ${step} minutos (ex.: 10:00, 10:${step.toString().padStart(2, '0')}).`;
    }

    if (startsAt.getTime() < now.getTime() + settings.minAdvanceMin * 60_000) {
        return `A requisição tem de ser feita com pelo menos ${settings.minAdvanceMin} minutos de antecedência.`;
    }

    if (startsAt.getTime() > now.getTime() + settings.maxAdvanceDays * 24 * 60 * 60_000) {
        return `Só é possível reservar com até ${settings.maxAdvanceDays} dias de antecedência.`;
    }

    if (!settings.openWeekdays.includes(start.weekday)) {
        return 'A PlayStation não está disponível nesse dia da semana.';
    }

    const open = parseHHMM(settings.openTime);
    const close = parseHHMM(settings.closeTime);
    const endMinute = end.dateKey === start.dateKey ? end.minuteOfDay : 24 * 60;

    if (start.minuteOfDay < open || endMinute > close) {
        return `O horário de utilização é das ${settings.openTime} às ${settings.closeTime}.`;
    }

    const blackout = blackouts.find((item) => overlaps({ startsAt, endsAt }, item));

    if (blackout) {
        return `A PlayStation não pode ser usada nesse período: ${blackout.reason}.`;
    }

    return null;
}

// Intervalos livres de um dia (para o calendário de disponibilidade)
export function computeFreeSlots(
    dateKey: string,
    settings: ScheduleSettings,
    busy: TimeRange[],
    now: Date,
): { startsAt: Date; endsAt: Date }[] {
    const open = parseHHMM(settings.openTime);
    const close = parseHHMM(settings.closeTime);
    const step = settings.slotStepMin;
    const earliest = now.getTime() + settings.minAdvanceMin * 60_000;
    const slots: { startsAt: Date; endsAt: Date }[] = [];

    for (let minute = open; minute + step <= close; minute += step) {
        const startsAt = localToUtc(dateKey, minute, settings.timezone);
        const endsAt = addMinutes(startsAt, step);

        if (startsAt.getTime() < earliest) {
            continue;
        }

        if (busy.some((range) => overlaps({ startsAt, endsAt }, range))) {
            continue;
        }

        slots.push({ startsAt, endsAt });
    }

    // Junta blocos contíguos para a resposta ficar legível
    return slots.reduce<{ startsAt: Date; endsAt: Date }[]>((merged, slot) => {
        const last = merged[merged.length - 1];

        if (last && last.endsAt.getTime() === slot.startsAt.getTime()) {
            last.endsAt = slot.endsAt;
        } else {
            merged.push({ ...slot });
        }

        return merged;
    }, []);
}
