import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,

    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';
import type { PsReservation, PsSettings } from '../../../../generated/prisma/client';
import {
    PsIncidentType,
    PsReservationStatus,
    PsReturnCondition,
} from '../../../../generated/prisma/enums';

import {
    addMinutes,
    computeFreeSlots,
    getLocalParts,
    localToUtc,
    parseHHMM,
    validateReservationWindow,
    type ScheduleSettings,
} from '../domain/schedule';
import {
    DAILY_USAGE_STATUSES,
    OCCUPYING_STATUSES,
    assertTransition,
    checkOutWindowError,
    type ReservationAction,
} from '../domain/reservation-workflow';
import { lockReservations, paginate } from '../playstation.utils';

import { PsSettingsService } from './ps-settings.service';
import { PsEligibilityService } from './ps-eligibility.service';
import { PsAuditService } from './ps-audit.service';
import { PsUsersService } from './ps-users.service';
import { PsNotificationsService } from './ps-notifications.service';

import {
    CancelReservationDto,
    CheckOutDto,
    CreateReservationDto,
    ExtendDto,
    MyReservationsQueryDto,
    ReturnDto,
    StaffReservationsQueryDto,
} from '../dto/reservation.dto';

const reservationInclude = {
    console: { select: { id: true, name: true } },
    game: { select: { id: true, title: true } },
    participants: {
        include: {
            user: { select: { id: true, intraId: true, login: true, displayName: true, imageUrl: true } },
        },
        orderBy: { createdAt: 'asc' as const },
    },
} as const;

type ReservationWithParticipants = Prisma.PsReservationGetPayload<{ include: typeof reservationInclude }>;

function toSchedule(settings: PsSettings): ScheduleSettings {
    return settings;
}

