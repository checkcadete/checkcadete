import {
    WsHealth,
    WsTicketImpact,
    WsTicketStatus,
} from '../../../../generated/prisma/enums';

// Tickets que ainda afectam o estado do posto (o problema existe)
export const ACTIVE_STATUSES: WsTicketStatus[] = [
    WsTicketStatus.OPEN,
    WsTicketStatus.ACKNOWLEDGED,
    WsTicketStatus.IN_PROGRESS,
    WsTicketStatus.WAITING_PARTS,
];

// Mudanças de estado que o staff pode fazer.
// RESOLVED → CLOSED/OPEN é normalmente feito por quem reportou (verify) ou pelo agendador.
const STAFF_TRANSITIONS: Record<WsTicketStatus, WsTicketStatus[]> = {
    OPEN: ['ACKNOWLEDGED', 'IN_PROGRESS', 'WAITING_PARTS', 'RESOLVED', 'REJECTED'],
    ACKNOWLEDGED: ['IN_PROGRESS', 'WAITING_PARTS', 'RESOLVED', 'REJECTED'],
    IN_PROGRESS: ['ACKNOWLEDGED', 'WAITING_PARTS', 'RESOLVED', 'REJECTED'],
    WAITING_PARTS: ['IN_PROGRESS', 'RESOLVED'],
    RESOLVED: ['CLOSED', 'OPEN'],
    CLOSED: [],
    REJECTED: ['OPEN'],
};

export function isActiveStatus(status: WsTicketStatus): boolean {
    return ACTIVE_STATUSES.includes(status);
}

export function canStaffTransition(from: WsTicketStatus, to: WsTicketStatus): boolean {
    return STAFF_TRANSITIONS[from].includes(to);
}

export function allowedStaffTransitions(from: WsTicketStatus): WsTicketStatus[] {
    return STAFF_TRANSITIONS[from];
}

// Estado do posto: o estado manual (desactivado, manutenção) prevalece sobre os tickets;
// um ticket activo BLOCKING deixa o posto DOWN, um PARTIAL deixa-o DEGRADED.
export function computeHealth(
    workstation: { active: boolean; inMaintenance: boolean },
    activeTickets: { impact: WsTicketImpact }[],
): WsHealth {
    if (!workstation.active) {
        return WsHealth.RETIRED;
    }

    if (workstation.inMaintenance) {
        return WsHealth.MAINTENANCE;
    }

    if (activeTickets.some((ticket) => ticket.impact === WsTicketImpact.BLOCKING)) {
        return WsHealth.DOWN;
    }

    if (activeTickets.length > 0) {
        return WsHealth.DEGRADED;
    }

    return WsHealth.OK;
}
