import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import {
    PsCompensationStatus,
    PsIncidentStatus,
    PsIncidentType,
    PsReportCategory,
    PsReportStatus,
    PsReservationStatus,
    PsSanctionType,
} from '../../../../generated/prisma/enums';

import { NotificationsService } from '../../notifications/notifications.service';
import { ADMIN_ROUTES, APP_ROUTES } from '../../notifications/frontend-routes';
import { addMinutes } from '../domain/schedule';

import { PsSettingsService } from './ps-settings.service';

// Lembretes (minutos)
const START_REMINDER_MIN = 15; // "A tua reserva começa às…"
const PICKUP_WARNING_AFTER_MIN = 5; // "Ainda não levantaste a consola" (antes de ser marcada como falta)
const ENDING_REMINDER_MIN = 10; // "A sessão termina às…"
const OVERDUE_AFTER_MIN = 5; // "Devolução em atraso"
const EXPIRY_LOOKBACK_MS = 24 * 60 * 60 * 1000; // Fins de prazo ainda por avisar (ex.: a API esteve parada)

// Rotas dos frontends (ver os guias de frontend da PlayStation)
const APP_RESERVATIONS = APP_ROUTES.psReservations;
const APP_SANCTIONS = APP_ROUTES.psRules;
const APP_ELIGIBILITY = APP_ROUTES.psEligibility;
const APP_REPORTS = APP_ROUTES.psRules;
const ADMIN_REPORTS = ADMIN_ROUTES.psReports;

// Aviso no ecrã bloqueado para assuntos disciplinares: o detalhe só aparece dentro da app
const DISCIPLINE_PUSH = {
    title: 'PlayStation',
    body: 'Há uma actualização sobre o teu acesso à PlayStation. Abre a app para ver.',
};

const SANCTION_LABELS: Record<PsSanctionType, string> = {
    ACCESS_SUSPENSION: 'Suspensão do acesso',
    WARNING: 'Admoestação',
    COMPENSATION: 'Indemnização',
    OTHER: 'Medida disciplinar',
};

const INCIDENT_LABELS: Record<PsIncidentType, string> = {
    DAMAGE: 'Dano',
    LOSS: 'Perda',
    MISUSE: 'Má utilização',
    TECHNICAL: 'Problema técnico',
};

const COMPENSATION_LABELS: Record<PsCompensationStatus, string> = {
    NOT_APPLICABLE: 'sem indemnização',
    PENDING: 'indemnização pendente',
    PAID: 'indemnização paga',
    WAIVED: 'indemnização dispensada',
};

const REPORT_CATEGORY_LABELS: Record<PsReportCategory, string> = {
    CONDUCT: 'Comportamento',
    DAMAGE: 'Danos',
    RULES: 'Regras de utilização',
    CONTENT: 'Conteúdo dos jogos',
    OTHER: 'Outro',
};

const truncate = (text: string, max = 140) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const reservationSelect = {
    id: true,
    userId: true,
    startsAt: true,
    endsAt: true,
    durationMin: true,
    cancelReason: true,
    cancelledById: true,
    console: { select: { name: true } },
    participants: { select: { userId: true } },
} as const;

type ReservationInfo = {
    id: string;
    userId: string;
    startsAt: Date;
    endsAt: Date;
    durationMin: number;
    cancelReason: string | null;
    console: { name: string };
    participants: { userId: string }[];
};

// Notificações da PlayStation. Os métodos de acontecimentos são chamados sem await
// (depois de a transacção terminar) e nunca lançam erros.
@Injectable()
export class PsNotificationsService {
    private readonly logger = new Logger(PsNotificationsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
        private readonly settings: PsSettingsService,
    ) { }

    /*
     * ============================================================
     * RESERVAS
     * ============================================================
     */

    // Os participantes não escolheram estar na reserva: avisá-los
    reservationCreated(reservationId: string): void {
        this.run('reservationCreated', async () => {
            const tz = await this.timezone();
            const reservation = await this.loadReservation(reservationId);

            if (!reservation) {
                return;
            }

            const owner = await this.prisma.user.findUnique({
                where: { id: reservation.userId },
                select: { displayName: true },
            });

            await this.notifications.notify({
                userIds: this.people(reservation).filter((userId) => userId !== reservation.userId),
                type: 'PS_RESERVATION_UPDATE',
                title: '🎮 Foste incluído numa reserva',
                body: `${owner?.displayName ?? 'Um cadete'} reservou a PlayStation para ${this.when(reservation.startsAt, tz)} ` +
                    `(${reservation.durationMin} min) e incluiu-te.`,
                url: APP_RESERVATIONS,
                tag: `ps-res-${reservation.id}`,
                data: { reservationId: reservation.id },
            });
        });
    }

