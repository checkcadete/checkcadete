import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import {
    WsTicketCategory,
    WsTicketImpact,
    WsTicketStatus,
} from '../../../../generated/prisma/enums';

import { NotificationsService } from '../../notifications/notifications.service';
import { ADMIN_ROUTES, APP_ROUTES } from '../../notifications/frontend-routes';
import { ACTIVE_STATUSES } from '../domain/ticket-workflow';
import { WS_SLA_HOURS } from '../workstations.constants';

const CATEGORY_LABELS: Record<WsTicketCategory, string> = {
    PERIPHERALS: 'Teclado, rato e periféricos',
    DISPLAY: 'Ecrã',
    NETWORK: 'Rede / Internet',
    LOGIN_SESSION: 'Login e sessão',
    SYSTEM_SOFTWARE: 'Sistema e programas',
    HARDWARE: 'Computador',
    FURNITURE_POWER: 'Cadeira, mesa ou tomada',
    OTHER: 'Outro',
};

// Os mesmos textos dos guias de frontend (secção 6 do guia da app)
const SUBCATEGORY_LABELS: Record<string, string> = {
    KEYBOARD: 'teclado',
    MOUSE: 'rato',
    HEADPHONES: 'auscultadores',
    USB_PORT: 'porta USB',
    WEBCAM: 'câmara',
    NO_SIGNAL: 'sem imagem',
    FLICKERING: 'imagem a piscar',
    DEAD_PIXELS: 'píxeis mortos',
    BROKEN_SCREEN: 'ecrã partido',
    CABLE: 'cabo',
    NO_INTERNET: 'sem internet',
    SLOW: 'lento',
    LOGIN_LOOP: 'volta sempre ao login',
    SESSION_LOCKED: 'sessão bloqueada',
    HOME_FULL: 'home cheio',
    CANNOT_LOGOUT: 'não consegue sair',
    FROZEN: 'bloqueia',
    MISSING_SOFTWARE: 'falta um programa',
    UPDATE_STUCK: 'actualização presa',
    NO_POWER: 'não liga',
    NOISE: 'barulho estranho',
    OVERHEATING: 'aquece muito',
    RANDOM_REBOOT: 'reinicia sozinho',
    CHAIR: 'cadeira',
    DESK: 'mesa',
    POWER_SOCKET: 'tomada',
};

// Acima deste número de tickets fora do prazo, envia-se um resumo em vez de um aviso por ticket
const SLA_SUMMARY_THRESHOLD = 3;
const HOUR_MS = 60 * 60 * 1000;

// Rotas dos frontends (ver os guias de frontend do SGA)
const appTicketUrl = APP_ROUTES.helpdeskTicket;
const adminTicketUrl = ADMIN_ROUTES.wsTicket;

const truncate = (text: string, max = 140) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

type TicketInfo = NonNullable<Awaited<ReturnType<WsNotificationsService['loadTicket']>>>;

// Notificações do SGA: quem recebe o quê, com que texto e para onde aponta.
// Os métodos públicos são chamados sem await (fire-and-forget) e nunca lançam erros.
@Injectable()
export class WsNotificationsService {
    private readonly logger = new Logger(WsNotificationsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
    ) { }

    // Novo reporte: o staff só é avisado quando a máquina não dá para usar
    ticketCreated(ticketId: string): void {
        this.run('ticketCreated', async () => {
            const ticket = await this.loadTicket(ticketId);

            if (!ticket || ticket.impact !== WsTicketImpact.BLOCKING) {
                return;
            }

            await this.notifications.notifyStaff({
                type: 'WS_TICKET_BLOCKING_CREATED',
                title: `🔴 Posto ${ticket.workstation.host} inutilizável`,
                body: `#${ticket.number} · ${this.problem(ticket)} · ${ticket.workstation.cluster.name}`,
                url: adminTicketUrl(ticket.id),
                urgency: 'high',
                tag: `ws-ticket-${ticket.number}`,
                data: { ticketId: ticket.id },
            });
        });
    }

