const TIMEZONE = 'Africa/Luanda';

const toMinutes = (hhmm: string) => {
    const [hours, minutes] = hhmm.split(':').map(Number);
    return hours * 60 + minutes;
};

// Hora local de Luanda, em minutos desde a meia-noite
function luandaMinutes(now: Date): number {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(now);

    const hour = Number(parts.find((part) => part.type === 'hour')?.value);
    const minute = Number(parts.find((part) => part.type === 'minute')?.value);

    return hour * 60 + minute;
}

// true se "now" está no horário de silêncio [start, end[ (aceita intervalos que passam a meia-noite, ex.: 22:00–07:00)
export function isWithinQuietHours(now: Date, start: string | null, end: string | null): boolean {
    if (!start || !end || start === end) {
        return false;
    }

    const current = luandaMinutes(now);
    const from = toMinutes(start);
    const to = toMinutes(end);

    return from < to
        ? current >= from && current < to
        : current >= from || current < to;
}
