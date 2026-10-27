import { WsHealth, WsSuspectReason } from '../../../../generated/prisma/enums';

import {
    WS_IDLE_CLUSTER_USAGE_RATIO,
    WS_IDLE_MIN_CLUSTER_SIZE,
    WS_IDLE_WINDOW_MS,
    WS_SHORT_SESSIONS_MIN_USERS,
    WS_SHORT_SESSIONS_THRESHOLD,
    WS_SHORT_SESSIONS_WINDOW_MS,
} from '../workstations.constants';

export interface SuspectCandidate {
    id: string;
    host: string;
    clusterId: string;
    health: WsHealth;
    createdAt: Date;
    suspectDismissedAt: Date | null;
}

export interface SuspectSignals {
    // Sessões curtas (< WS_SHORT_SESSION_MS) terminadas nas últimas 24h
    shortSessions: { host: string; login: string; endAt: Date }[];
    // Hosts com alguma sessão (a decorrer ou começada) na janela de WS_IDLE_WINDOW_MS
    usedHosts: Set<string>;
    // Sessão mais antiga guardada: sem dados suficientes, IDLE_WHILE_BUSY não é avaliado
    dataSince: Date | null;
}

const latest = (a: Date, b: Date | null) => (b && b > a ? b : a);

// Só os postos que deviam estar a ser usados (os DOWN e em manutenção já são conhecidos)
const isEligible = (workstation: SuspectCandidate) =>
    workstation.health === WsHealth.OK || workstation.health === WsHealth.DEGRADED;

export function detectSuspects(
    workstations: SuspectCandidate[],
    signals: SuspectSignals,
    now: Date,
): Map<string, WsSuspectReason | null> {
    const result = new Map<string, WsSuspectReason | null>();
    const idleFrom = new Date(now.getTime() - WS_IDLE_WINDOW_MS);
    const hasEnoughData = signals.dataSince !== null && signals.dataSince <= idleFrom;

    // Percentagem de postos usados em cada cluster
    const clusterUsage = new Map<string, { eligible: number; used: number }>();

    workstations.filter(isEligible).forEach((workstation) => {
        const usage = clusterUsage.get(workstation.clusterId) ?? { eligible: 0, used: 0 };
        usage.eligible++;
        usage.used += signals.usedHosts.has(workstation.host) ? 1 : 0;
        clusterUsage.set(workstation.clusterId, usage);
    });

    for (const workstation of workstations) {
        if (!isEligible(workstation)) {
            result.set(workstation.id, null);
            continue;
        }

        const shortFrom = latest(new Date(now.getTime() - WS_SHORT_SESSIONS_WINDOW_MS), workstation.suspectDismissedAt);
        const shorts = signals.shortSessions.filter((session) =>
            session.host === workstation.host && session.endAt >= shortFrom);
        const shortUsers = new Set(shorts.map((session) => session.login));

        if (shorts.length >= WS_SHORT_SESSIONS_THRESHOLD && shortUsers.size >= WS_SHORT_SESSIONS_MIN_USERS) {
            result.set(workstation.id, WsSuspectReason.SHORT_SESSIONS);
            continue;
        }

        const usage = clusterUsage.get(workstation.clusterId);
        const clusterBusy = usage !== undefined &&
            usage.eligible >= WS_IDLE_MIN_CLUSTER_SIZE &&
            usage.used / usage.eligible >= WS_IDLE_CLUSTER_USAGE_RATIO;

        const idle = hasEnoughData &&
            clusterBusy &&
            workstation.createdAt <= idleFrom &&
            (!workstation.suspectDismissedAt || workstation.suspectDismissedAt <= idleFrom) &&
            !signals.usedHosts.has(workstation.host);

        result.set(workstation.id, idle ? WsSuspectReason.IDLE_WHILE_BUSY : null);
    }

    return result;
}