    // Mudança de estado feita pelo staff
    statusChanged(ticketId: string, status: WsTicketStatus): void {
        this.run('statusChanged', async () => {
            const ticket = await this.loadTicket(ticketId);

            if (!ticket) {
                return;
            }

            if (status === WsTicketStatus.RESOLVED) {
                await this.notifications.notify({
                    userIds: [ticket.reporterId],
                    type: 'WS_TICKET_RESOLVED',
                    title: `✅ O teu reporte #${ticket.number} foi resolvido`,
                    body: truncate(`Posto ${ticket.workstation.host}: ${ticket.resolutionNote ?? 'reparado'}. Confirma se ficou bem.`),
                    url: appTicketUrl(ticket.id),
                    tag: `ws-ticket-${ticket.number}`,
                    data: { ticketId: ticket.id },
                });

                await this.notifications.notify({
                    userIds: this.confirmers(ticket),
                    type: 'WS_TICKET_RESOLVED',
                    title: `✅ Posto ${ticket.workstation.host} reparado`,
                    body: `O problema que confirmaste (#${ticket.number} · ${this.problem(ticket)}) foi resolvido.`,
                    url: appTicketUrl(ticket.id),
                    tag: `ws-ticket-${ticket.number}`,
                    data: { ticketId: ticket.id },
                });
            }

            if (status === WsTicketStatus.REJECTED) {
                await this.notifications.notify({
                    userIds: [ticket.reporterId],
                    type: 'WS_TICKET_REJECTED',
                    title: `Reporte #${ticket.number} não aceite`,
                    body: truncate(`Posto ${ticket.workstation.host}: ${ticket.rejectReason ?? 'sem motivo indicado'}.`),
                    url: appTicketUrl(ticket.id),
                    tag: `ws-ticket-${ticket.number}`,
                    data: { ticketId: ticket.id },
                });
            }
        });
    }

    // O cadete disse que o problema continua: avisa o responsável (ou todo o staff, se não houver)
    reopened(ticketId: string, comment: string | null): void {
        this.run('reopened', async () => {
            const ticket = await this.loadTicket(ticketId);

            if (!ticket) {
                return;
            }

            const input = {
                type: 'WS_TICKET_REOPENED' as const,
                title: `↩️ Ticket #${ticket.number} reaberto`,
                body: truncate(`O cadete indicou que o problema no posto ${ticket.workstation.host} continua${comment ? `: ${comment}` : '.'}`),
                url: adminTicketUrl(ticket.id),
                tag: `ws-ticket-${ticket.number}`,
                data: { ticketId: ticket.id },
            };

            await (ticket.assigneeId
                ? this.notifications.notify({ ...input, userIds: [ticket.assigneeId] })
                : this.notifications.notifyStaff(input));
        });
    }

    // Atribuição feita por outra pessoa (assumir o próprio ticket não gera aviso)
    assigned(ticketId: string, actorId: string): void {
        this.run('assigned', async () => {
            const ticket = await this.loadTicket(ticketId);

            if (!ticket?.assigneeId || ticket.assigneeId === actorId) {
                return;
            }

            const actor = await this.prisma.user.findUnique({ where: { id: actorId }, select: { displayName: true } });

            await this.notifications.notify({
                userIds: [ticket.assigneeId],
                type: 'WS_TICKET_ASSIGNED',
                title: `📌 Ticket #${ticket.number} atribuído a ti`,
                body: `${ticket.workstation.host} · ${this.problem(ticket)}${actor ? ` · por ${actor.displayName}` : ''}`,
                url: adminTicketUrl(ticket.id),
                tag: `ws-ticket-${ticket.number}`,
                data: { ticketId: ticket.id },
            });
        });
    }

    // Comentário público do staff: avisa quem reportou e quem confirmou
    commented(ticketId: string, comment: string, actorId: string): void {
        this.run('commented', async () => {
            const ticket = await this.loadTicket(ticketId);

            if (!ticket) {
                return;
            }

            await this.notifications.notify({
                userIds: [ticket.reporterId, ...this.confirmers(ticket)].filter((userId) => userId !== actorId),
                type: 'WS_TICKET_COMMENT',
                title: `💬 Novo comentário no reporte #${ticket.number}`,
                body: truncate(comment),
                url: appTicketUrl(ticket.id),
                tag: `ws-ticket-${ticket.number}`,
                data: { ticketId: ticket.id },
            });
        });
    }

    // Postos marcados como suspeitos nesta avaliação: um só aviso para o staff
    suspectsDetected(hosts: string[]): void {
        if (hosts.length === 0) {
            return;
        }

        this.run('suspectsDetected', async () => {
            const shown = hosts.slice(0, 5).join(', ');

            await this.notifications.notifyStaff({
                type: 'WS_SUSPECT_DETECTED',
                title: `⚠️ ${hosts.length} posto(s) suspeito(s)`,
                body: `${shown}${hosts.length > 5 ? '…' : ''}: sinais de avaria que ninguém reportou. Verifica no painel.`,
                url: ADMIN_ROUTES.wsSuspects,
                tag: 'ws-suspects',
            });
        });
    }

