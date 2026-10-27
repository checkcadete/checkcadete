import {
    WsHealth,
    WsTicketImpact,
    WsTicketStatus,
} from '../../../../generated/prisma/enums';

import { canStaffTransition, computeHealth, isActiveStatus } from './ticket-workflow';

describe('computeHealth', () => {
    const base = { active: true, inMaintenance: false };

    it('fica OK sem tickets activos', () => {
        expect(computeHealth(base, [])).toBe(WsHealth.OK);
    });

    it('fica DEGRADED com um ticket PARTIAL', () => {
        expect(computeHealth(base, [{ impact: WsTicketImpact.PARTIAL }])).toBe(WsHealth.DEGRADED);
    });

    it('fica DOWN se algum ticket for BLOCKING', () => {
        expect(computeHealth(base, [
            { impact: WsTicketImpact.PARTIAL },
            { impact: WsTicketImpact.BLOCKING },
        ])).toBe(WsHealth.DOWN);
    });

    it('a manutenção prevalece sobre os tickets', () => {
        expect(computeHealth({ active: true, inMaintenance: true }, [{ impact: WsTicketImpact.BLOCKING }]))
            .toBe(WsHealth.MAINTENANCE);
    });

    it('um posto desactivado fica RETIRED', () => {
        expect(computeHealth({ active: false, inMaintenance: true }, [])).toBe(WsHealth.RETIRED);
    });
});

describe('transições do staff', () => {
    it('permite resolver um ticket aberto', () => {
        expect(canStaffTransition(WsTicketStatus.OPEN, WsTicketStatus.RESOLVED)).toBe(true);
    });

    it('não permite rejeitar um ticket à espera de peças', () => {
        expect(canStaffTransition(WsTicketStatus.WAITING_PARTS, WsTicketStatus.REJECTED)).toBe(false);
    });

    it('um ticket fechado não muda de estado', () => {
        expect(canStaffTransition(WsTicketStatus.CLOSED, WsTicketStatus.OPEN)).toBe(false);
    });

    it('RESOLVED já não conta como activo', () => {
        expect(isActiveStatus(WsTicketStatus.RESOLVED)).toBe(false);
        expect(isActiveStatus(WsTicketStatus.WAITING_PARTS)).toBe(true);
    });
});
