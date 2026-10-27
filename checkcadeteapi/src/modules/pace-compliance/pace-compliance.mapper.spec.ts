import {
    PayloadError,
    mapFreezeUserPayload,
    mapPaceUserPayload,
    mapSmtCsvRow,
    parseDateOnly,
} from './pace-compliance.mapper';

describe('mapPaceUserPayload', () => {
    // Exemplo do "Show payload" da Intra (Pace System → User)
    const examplePayload = {
        user_id: 42,
        cursus_begin_date: '2042-12-24',
        matrix_version: 42,
        campus_id: 42,
        pace: 42,
        milestone: 42,
        deadline: '2042-12-24',
        cumulative_freeze_days: 42,
        is_activated: true,
        activated_at: '2042-12-24',
        allow_speed_up: true,
    };

    it('converte o payload de exemplo da Intra', () => {
        expect(mapPaceUserPayload(examplePayload)).toEqual({
            intraId: 42,
            campusId: 42,
            cursusBeginDate: new Date('2042-12-24T00:00:00.000Z'),
            pace: 42,
            milestone: 42,
            deadline: new Date('2042-12-24T00:00:00.000Z'),
            cumulativeFreezeDays: 42,
            paceActivated: true,
        });
    });

    it('aceita campos novos que a 42 venha a acrescentar', () => {
        expect(() => mapPaceUserPayload({ ...examplePayload, novo_campo: 'x' })).not.toThrow();
    });

    it('rejeita payloads sem user_id ou com tipos errados', () => {
        expect(() => mapPaceUserPayload({ ...examplePayload, user_id: undefined })).toThrow(PayloadError);
        expect(() => mapPaceUserPayload({ ...examplePayload, pace: 'rápido' })).toThrow(PayloadError);
        expect(() => mapPaceUserPayload({ ...examplePayload, is_activated: 'yes' })).toThrow(PayloadError);
        expect(() => mapPaceUserPayload([])).toThrow(PayloadError);
        expect(() => mapPaceUserPayload(null)).toThrow(PayloadError);
    });
});

describe('mapFreezeUserPayload', () => {
    it('converte o payload de exemplo da Intra (Freeze Management → User)', () => {
        expect(mapFreezeUserPayload({
            user_id: 42,
            login: 'tstark',
            available_bonus_days: 42,
            used_freeze_days: 42,
            total_freeze_occurences: 42,
            is_freeze: true,
            is_activated: true,
            cursus_begin_date: '2042-12-24',
        })).toEqual({ intraId: 42, login: 'tstark', isFrozen: true });
    });

    it('exige is_freeze', () => {
        expect(() => mapFreezeUserPayload({ user_id: 42, login: 'tstark' })).toThrow(PayloadError);
    });
});

describe('mapSmtCsvRow', () => {
    it('converte uma linha do CSV do SMT', () => {
        expect(mapSmtCsvRow({
            login: 'tstark',
            blackhole_status: 'still_running',
            closed: '',
            campus_name: '42 Luanda',
            start_cursus: '2025-06-09',
            pace: '22',
            milestone: '5',
            deadline: '2027-03-12',
        }, 2)).toEqual({
            line: 2,
            login: 'tstark',
            blackholeStatus: 'still_running',
            closedKind: null,
            campusName: '42 Luanda',
            cursusBeginDate: new Date('2025-06-09T00:00:00.000Z'),
            pace: 22,
            milestone: 5,
            deadline: new Date('2027-03-12T00:00:00.000Z'),
        });
    });

    it('rejeita pace não numérico e datas inválidas', () => {
        const row = {
            login: 'tstark',
            blackhole_status: 'still_running',
            closed: '',
            campus_name: '42 Luanda',
            start_cursus: '2025-06-09',
            pace: '22',
            milestone: '5',
            deadline: '2027-03-12',
        };

        expect(() => mapSmtCsvRow({ ...row, pace: '22.5' }, 2)).toThrow(PayloadError);
        expect(() => mapSmtCsvRow({ ...row, start_cursus: '09/06/2025' }, 2)).toThrow(PayloadError);
        expect(() => mapSmtCsvRow({ ...row, login: ' ' }, 2)).toThrow(PayloadError);
    });
});

describe('parseDateOnly', () => {
    it('rejeita dias que não existem', () => {
        expect(() => parseDateOnly('2026-02-30')).toThrow(PayloadError);
    });

    it('aceita datas com hora e fica só com o dia', () => {
        expect(parseDateOnly('2026-11-05T23:00:00Z')).toEqual(new Date('2026-11-05T00:00:00.000Z'));
    });
});