    // Avisa todos os envolvidos, excepto quem cancelou
    reservationsCancelled(reservationIds: string[], actorId: string | null): void {
        if (reservationIds.length === 0) {
            return;
        }

        this.run('reservationsCancelled', async () => {
            const tz = await this.timezone();
            const reservations = await this.prisma.psReservation.findMany({
                where: { id: { in: reservationIds }, status: PsReservationStatus.CANCELLED },
                select: reservationSelect,
            });

            for (const reservation of reservations) {
                await this.notifications.notify({
                    userIds: this.people(reservation).filter((userId) => userId !== actorId),
                    type: 'PS_RESERVATION_UPDATE',
                    title: 'Reserva da PlayStation cancelada',
                    body: truncate(`A reserva de ${this.when(reservation.startsAt, tz)} foi cancelada. ` +
                        `Motivo: ${reservation.cancelReason ?? 'não indicado'}`),
                    url: APP_RESERVATIONS,
                    tag: `ps-res-${reservation.id}`,
                    data: { reservationId: reservation.id },
                });
            }
        });
    }

    noShow(reservationId: string): void {
        this.run('noShow', async () => {
            const tz = await this.timezone();
            const reservation = await this.loadReservation(reservationId);

            if (!reservation) {
                return;
            }

            await this.notifications.notify({
                userIds: this.people(reservation),
                type: 'PS_RESERVATION_UPDATE',
                title: 'Reserva marcada como falta',
                body: `A consola da reserva de ${this.when(reservation.startsAt, tz)} não foi levantada a tempo.`,
                url: APP_RESERVATIONS,
                tag: `ps-res-${reservation.id}`,
                data: { reservationId: reservation.id },
            });
        });
    }

    extended(reservationId: string, minutes: number): void {
        this.run('extended', async () => {
            const tz = await this.timezone();
            const reservation = await this.loadReservation(reservationId);

            if (!reservation) {
                return;
            }

            await this.notifications.notify({
                userIds: this.people(reservation),
                type: 'PS_RESERVATION_UPDATE',
                title: `⏱️ Sessão prolongada até às ${this.time(reservation.endsAt, tz)}`,
                body: `Mais ${minutes} minutos na consola ${reservation.console.name}.`,
                url: APP_RESERVATIONS,
                tag: `ps-res-${reservation.id}`,
                data: { reservationId: reservation.id },
            });
        });
    }

    /*
     * ============================================================
     * INCIDENTES (danos)
     * ============================================================
     */

    incidentOpened(incidentId: string): void {
        this.run('incidentOpened', async () => {
            const incident = await this.prisma.psIncident.findUnique({ where: { id: incidentId } });

            if (!incident?.responsibleUserId) {
                return;
            }

            const cost = incident.estimatedCost ? ` Valor estimado: ${this.kz(incident.estimatedCost.toString())}.` : '';

            await this.notifications.notify({
                userIds: [incident.responsibleUserId],
                type: 'PS_INCIDENT',
                title: `Incidente na PlayStation: ${INCIDENT_LABELS[incident.type]}`,
                body: truncate(`${incident.description}.${cost}`),
                url: APP_RESERVATIONS,
                tag: `ps-incident-${incident.id}`,
                data: { incidentId: incident.id },
                push: DISCIPLINE_PUSH,
            });
        });
    }