function nextDateKey(dateKey: string): string {
    const [year, month, day] = dateKey.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

export function localDayRange(dateKey: string, timezone: string) {
    return {
        startsAt: localToUtc(dateKey, 0, timezone),
        endsAt: localToUtc(nextDateKey(dateKey), 0, timezone),
    };
}

@Injectable()
export class PsReservationsService {

    constructor(
        private readonly prisma: PrismaService,
        private readonly settingsService: PsSettingsService,
        private readonly eligibility: PsEligibilityService,
        private readonly audit: PsAuditService,
        private readonly users: PsUsersService,
        private readonly notifier: PsNotificationsService,
    ) { }

    /*
     * ============================================================
     * DISPONIBILIDADE
     * ============================================================
     */

    async availability(dateKey: string) {
        const settings = await this.settingsService.get();
        const now = new Date();
        const day = localDayRange(dateKey, settings.timezone);
        const weekday = getLocalParts(localToUtc(dateKey, 12 * 60, settings.timezone), settings.timezone).weekday;
        const isOpenDay = settings.openWeekdays.includes(weekday);

        const [consoles, reservations, blackouts] = await Promise.all([
            this.prisma.psConsole.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
            this.prisma.psReservation.findMany({
                where: {
                    status: { in: OCCUPYING_STATUSES },
                    startsAt: { lt: day.endsAt },
                    endsAt: { gt: day.startsAt },
                },
                select: { consoleId: true, startsAt: true, endsAt: true },
            }),
            this.findBlackouts(day.startsAt, day.endsAt),
        ]);

        return {
            success: true,
            data: {
                date: dateKey,
                timezone: settings.timezone,
                isOpenDay,
                openTime: settings.openTime,
                closeTime: settings.closeTime,
                slotStepMin: settings.slotStepMin,
                maxDailyMin: settings.maxDailyMin,
                minAdvanceMin: settings.minAdvanceMin,
                blackouts: blackouts.map(({ startsAt, endsAt, reason }) => ({ startsAt, endsAt, reason })),
                consoles: consoles.map((console) => {
                    // Os períodos ocupados não identificam quem reservou
                    const busy = [
                        ...reservations
                            .filter((reservation) => reservation.consoleId === console.id)
                            .map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
                        ...blackouts.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
                    ];

                    return {
                        id: console.id,
                        name: console.name,
                        busy: busy.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()),
                        free: isOpenDay ? computeFreeSlots(dateKey, toSchedule(settings), busy, now) : [],
                    };
                }),
            },
        };
    }

    /*
     * ============================================================
     * CADETE
     * ============================================================
     */

    async create(userId: string, dto: CreateReservationDto) {
        const settings = await this.settingsService.get();
        const now = new Date();
        const startsAt = new Date(dto.startsAt);

        if (Number.isNaN(startsAt.getTime())) {
            throw new BadRequestException('startsAt não é uma data válida.');
        }

        const endsAt = addMinutes(startsAt, dto.durationMin);
        const blackouts = await this.findBlackouts(startsAt, endsAt);
        const windowError = validateReservationWindow(
            { startsAt, durationMin: dto.durationMin },
            toSchedule(settings),
            now,
            blackouts,
        );

        if (windowError) {
            throw new BadRequestException(windowError);
        }

        const participantLogins = [...new Set((dto.participantLogins ?? []).map((login) => login.trim().toLowerCase()))];
        const participantUsers = await Promise.all(participantLogins.map(async (login) => {
            const participant = await this.users.findByLogin(login);

            if (!participant) {
                throw new NotFoundException(
                    `O utilizador ${login} não existe na CheckCadete (nunca fez login).`,
                );
            }

            return participant;
        }));
        const participantIds = [...new Set([userId, ...participantUsers.map((participant) => participant.id)])];

        let selectedGame: { maxPlayers: number } | null = null;
        if (dto.gameId) {
            selectedGame = await this.prisma.psGame.findFirst({
                where: { id: dto.gameId, active: true },
                select: { maxPlayers: true },
            });

            if (!selectedGame) {
                throw new BadRequestException('O jogo escolhido não existe ou não está aprovado.');
            }
        }

        const maxPlayers = selectedGame?.maxPlayers ?? 16;
        if (participantIds.length > maxPlayers) {
            throw new BadRequestException(
                `O jogo escolhido permite no máximo ${maxPlayers} jogadores, incluindo o responsável pela reserva.`,
            );
        }

        const eligibilityResults = await Promise.all(
            participantIds.map((participantId) => this.eligibility.check(participantId)),
        );
        const ineligible = eligibilityResults
            .map((result, index) => ({ result, userId: participantIds[index] }))
            .filter(({ result }) => !result.eligible);

        if (ineligible.length > 0) {
            const first = ineligible[0];
            const participant = participantUsers.find((item) => item.id === first.userId);
            throw new ForbiddenException({
                message: participant
                    ? `O participante ${participant.login} não cumpre os critérios de acesso à PlayStation (Art. 3.º).`
                    : 'Não cumpres os critérios de acesso à PlayStation (Art. 3.º).',
                participantLogin: participant?.login ?? null,
                criteria: first.result.criteria.filter((criterion) => !criterion.passed),
                override: first.result.override,
                blockedBy: first.result.blockedBy,
            });
        }

        const reservation = await this.prisma.$transaction(async (tx) => {
            await lockReservations(tx);

            const upcoming = await tx.psReservation.count({
                where: {
                    userId,
                    status: { in: OCCUPYING_STATUSES },
                    endsAt: { gt: now },
                },
            });

            if (upcoming >= settings.maxUpcomingPerUser) {
                throw new ConflictException(
                    settings.maxUpcomingPerUser === 1
                        ? 'Já tens uma reserva activa. Cancela-a ou usa-a antes de fazeres outra.'
                        : `Já tens ${upcoming} reservas activas (máximo ${settings.maxUpcomingPerUser}).`,
                );
            }

            const dateKey = getLocalParts(startsAt, settings.timezone).dateKey;
            const day = localDayRange(dateKey, settings.timezone);
            const usage = await tx.psReservation.aggregate({
                where: {
                    userId,
                    status: { in: DAILY_USAGE_STATUSES },
                    startsAt: { gte: day.startsAt, lt: day.endsAt },
                },
                _sum: { durationMin: true },
            });
            const usedMin = usage._sum.durationMin ?? 0;

            if (usedMin + dto.durationMin > settings.maxDailyMin) {
                throw new ConflictException(
                    `Limite diário de ${settings.maxDailyMin} minutos: já usaste ou reservaste ${usedMin} minutos nesse dia.`,
                );
            }

            const consoles = await tx.psConsole.findMany({ where: { active: true }, orderBy: { name: 'asc' } });

            if (consoles.length === 0) {
                throw new ConflictException('Não há nenhuma consola disponível de momento.');
            }

            const occupying = await tx.psReservation.findMany({
                where: {
                    status: { in: OCCUPYING_STATUSES },
                    startsAt: { lt: endsAt },
                    endsAt: { gt: startsAt },
                },
                select: { consoleId: true },
            });
            const busyConsoles = new Set(occupying.map((item) => item.consoleId));
            const freeConsole = consoles.find((console) => !busyConsoles.has(console.id));

            if (!freeConsole) {
                throw new ConflictException('Esse horário já está reservado. Escolhe outro horário livre.');
            }

            const created = await tx.psReservation.create({
                data: {
                    userId,
                    consoleId: freeConsole.id,
                    gameId: dto.gameId,
                    startsAt,
                    endsAt,
                    durationMin: dto.durationMin,
                    participants: {
                        create: participantIds.map((participantId) => ({ userId: participantId })),
                    },
                },
                include: reservationInclude,
            });

            await this.audit.log(userId, 'RESERVATION_CREATED', 'PsReservation', created.id, {
                startsAt, endsAt, consoleId: freeConsole.id,
            }, tx);

            return created;
        });

        this.notifier.reservationCreated(reservation.id);

        return {
            success: true,
            message: 'Reserva confirmada. Levanta a consola na recepção com o teu Passe de Identificação de Cadete.',
            data: reservation,
        };
    }

    async listMine(userId: string, query: MyReservationsQueryDto) {
        const now = new Date();
        const where: Prisma.PsReservationWhereInput = {
            OR: [{ userId }, { participants: { some: { userId } } }],
            ...(query.scope === 'upcoming'
                ? { status: { in: OCCUPYING_STATUSES }, endsAt: { gt: now } }
                : query.scope === 'past'
                    ? { OR: [{ status: { notIn: OCCUPYING_STATUSES } }, { endsAt: { lte: now } }] }
                    : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.psReservation.findMany({
                where,
                include: reservationInclude,
                orderBy: { startsAt: query.scope === 'upcoming' ? 'asc' : 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.psReservation.count({ where }),
        ]);

        return paginate(data, total, query.page, query.perPage);
    }

    async cancelByStudent(userId: string, reservationId: string, dto: CancelReservationDto) {
        const reservation = await this.findOrFail(reservationId);

        if (reservation.userId !== userId) {
            throw new NotFoundException('Reserva não encontrada.');
        }

        this.assert(reservation.status, 'cancel');

        if (reservation.startsAt <= new Date()) {
            throw new ConflictException('A reserva já começou; fala com a recepção.');
        }

        return this.cancel(reservation, userId, dto.reason?.trim() || 'Cancelada pelo cadete.');
    }

    /*
     * ============================================================
     * STAFF (recepção)
     * ============================================================
     */

    async listForStaff(query: StaffReservationsQueryDto) {
        const settings = await this.settingsService.get();
        const user = query.login ? await this.users.findByLogin(query.login) : null;

        if (query.login && !user) {
            return paginate([], 0, query.page, query.perPage);
        }

        const day = query.date ? localDayRange(query.date, settings.timezone) : null;
        const where: Prisma.PsReservationWhereInput = {
            ...(query.status ? { status: query.status } : {}),
            ...(user ? { OR: [{ userId: user.id }, { participants: { some: { userId: user.id } } }] } : {}),
            ...(day ? { startsAt: { lt: day.endsAt }, endsAt: { gt: day.startsAt } } : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.psReservation.findMany({
                where,
                include: reservationInclude,
                orderBy: { startsAt: day ? 'asc' : 'desc' },
                skip: (query.page - 1) * query.perPage,
                take: query.perPage,
            }),
            this.prisma.psReservation.count({ where }),
        ]);

        return paginate(await this.decorate(data), total, query.page, query.perPage);
    }

    async getForStaff(reservationId: string) {
        const reservation = await this.prisma.psReservation.findUnique({
            where: { id: reservationId },
            include: { ...reservationInclude, incidents: true },
        });

        if (!reservation) {
            throw new NotFoundException('Reserva não encontrada.');
        }

        const [decorated] = await this.decorate([reservation]);
        const participantEligibilities = reservation.status === PsReservationStatus.RESERVED
            ? await Promise.all(reservation.participants.map(async (participant) => ({
                participantId: participant.id,
                user: participant.user,
                eligibility: await this.eligibility.check(participant.userId),
            })))
            : [];
        const eligibility = participantEligibilities.find(
            (participant) => participant.user.id === reservation.userId,
        )?.eligibility ?? null;

        return { success: true, data: { ...decorated, eligibility, participantEligibilities } };
    }

    async checkOut(reservationId: string, dto: CheckOutDto, staffId: string) {
        const settings = await this.settingsService.get();
        const reservation = await this.findOrFail(reservationId);
        const now = new Date();

        this.assert(reservation.status, 'check-out');

        const windowError = checkOutWindowError(reservation, settings.noShowGraceMin, now);

        if (windowError) {
            throw new ConflictException(windowError);
        }

        // A elegibilidade de todos os jogadores é confirmada de novo no levantamento.
        const participants = await this.getParticipantIds(reservation.id, reservation.userId);
        const eligibilityResults = await Promise.all(
            participants.map((participantId) => this.eligibility.check(participantId)),
        );
        const ineligibleIndex = eligibilityResults.findIndex((result) => !result.eligible);

        if (ineligibleIndex >= 0) {
            const eligibility = eligibilityResults[ineligibleIndex];
            throw new ConflictException({
                message: 'Um dos participantes já não cumpre os critérios de acesso. A consola não pode ser entregue.',
                participantId: participants[ineligibleIndex],
                criteria: eligibility.criteria.filter((criterion) => !criterion.passed),
                blockedBy: eligibility.blockedBy,
            });
        }

        const updated = await this.prisma.$transaction(async (tx) => {
            await lockReservations(tx);

            const consoleInUse = await tx.psReservation.findFirst({
                where: {
                    consoleId: reservation.consoleId,
                    status: PsReservationStatus.CHECKED_OUT,
                    id: { not: reservation.id },
                },
            });

            if (consoleInUse) {
                throw new ConflictException(
                    'A consola ainda não foi devolvida pela sessão anterior. Registe primeiro a devolução.',
                );
            }

            const result = await this.transition(tx, reservation, 'check-out', {
                status: PsReservationStatus.CHECKED_OUT,
                checkedOutAt: now,
                checkedOutById: staffId,
                identityVerified: dto.identityVerified,
            });

            await this.audit.log(staffId, 'RESERVATION_CHECKED_OUT', 'PsReservation', reservation.id, {
                identityVerified: dto.identityVerified,
            }, tx);

            return result;
        });

        return { success: true, message: 'Consola entregue ao cadete.', data: updated };
    }

    async returnConsole(reservationId: string, dto: ReturnDto, staffId: string) {
        const reservation = await this.findOrFail(reservationId);
        const now = new Date();

        this.assert(reservation.status, 'return');

        const result = await this.prisma.$transaction(async (tx) => {
            const updated = await this.transition(tx, reservation, 'return', {
                status: PsReservationStatus.RETURNED,
                returnedAt: now,
                returnedById: staffId,
                returnCondition: dto.condition,
                returnNotes: dto.notes?.trim() || null,
            });

            // Devolução com danos abre logo um incidente (Art. 7.º)
            const incident = dto.condition === PsReturnCondition.DAMAGED
                ? await tx.psIncident.create({
                    data: {
                        reservationId: reservation.id,
                        consoleId: reservation.consoleId,
                        responsibleUserId: reservation.userId,
                        type: dto.incidentType ?? PsIncidentType.DAMAGE,
                        description: dto.notes!.trim(),
                        estimatedCost: dto.estimatedCost,
                        compensationStatus: dto.estimatedCost ? 'PENDING' : 'NOT_APPLICABLE',
                        reportedById: staffId,
                    },
                })
                : null;

            await this.audit.log(staffId, 'RESERVATION_RETURNED', 'PsReservation', reservation.id, {
                condition: dto.condition,
                late: now > reservation.endsAt,
                incidentId: incident?.id ?? null,
            }, tx);

            return { updated, incident };
        });

        if (result.incident) {
            this.notifier.incidentOpened(result.incident.id);
        }

        return {
            success: true,
            message: result.incident
                ? 'Devolução registada com danos; foi aberto um incidente.'
                : 'Devolução registada.',
            data: result.updated,
            incident: result.incident,
        };
    }

    // Prolongamento "se não houver lista de espera" (Art. 4.º-f): só se a consola estiver livre a seguir
    async extend(reservationId: string, dto: ExtendDto, staffId: string) {
        const settings = await this.settingsService.get();
        const reservation = await this.findOrFail(reservationId);

        this.assert(reservation.status, 'extend');

        if (dto.minutes % settings.slotStepMin !== 0) {
            throw new BadRequestException(`O prolongamento tem de ser múltiplo de ${settings.slotStepMin} minutos.`);
        }

        if (reservation.extendedMin + dto.minutes > settings.maxExtensionMin) {
            throw new ConflictException(
                `Prolongamento máximo de ${settings.maxExtensionMin} minutos por sessão (já prolongada ${reservation.extendedMin}).`,
            );
        }

        const newEndsAt = addMinutes(reservation.endsAt, dto.minutes);
        const start = getLocalParts(reservation.startsAt, settings.timezone);
        const end = getLocalParts(newEndsAt, settings.timezone);

        if (end.dateKey !== start.dateKey || end.minuteOfDay > parseHHMM(settings.closeTime)) {
            throw new ConflictException(`Não é possível prolongar para além das ${settings.closeTime}.`);
        }

        const blackouts = await this.findBlackouts(reservation.endsAt, newEndsAt);

        if (blackouts.length > 0) {
            throw new ConflictException(`A PlayStation não pode ser usada nesse período: ${blackouts[0].reason}.`);
        }

        const updated = await this.prisma.$transaction(async (tx) => {
            await lockReservations(tx);

            const next = await tx.psReservation.findFirst({
                where: {
                    consoleId: reservation.consoleId,
                    id: { not: reservation.id },
                    status: { in: OCCUPYING_STATUSES },
                    startsAt: { lt: newEndsAt },
                    endsAt: { gt: reservation.endsAt },
                },
            });

            if (next) {
                throw new ConflictException('Há uma reserva a seguir: não é possível prolongar.');
            }

            const result = await this.transition(tx, reservation, 'extend', {
                endsAt: newEndsAt,
                extendedMin: reservation.extendedMin + dto.minutes,
            });

            await this.audit.log(staffId, 'RESERVATION_EXTENDED', 'PsReservation', reservation.id, {
                minutes: dto.minutes,
                endsAt: newEndsAt,
            }, tx);

            return result;
        });

        this.notifier.extended(reservation.id, dto.minutes);

        return { success: true, message: `Sessão prolongada ${dto.minutes} minutos.`, data: updated };
    }

    async cancelByStaff(reservationId: string, dto: CancelReservationDto, staffId: string) {
        const reservation = await this.findOrFail(reservationId);

        this.assert(reservation.status, 'cancel');

        return this.cancel(reservation, staffId, dto.reason?.trim() || 'Cancelada pelo staff.');
    }

    async markNoShow(reservationId: string, staffId: string) {
        const settings = await this.settingsService.get();
        const reservation = await this.findOrFail(reservationId);

        this.assert(reservation.status, 'no-show');

        if (new Date() < addMinutes(reservation.startsAt, settings.noShowGraceMin)) {
            throw new ConflictException(
                `Só é possível marcar falta ${settings.noShowGraceMin} minutos depois do início da reserva.`,
            );
        }

        const updated = await this.prisma.$transaction(async (tx) => {
            const result = await this.transition(tx, reservation, 'no-show', { status: PsReservationStatus.NO_SHOW });
            await this.audit.log(staffId, 'RESERVATION_NO_SHOW', 'PsReservation', reservation.id, undefined, tx);
            return result;
        });

        this.notifier.noShow(reservation.id);

        return { success: true, message: 'Falta registada.', data: updated };
    }

    // Chamado pelo agendador: cancela as reservas de quem passou a ter um impedimento que
    // nenhuma excepção dispensa (bloqueio manual, freeze, suspensão por pace, blackhole,
    // medida disciplinar, restrição do staff). Assim não ficam a contar como falta.
    async cancelBlockedReservations(): Promise<number> {
        const pending = await this.prisma.psReservation.findMany({
            where: { status: PsReservationStatus.RESERVED },
            select: {
                id: true,
                userId: true,
                participants: { select: { userId: true } },
            },
        });

        let count = 0;

        for (const reservation of pending) {
            const participantIds = [
                reservation.userId,
                ...reservation.participants.map((participant) => participant.userId),
            ];
            const uniqueParticipantIds = [...new Set(participantIds)];
            let blockedBy: string | null = null;

            for (const participantId of uniqueParticipantIds) {
                const eligibility = await this.eligibility.check(participantId, { skipIntra: true });

                if (eligibility.blockedBy) {
                    blockedBy = eligibility.blockedBy;
                    break;
                }
            }

            if (blockedBy) {
                const cancelledIds = await this.prisma.$transaction((tx) => this.cancelMany(
                    { id: reservation.id },
                    `Cancelada automaticamente: ${blockedBy}`,
                    null,
                    tx,
                ));

                this.notifier.reservationsCancelled(cancelledIds, null);
                count += cancelledIds.length;
            }
        }

        return count;
    }

    // Chamado pelo agendador: reservas não levantadas dentro da tolerância
    async markExpiredNoShows(): Promise<number> {
        const settings = await this.settingsService.get();
        const limit = addMinutes(new Date(), -settings.noShowGraceMin);

        const expired = await this.prisma.psReservation.findMany({
            where: { status: PsReservationStatus.RESERVED, startsAt: { lt: limit } },
        });

        let count = 0;

        for (const reservation of expired) {
            const changed = await this.prisma.$transaction(async (tx) => {
                const { count: updated } = await tx.psReservation.updateMany({
                    where: { id: reservation.id, status: PsReservationStatus.RESERVED },
                    data: { status: PsReservationStatus.NO_SHOW },
                });

                if (updated === 1) {
                    await this.audit.log(null, 'RESERVATION_NO_SHOW', 'PsReservation', reservation.id, { automatic: true }, tx);
                }

                return updated === 1;
            });

            if (changed) {
                this.notifier.noShow(reservation.id);
                count++;
            }
        }

        return count;
    }

    async dashboard() {
        const settings = await this.settingsService.get();
        const now = new Date();
        const today = localDayRange(getLocalParts(now, settings.timezone).dateKey, settings.timezone);

        const [consoles, inUse, todayReservations, openReports, openIncidents] = await Promise.all([
            this.prisma.psConsole.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
            this.prisma.psReservation.findMany({
                where: { status: PsReservationStatus.CHECKED_OUT },
                include: reservationInclude,
            }),
            this.prisma.psReservation.findMany({
                where: {
                    status: PsReservationStatus.RESERVED,
                    startsAt: { gte: today.startsAt, lt: today.endsAt },
                },
                include: reservationInclude,
                orderBy: { startsAt: 'asc' },
            }),
            this.prisma.psReport.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
            this.prisma.psIncident.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
        ]);

        const decoratedInUse = await this.decorate(inUse);
        const decoratedToday = await this.decorate(todayReservations);

        return {
            success: true,
            data: {
                now,
                consoles: consoles.map((console) => {
                    const current = decoratedInUse.find((reservation) => reservation.consoleId === console.id) ?? null;
                    return {
                        id: console.id,
                        name: console.name,
                        status: current ? 'IN_USE' : 'AVAILABLE',
                        currentReservation: current,
                    };
                }),
                overdueReturns: decoratedInUse.filter((reservation) => reservation.overdue),
                upcomingToday: decoratedToday,
                awaitingNoShow: decoratedToday.filter((reservation) =>
                    now > addMinutes(reservation.startsAt, settings.noShowGraceMin)),
                openReports,
                openIncidents,
            },
        };
    }

    /*
     * ============================================================
     * USADO POR OUTRAS ACÇÕES (bloqueios, sanções, consolas)
     * ============================================================
     */

    // actorId null = cancelamento automático do sistema.
    // Devolve os ids cancelados: quem chama avisa os envolvidos depois de a transacção terminar
    // (PsNotificationsService.reservationsCancelled).
    async cancelMany(
        where: Prisma.PsReservationWhereInput,
        reason: string,
        actorId: string | null,
        tx: Prisma.TransactionClient,
    ): Promise<string[]> {
        const reservations = await tx.psReservation.findMany({
            where: { ...where, status: PsReservationStatus.RESERVED },
            select: { id: true },
        });

        if (reservations.length === 0) {
            return [];
        }

        await tx.psReservation.updateMany({
            where: { id: { in: reservations.map((reservation) => reservation.id) }, status: PsReservationStatus.RESERVED },
            data: {
                status: PsReservationStatus.CANCELLED,
                cancelledAt: new Date(),
                cancelledById: actorId,
                cancelReason: reason,
            },
        });

        for (const reservation of reservations) {
            await this.audit.log(actorId, 'RESERVATION_CANCELLED', 'PsReservation', reservation.id, { reason }, tx);
        }

        return reservations.map((reservation) => reservation.id);
    }

    async findBlackouts(from: Date, to: Date) {
        return this.prisma.psBlackout.findMany({
            where: { startsAt: { lt: to }, endsAt: { gt: from } },
            orderBy: { startsAt: 'asc' },
        });
    }

    /*
     * ============================================================
     * AUXILIARES
     * ============================================================
     */

    private async cancel(reservation: PsReservation, actorId: string, reason: string) {
        const updated = await this.prisma.$transaction(async (tx) => {
            const result = await this.transition(tx, reservation, 'cancel', {
                status: PsReservationStatus.CANCELLED,
                cancelledAt: new Date(),
                cancelledById: actorId,
                cancelReason: reason,
            });

            await this.audit.log(actorId, 'RESERVATION_CANCELLED', 'PsReservation', reservation.id, { reason }, tx);

            return result;
        });

        this.notifier.reservationsCancelled([reservation.id], actorId);

        return { success: true, message: 'Reserva cancelada.', data: updated };
    }

    // Actualiza só se o estado não mudou entretanto (evita duas acções em simultâneo)
    private async transition(
        tx: Prisma.TransactionClient,
        reservation: PsReservation,
        action: ReservationAction,
        data: Prisma.PsReservationUncheckedUpdateManyInput,
    ) {
        const { count } = await tx.psReservation.updateMany({
            where: { id: reservation.id, status: reservation.status },
            data,
        });

        if (count === 0) {
            throw new ConflictException(`A reserva foi alterada entretanto; actualize e tente de novo (${action}).`);
        }

        return tx.psReservation.findUniqueOrThrow({
            where: { id: reservation.id },
            include: reservationInclude,
        });
    }

    private assert(status: PsReservationStatus, action: ReservationAction): void {
        const error = assertTransition(status, action);

        if (error) {
            throw new ConflictException(error);
        }
    }

    private async findOrFail(reservationId: string): Promise<ReservationWithParticipants> {
        const reservation = await this.prisma.psReservation.findUnique({
            where: { id: reservationId },
            include: reservationInclude,
        });

        if (!reservation) {
            throw new NotFoundException('Reserva não encontrada.');
        }

        return reservation;
    }

    private async getParticipantIds(reservationId: string, ownerId: string): Promise<string[]> {
        const participants = await this.prisma.psReservationParticipant.findMany({
            where: { reservationId },
            select: { userId: true },
        });

        return [...new Set([ownerId, ...participants.map((participant) => participant.userId)])];
    }

    private async decorate<T extends PsReservation>(reservations: T[]) {
        const now = new Date();
        const withUsers = await this.users.attach(reservations, 'userId', 'user');

        return withUsers.map((reservation) => ({
            ...reservation,
            overdue: reservation.status === PsReservationStatus.CHECKED_OUT && now > reservation.endsAt,
        }));
    }

}
