import { Injectable, MessageEvent } from '@nestjs/common';
import { filter, interval, map, merge, Observable, Subject } from 'rxjs';

import {
    WsHealth,
    WsSuspectReason,
    WsTicketEventType,
    WsTicketStatus,
} from '../../../../generated/prisma/enums';

export type WsLiveEvent =
    | {
        type: 'health';
        workstationId: string;
        clusterId: string;
        health: WsHealth;
        activeIssues: number;
    }
    | {
        type: 'occupancy';
        workstationId: string;
        clusterId: string;
        occupied: boolean;
        login: string | null;
        since: string | null;
    }
    | {
        // Qualquer mudança num ticket: o ecrã volta a pedir a fila ou o detalhe
        type: 'ticket';
        ticketId: string;
        ticketNumber: number;
        workstationId: string;
        clusterId: string;
        action: WsTicketEventType;
        status: WsTicketStatus;
        confirmationsCount: number;
        assigneeId: string | null;
    }
    | {
        type: 'suspect';
        workstationId: string;
        clusterId: string;
        suspect: boolean;
        reason: WsSuspectReason | null;
    };

interface Envelope {
    event: WsLiveEvent;
    staffOnly: boolean;
}

const HEARTBEAT_MS = 25_000; // Mantém a ligação aberta em proxies que fecham ligações inactivas

// Actualizações em tempo real (Server-Sent Events) para o mapa, a fila e o detalhe dos tickets.
// Em memória: chega enquanto a API corre numa só instância. Com várias instâncias,
// trocar o Subject por Redis pub/sub.
@Injectable()
export class WsLiveService {
    private readonly events = new Subject<Envelope>();

    // staffOnly: notas internas e postos suspeitos não chegam aos cadetes
    publish(event: WsLiveEvent, options: { staffOnly?: boolean } = {}): void {
        this.events.next({ event, staffOnly: options.staffOnly ?? false });
    }

    stream(options: { clusterId?: string; isStaff: boolean }): Observable<MessageEvent> {
        const updates = this.events.pipe(
            filter(({ event, staffOnly }) =>
                (!staffOnly || options.isStaff) &&
                (!options.clusterId || event.clusterId === options.clusterId)),
            map(({ event }): MessageEvent => ({ type: event.type, data: event })),
        );

        const heartbeat = interval(HEARTBEAT_MS).pipe(
            map((): MessageEvent => ({ type: 'heartbeat', data: { at: new Date().toISOString() } })),
        );

        return merge(updates, heartbeat);
    }
}
