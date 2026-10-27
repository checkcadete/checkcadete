import { WsHealth, WsSuspectReason } from '../../../../generated/prisma/enums';

import { detectSuspects, SuspectCandidate } from './suspect-detection';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date('2026-10-14T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

const workstation = (host: string, extra: Partial<SuspectCandidate> = {}): SuspectCandidate => ({
    id: host,
    host,
    clusterId: 'c1',
    health: WsHealth.OK,
    createdAt: ago(30 * DAY),
    suspectDismissedAt: null,
    ...extra,
});

const cluster = (count: number) => Array.from({ length: count }, (_, index) => workstation(`h${index}`));

describe('detectSuspects: sessões curtas', () => {
    const short = (login: string, minutesAgo: number) => ({ host: 'h0', login, endAt: ago(minutesAgo * 60 * 1000) });

    it('marca com 3 sessões curtas de 2 cadetes', () => {
        const result = detectSuspects(
            [workstation('h0')],
            { shortSessions: [short('a', 10), short('b', 20), short('a', 30)], usedHosts: new Set(['h0']), dataSince: null },
            now,
        );

        expect(result.get('h0')).toBe(WsSuspectReason.SHORT_SESSIONS);
    });

    it('não marca se for sempre o mesmo cadete', () => {
        const result = detectSuspects(
            [workstation('h0')],
            { shortSessions: [short('a', 10), short('a', 20), short('a', 30)], usedHosts: new Set(['h0']), dataSince: null },
            now,
        );

        expect(result.get('h0')).toBeNull();
    });

    it('ignora sinais anteriores ao alerta descartado pelo staff', () => {
        const result = detectSuspects(
            [workstation('h0', { suspectDismissedAt: ago(15 * 60 * 1000) })],
            { shortSessions: [short('a', 10), short('b', 20), short('c', 30)], usedHosts: new Set(['h0']), dataSince: null },
            now,
        );

        expect(result.get('h0')).toBeNull();
    });

    it('não marca postos já DOWN', () => {
        const result = detectSuspects(
            [workstation('h0', { health: WsHealth.DOWN })],
            { shortSessions: [short('a', 10), short('b', 20), short('c', 30)], usedHosts: new Set(), dataSince: null },
            now,
        );

        expect(result.get('h0')).toBeNull();
    });
});

describe('detectSuspects: posto parado com o cluster ocupado', () => {
    const workstations = cluster(10);
    const allButFirst = new Set(workstations.slice(1).map((item) => item.host));

    it('marca o único posto sem sessões', () => {
        const result = detectSuspects(workstations, { shortSessions: [], usedHosts: allButFirst, dataSince: ago(10 * DAY) }, now);

        expect(result.get('h0')).toBe(WsSuspectReason.IDLE_WHILE_BUSY);
        expect(result.get('h1')).toBeNull();
    });

    it('não marca sem dias suficientes de sessões guardadas', () => {
        const result = detectSuspects(workstations, { shortSessions: [], usedHosts: allButFirst, dataSince: ago(2 * DAY) }, now);

        expect(result.get('h0')).toBeNull();
    });

    it('não marca se o cluster estiver vazio (ex.: férias)', () => {
        const result = detectSuspects(workstations, { shortSessions: [], usedHosts: new Set(['h1']), dataSince: ago(10 * DAY) }, now);

        expect(result.get('h0')).toBeNull();
    });
});
