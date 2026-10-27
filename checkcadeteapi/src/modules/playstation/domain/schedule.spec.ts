import {
    computeFreeSlots,
    getLocalParts,
    localToUtc,
    validateReservationWindow,
    type ScheduleSettings,
} from './schedule';

const settings: ScheduleSettings = {
    timezone: 'Africa/Luanda',
    openWeekdays: [1, 2, 3, 4, 5],
    openTime: '08:00',
    closeTime: '17:00',
    minAdvanceMin: 30,
    maxDailyMin: 60,
    slotStepMin: 15,
    maxAdvanceDays: 7,
};

// Segunda-feira, 12/10/2026, 09:00 em Luanda (= 08:00 UTC)
const now = new Date('2026-10-12T09:00:00+01:00');
const at = (iso: string) => new Date(iso);

describe('fuso horário de Luanda', () => {
    it('converte a hora local para UTC e de volta', () => {
        const utc = localToUtc('2026-10-12', 8 * 60, 'Africa/Luanda');
        expect(utc.toISOString()).toBe('2026-10-12T07:00:00.000Z');

        const parts = getLocalParts(utc, 'Africa/Luanda');
        expect(parts).toMatchObject({ dateKey: '2026-10-12', minuteOfDay: 480, weekday: 1 });
    });

    it('não depende do fuso do servidor', () => {
        expect(getLocalParts(at('2026-10-12T23:30:00Z'), 'Africa/Luanda').dateKey).toBe('2026-10-13');
    });
});

describe('validateReservationWindow', () => {
    const valid = { startsAt: at('2026-10-12T10:00:00+01:00'), durationMin: 60 };

    it('aceita uma reserva válida', () => {
        expect(validateReservationWindow(valid, settings, now, [])).toBeNull();
    });

    it('exige 30 minutos de antecedência (Art. 4.º-c)', () => {
        expect(validateReservationWindow({ startsAt: at('2026-10-12T09:15:00+01:00'), durationMin: 15 }, settings, now, []))
            .toContain('30 minutos');
        expect(validateReservationWindow({ startsAt: at('2026-10-12T09:30:00+01:00'), durationMin: 15 }, settings, now, []))
            .toBeNull();
    });

    it('respeita o horário 08:00–17:00 (Art. 4.º-a)', () => {
        expect(validateReservationWindow({ startsAt: at('2026-10-13T07:45:00+01:00'), durationMin: 30 }, settings, now, []))
            .toContain('08:00 às 17:00');
        expect(validateReservationWindow({ startsAt: at('2026-10-12T16:30:00+01:00'), durationMin: 60 }, settings, now, []))
            .toContain('08:00 às 17:00');
        expect(validateReservationWindow({ startsAt: at('2026-10-12T16:00:00+01:00'), durationMin: 60 }, settings, now, []))
            .toBeNull();
    });

    it('recusa fins-de-semana', () => {
        expect(validateReservationWindow({ startsAt: at('2026-10-17T10:00:00+01:00'), durationMin: 60 }, settings, now, []))
            .toContain('dia da semana');
    });

    it('limita a duração a 60 minutos e a múltiplos de 15', () => {
        expect(validateReservationWindow({ ...valid, durationMin: 75 }, settings, now, [])).toContain('60 minutos');
        expect(validateReservationWindow({ ...valid, durationMin: 20 }, settings, now, [])).toContain('múltipla de 15');
    });

    it('exige horas de início múltiplas de 15 minutos', () => {
        expect(validateReservationWindow({ startsAt: at('2026-10-12T10:10:00+01:00'), durationMin: 15 }, settings, now, []))
            .toContain('múltipla de 15');
    });

    it('limita a antecedência máxima', () => {
        expect(validateReservationWindow({ startsAt: at('2026-10-26T10:00:00+01:00'), durationMin: 15 }, settings, now, []))
            .toContain('7 dias');
    });

    it('recusa períodos bloqueados (Art. 4.º-e)', () => {
        const exam = { startsAt: at('2026-10-12T10:30:00+01:00'), endsAt: at('2026-10-12T12:00:00+01:00'), reason: 'Exame' };
        expect(validateReservationWindow(valid, settings, now, [exam])).toContain('Exame');
    });
});

describe('computeFreeSlots', () => {
    it('devolve os blocos livres, sem o passado nem o que está ocupado', () => {
        const busy = [{ startsAt: at('2026-10-12T11:00:00+01:00'), endsAt: at('2026-10-12T12:00:00+01:00') }];
        const free = computeFreeSlots('2026-10-12', settings, busy, now);

        expect(free.map((slot) => [slot.startsAt.toISOString(), slot.endsAt.toISOString()])).toEqual([
            ['2026-10-12T08:30:00.000Z', '2026-10-12T10:00:00.000Z'], // 09:30–11:00 Luanda
            ['2026-10-12T11:00:00.000Z', '2026-10-12T16:00:00.000Z'], // 12:00–17:00 Luanda
        ]);
    });
});
