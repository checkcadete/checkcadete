import { isWithinQuietHours } from './quiet-hours';

// Luanda = UTC+1 (sem hora de Verão)
const at = (luandaTime: string) => new Date(`2026-10-16T${luandaTime}:00+01:00`);

describe('isWithinQuietHours', () => {
    it('sem horário definido nunca está em silêncio', () => {
        expect(isWithinQuietHours(at('23:00'), null, null)).toBe(false);
    });

    it('intervalo no mesmo dia (12:00–14:00)', () => {
        expect(isWithinQuietHours(at('13:00'), '12:00', '14:00')).toBe(true);
        expect(isWithinQuietHours(at('14:00'), '12:00', '14:00')).toBe(false);
        expect(isWithinQuietHours(at('11:59'), '12:00', '14:00')).toBe(false);
    });

    it('intervalo que passa a meia-noite (22:00–07:00)', () => {
        expect(isWithinQuietHours(at('23:30'), '22:00', '07:00')).toBe(true);
        expect(isWithinQuietHours(at('03:00'), '22:00', '07:00')).toBe(true);
        expect(isWithinQuietHours(at('07:00'), '22:00', '07:00')).toBe(false);
        expect(isWithinQuietHours(at('12:00'), '22:00', '07:00')).toBe(false);
    });

    it('usa a hora de Luanda, não a do servidor', () => {
        // 21:30 UTC = 22:30 em Luanda
        expect(isWithinQuietHours(new Date('2026-10-16T21:30:00Z'), '22:00', '07:00')).toBe(true);
    });
});