    // Tickets sem resposta ou fora do prazo de resolução. Cada ticket só gera um aviso de cada tipo.
    async checkSla(now = new Date()): Promise<number> {
        const ackLimit = new Date(now.getTime() - WS_SLA_HOURS.acknowledge * HOUR_MS);

        const unacknowledged = await this.prisma.wsTicket.findMany({
            where: {
                status: { in: ACTIVE_STATUSES },
                acknowledgedAt: null,
                ackSlaNotifiedAt: null,
                createdAt: { lt: ackLimit },
            },
            include: { workstation: { select: { host: true } } },
        });

        const overdueCandidates = await this.prisma.wsTicket.findMany({
            where: {
                status: { in: ACTIVE_STATUSES },
                resolveSlaNotifiedAt: null,
                createdAt: { lt: new Date(now.getTime() - WS_SLA_HOURS.resolve.BLOCKING * HOUR_MS) },
            },
            include: { workstation: { select: { host: true } } },
        });

        const overdue = overdueCandidates.filter((ticket) =>
            now.getTime() - ticket.createdAt.getTime() > WS_SLA_HOURS.resolve[ticket.impact] * HOUR_MS);

        // Marca primeiro (com a condição): duas execuções ao mesmo tempo não avisam duas vezes
        const ack = unacknowledged.length > 0
            ? await this.prisma.wsTicket.updateMany({
                where: { id: { in: unacknowledged.map((ticket) => ticket.id) }, ackSlaNotifiedAt: null },
                data: { ackSlaNotifiedAt: now },
            })
            : { count: 0 };

        const late = overdue.length > 0
            ? await this.prisma.wsTicket.updateMany({
                where: { id: { in: overdue.map((ticket) => ticket.id) }, resolveSlaNotifiedAt: null },
                data: { resolveSlaNotifiedAt: now },
            })
            : { count: 0 };

        if (ack.count > 0) {
            await this.notifySlaGroup(
                unacknowledged,
                null,
                (ticket) => `⏰ Ticket #${ticket.number} sem resposta há mais de ${WS_SLA_HOURS.acknowledge} h`,
                (count) => `⏰ ${count} tickets sem resposta há mais de ${WS_SLA_HOURS.acknowledge} h`,
            );
        }

        if (late.count > 0) {
            // Os atrasados vão para o responsável; os que não têm responsável, para todo o staff
            const byAssignee = new Map<string | null, typeof overdue>();
            overdue.forEach((ticket) => byAssignee.set(ticket.assigneeId, [...(byAssignee.get(ticket.assigneeId) ?? []), ticket]));

            for (const [assigneeId, tickets] of byAssignee) {
                await this.notifySlaGroup(
                    tickets,
                    assigneeId,
                    (ticket) => `⏰ Ticket #${ticket.number} passou o prazo de resolução`,
                    (count) => `⏰ ${count} tickets passaram o prazo de resolução`,
                );
            }
        }

        return ack.count + late.count;
    }

    /*
     * ============================================================
     * AUXILIARES
     * ============================================================
     */

    private async notifySlaGroup(
        tickets: { id: string; number: number; workstation: { host: string } }[],
        assigneeId: string | null,
        singleTitle: (ticket: { number: number }) => string,
        summaryTitle: (count: number) => string,
    ): Promise<void> {
        const send = (input: { title: string; body: string; url: string; tag: string; data?: Record<string, unknown> }) =>
            assigneeId
                ? this.notifications.notify({ ...input, type: 'WS_TICKET_SLA', userIds: [assigneeId] })
                : this.notifications.notifyStaff({ ...input, type: 'WS_TICKET_SLA' });

        if (tickets.length > SLA_SUMMARY_THRESHOLD) {
            await send({
                title: summaryTitle(tickets.length),
                body: tickets.slice(0, 6).map((ticket) => `#${ticket.number} (${ticket.workstation.host})`).join(', '),
                url: ADMIN_ROUTES.wsTickets,
                tag: 'ws-sla',
            });
            return;
        }

        for (const ticket of tickets) {
            await send({
                title: singleTitle(ticket),
                body: `Posto ${ticket.workstation.host}. Abre o ticket para o tratar.`,
                url: adminTicketUrl(ticket.id),
                tag: `ws-ticket-${ticket.number}`,
                data: { ticketId: ticket.id },
            });
        }
    }

    private loadTicket(ticketId: string) {
        return this.prisma.wsTicket.findUnique({
            where: { id: ticketId },
            include: {
                workstation: { select: { host: true, cluster: { select: { name: true } } } },
                confirmations: { select: { userId: true } },
            },
        });
    }

    private confirmers(ticket: TicketInfo): string[] {
        return ticket.confirmations.map((confirmation) => confirmation.userId).filter((userId) => userId !== ticket.reporterId);
    }

    private problem(ticket: TicketInfo): string {
        return ticket.subcategory
            ? `${CATEGORY_LABELS[ticket.category]} (${SUBCATEGORY_LABELS[ticket.subcategory] ?? ticket.subcategory.toLowerCase()})`
            : CATEGORY_LABELS[ticket.category];
    }

    private run(name: string, task: () => Promise<void>): void {
        task().catch((error) => this.logger.error(
            `Falha nas notificações do SGA (${name})`,
            error instanceof Error ? error.stack : String(error),
        ));
    }
}