    // Só quando muda algo que interessa ao responsável: valor, indemnização ou resolução
    incidentUpdated(
        incidentId: string,
        before: { status: PsIncidentStatus; compensationStatus: PsCompensationStatus; estimatedCost: string | null },
    ): void {
        this.run('incidentUpdated', async () => {
            const incident = await this.prisma.psIncident.findUnique({ where: { id: incidentId } });

            if (!incident?.responsibleUserId) {
                return;
            }

            const cost = incident.estimatedCost?.toString() ?? null;
            const changes: string[] = [];

            if (cost !== before.estimatedCost && cost) {
                changes.push(`valor estimado: ${this.kz(cost)}`);
            }

            if (incident.compensationStatus !== before.compensationStatus) {
                changes.push(COMPENSATION_LABELS[incident.compensationStatus]);
            }

            if (incident.status === PsIncidentStatus.RESOLVED && before.status !== PsIncidentStatus.RESOLVED) {
                changes.push(`resolvido${incident.resolutionNote ? `: ${incident.resolutionNote}` : ''}`);
            }

            if (changes.length === 0) {
                return;
            }

            await this.notifications.notify({
                userIds: [incident.responsibleUserId],
                type: 'PS_INCIDENT',
                title: `Incidente na PlayStation actualizado: ${INCIDENT_LABELS[incident.type]}`,
                body: truncate(`Actualização: ${changes.join('; ')}.`),
                url: APP_RESERVATIONS,
                tag: `ps-incident-${incident.id}`,
                data: { incidentId: incident.id },
                push: DISCIPLINE_PUSH,
            });
        });
    }

    /*
     * ============================================================
     * DISCIPLINA E ACESSO
     * ============================================================
     */

    sanctionCreated(sanctionId: string): void {
        this.run('sanctionCreated', async () => {
            const tz = await this.timezone();
            const sanction = await this.prisma.psSanction.findUnique({ where: { id: sanctionId } });

            if (!sanction) {
                return;
            }

            const until = sanction.endsAt ? ` Até ${this.when(sanction.endsAt, tz)}.` : '';

            await this.notifications.notify({
                userIds: [sanction.userId],
                type: 'PS_DISCIPLINE',
                title: `Medida disciplinar: ${SANCTION_LABELS[sanction.type]}`,
                body: truncate(`${sanction.reason}${sanction.articleViolated ? ` (${sanction.articleViolated})` : ''}.${until}`),
                url: APP_SANCTIONS,
                tag: `ps-sanction-${sanction.id}`,
                data: { sanctionId: sanction.id },
                push: DISCIPLINE_PUSH,
            });
        });
    }

    sanctionRevoked(sanctionId: string): void {
        this.run('sanctionRevoked', async () => {
            const sanction = await this.prisma.psSanction.findUnique({ where: { id: sanctionId } });

            if (!sanction) {
                return;
            }

            await this.notifications.notify({
                userIds: [sanction.userId],
                type: 'PS_DISCIPLINE',
                title: `Medida disciplinar revogada: ${SANCTION_LABELS[sanction.type]}`,
                body: truncate(sanction.revokeReason ?? 'A medida foi revogada.'),
                url: APP_SANCTIONS,
                tag: `ps-sanction-${sanction.id}`,
                data: { sanctionId: sanction.id },
                push: DISCIPLINE_PUSH,
            });
        });
    }

    accessOverrideSet(userId: string): void {
        this.run('accessOverrideSet', async () => {
            const tz = await this.timezone();
            const override = await this.prisma.psEligibilityOverride.findUnique({ where: { userId } });

            if (!override) {
                return;
            }

            const until = override.expiresAt ? ` Até ${this.when(override.expiresAt, tz)}.` : '';

            await this.notifications.notify({
                userIds: [userId],
                type: 'PS_DISCIPLINE',
                title: override.mode === 'ALLOW'
                    ? 'Acesso à PlayStation concedido pelo staff'
                    : 'Acesso à PlayStation restringido pelo staff',
                body: truncate(`${override.reason}.${until}`),
                url: APP_ELIGIBILITY,
                tag: `ps-override-${userId}`,
                push: DISCIPLINE_PUSH,
            });
        });
    }

    accessOverrideRemoved(userId: string): void {
        this.run('accessOverrideRemoved', async () => {
            await this.notifications.notify({
                userIds: [userId],
                type: 'PS_DISCIPLINE',
                title: 'Excepção ao acesso à PlayStation removida',
                body: 'O teu acesso volta a depender apenas dos critérios normais.',
                url: APP_ELIGIBILITY,
                tag: `ps-override-${userId}`,
                push: DISCIPLINE_PUSH,
            });
        });
    }

    reportCreated(reportId: string): void {
        this.run('reportCreated', async () => {
            const report = await this.prisma.psReport.findUnique({ where: { id: reportId } });

            if (!report) {
                return;
            }

            // Sem identificar quem denunciou nem quem foi denunciado no aviso
            await this.notifications.notifyStaff({
                type: 'PS_REPORT_CREATED',
                title: '🚩 Nova denúncia na PlayStation',
                body: `${REPORT_CATEGORY_LABELS[report.category]}${report.isAnonymous ? ' (anónima)' : ''}. Abre o painel para analisar.`,
                url: ADMIN_REPORTS,
                tag: `ps-report-${report.id}`,
                data: { reportId: report.id },
            });
        });
    }

    // Só quando a análise termina, e só em denúncias não anónimas
    reportClosed(reportId: string): void {
        this.run('reportClosed', async () => {
            const report = await this.prisma.psReport.findUnique({ where: { id: reportId } });

            if (!report?.reporterId) {
                return;
            }

            if (report.status !== PsReportStatus.RESOLVED && report.status !== PsReportStatus.DISMISSED) {
                return;
            }

            await this.notifications.notify({
                userIds: [report.reporterId],
                type: 'PS_DISCIPLINE',
                title: 'A tua denúncia foi analisada',
                body: truncate(report.resolutionNote ?? 'A análise terminou.'),
                url: APP_REPORTS,
                tag: `ps-report-${report.id}`,
                data: { reportId: report.id },
                push: DISCIPLINE_PUSH,
            });
        });
    }

    /*
     * ============================================================
     * LEMBRETES E FINS DE PRAZO (agendador, a cada minuto)
     * ============================================================
     */

    async sendReminders(now = new Date()): Promise<number> {
        const settings = await this.settings.get();
        const tz = settings.timezone;
        let sent = 0;

        // 1. A reserva começa em breve
        const starting = await this.prisma.psReservation.findMany({
            where: {
                status: PsReservationStatus.RESERVED,
                startsAt: { gt: now, lte: addMinutes(now, START_REMINDER_MIN) },
            },
            select: reservationSelect,
        });

        for (const reservation of starting) {
            sent += await this.once(`ps-start:${reservation.id}`, {
                userIds: this.people(reservation),
                type: 'PS_RESERVATION_REMINDER',
                title: `🎮 A tua reserva começa às ${this.time(reservation.startsAt, tz)}`,
                body: `Levanta a consola ${reservation.console.name} na recepção com o Passe de Identificação.`,
                url: APP_RESERVATIONS,
                tag: `ps-res-${reservation.id}`,
                data: { reservationId: reservation.id },
            });
        }

        // 2. Já começou e a consola ainda não foi levantada (antes de ser marcada como falta)
        const warnAfter = Math.min(PICKUP_WARNING_AFTER_MIN, Math.max(settings.noShowGraceMin - 1, 0));
        const notPickedUp = await this.prisma.psReservation.findMany({
            where: {
                status: PsReservationStatus.RESERVED,
                startsAt: {
                    lte: addMinutes(now, -warnAfter),
                    gt: addMinutes(now, -settings.noShowGraceMin),
                },
            },
            select: reservationSelect,
        });

        for (const reservation of notPickedUp) {
            const deadline = addMinutes(reservation.startsAt, settings.noShowGraceMin);

            sent += await this.once(`ps-pickup:${reservation.id}`, {
                userIds: this.people(reservation),
                type: 'PS_RESERVATION_REMINDER',
                title: '⏳ Ainda não levantaste a consola',
                body: `Se não a levantares até às ${this.time(deadline, tz)}, a reserva é marcada como falta.`,
                url: APP_RESERVATIONS,
                urgency: 'high',
                tag: `ps-res-${reservation.id}`,
                data: { reservationId: reservation.id },
            });
        }

        // 3. A sessão está a terminar (a chave inclui o fim: um prolongamento gera novo lembrete)
        const ending = await this.prisma.psReservation.findMany({
            where: {
                status: PsReservationStatus.CHECKED_OUT,
                endsAt: { gt: now, lte: addMinutes(now, ENDING_REMINDER_MIN) },
            },
            select: reservationSelect,
        });

        for (const reservation of ending) {
            sent += await this.once(`ps-ending:${reservation.id}:${reservation.endsAt.getTime()}`, {
                userIds: this.people(reservation),
                type: 'PS_RESERVATION_REMINDER',
                title: `⏰ A sessão termina às ${this.time(reservation.endsAt, tz)}`,
                body: `Devolve a consola ${reservation.console.name} na recepção a tempo.`,
                url: APP_RESERVATIONS,
                tag: `ps-res-${reservation.id}`,
                data: { reservationId: reservation.id },
            });
        }

        // 4. Devolução em atraso (só para quem levantou a consola)
        const overdue = await this.prisma.psReservation.findMany({
            where: {
                status: PsReservationStatus.CHECKED_OUT,
                endsAt: { lte: addMinutes(now, -OVERDUE_AFTER_MIN), gt: new Date(now.getTime() - EXPIRY_LOOKBACK_MS) },
            },
            select: reservationSelect,
        });

        for (const reservation of overdue) {
            sent += await this.once(`ps-overdue:${reservation.id}:${reservation.endsAt.getTime()}`, {
                userIds: [reservation.userId],
                type: 'PS_RESERVATION_REMINDER',
                title: '⚠️ Devolução da consola em atraso',
                body: `A sessão terminou às ${this.time(reservation.endsAt, tz)}. Devolve a consola ${reservation.console.name} na recepção.`,
                url: APP_RESERVATIONS,
                urgency: 'high',
                tag: `ps-res-${reservation.id}`,
                data: { reservationId: reservation.id },
            });
        }

        // 5. Medidas disciplinares que terminaram
        const endedSanctions = await this.prisma.psSanction.findMany({
            where: {
                revokedAt: null,
                endsAt: { lte: now, gt: new Date(now.getTime() - EXPIRY_LOOKBACK_MS) },
            },
        });

        for (const sanction of endedSanctions) {
            sent += await this.once(`ps-sanction-end:${sanction.id}`, {
                userIds: [sanction.userId],
                type: 'PS_DISCIPLINE',
                title: `Medida disciplinar terminada: ${SANCTION_LABELS[sanction.type]}`,
                body: 'O prazo da medida terminou.',
                url: APP_SANCTIONS,
                tag: `ps-sanction-${sanction.id}`,
                data: { sanctionId: sanction.id },
                push: DISCIPLINE_PUSH,
            });
        }

        // 6. Excepções ao acesso que expiraram
        const expiredOverrides = await this.prisma.psEligibilityOverride.findMany({
            where: { expiresAt: { lte: now, gt: new Date(now.getTime() - EXPIRY_LOOKBACK_MS) } },
        });

        for (const override of expiredOverrides) {
            sent += await this.once(`ps-override-end:${override.userId}:${override.expiresAt!.getTime()}`, {
                userIds: [override.userId],
                type: 'PS_DISCIPLINE',
                title: override.mode === 'ALLOW'
                    ? 'A excepção ao acesso à PlayStation terminou'
                    : 'A restrição ao acesso à PlayStation terminou',
                body: 'O teu acesso volta a depender apenas dos critérios normais.',
                url: APP_ELIGIBILITY,
                tag: `ps-override-${override.userId}`,
                push: DISCIPLINE_PUSH,
            });
        }

        return sent;
    }

    /*
     * ============================================================
     * AUXILIARES
     * ============================================================
     */

    private async once(key: string, input: Parameters<NotificationsService['notify']>[0]): Promise<number> {
        return (await this.notifications.notifyOnce(key, input)) ? 1 : 0;
    }

    private loadReservation(reservationId: string): Promise<ReservationInfo | null> {
        return this.prisma.psReservation.findUnique({ where: { id: reservationId }, select: reservationSelect });
    }

    // Dono e participantes, sem repetições
    private people(reservation: Pick<ReservationInfo, 'userId' | 'participants'>): string[] {
        return [...new Set([reservation.userId, ...reservation.participants.map((participant) => participant.userId)])];
    }

    // "16/10 às 14:30", no fuso da PlayStation (Africa/Luanda)
    private when(date: Date, timezone: string): string {
        const day = new Intl.DateTimeFormat('pt-PT', { timeZone: timezone, day: '2-digit', month: '2-digit' }).format(date);
        return `${day} às ${this.time(date, timezone)}`;
    }

    private time(date: Date, timezone: string): string {
        return new Intl.DateTimeFormat('pt-PT', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
    }

    private async timezone(): Promise<string> {
        return (await this.settings.get()).timezone;
    }

    private kz(value: string): string {
        return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(Number(value))} Kz`;
    }

    private run(name: string, task: () => Promise<void>): void {
        task().catch((error) => this.logger.error(
            `Falha nas notificações da PlayStation (${name})`,
            error instanceof Error ? error.stack : String(error),
        ));
    }
}
