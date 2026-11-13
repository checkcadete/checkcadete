import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import type { PsIntraSnapshot, PsSettings } from '../../../../generated/prisma/client';
import { isManualBlockActive } from '../../users/utils/block.util';

import { evaluateEligibility, type EligibilityResult } from '../domain/eligibility';
import { PsIntraClient, PsIntraUnavailableError } from '../intra/ps-intra.client';
import { PsSettingsService } from './ps-settings.service';
import { TRANSCENDER_SUSPENSION_REASON } from '../../pace-compliance/pace-evaluator';

// Dados da Intra mais antigos do que isto não são usados quando a Intra está em baixo
const STALE_SNAPSHOT_LIMIT_MS = 24 * 60 * 60 * 1000;
// Intervalo mínimo entre actualizações forçadas pelo cadete
const MIN_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export interface EligibilityReport extends EligibilityResult {
    checkedAt: Date;
    intraDataAt: Date | null;
    intraUnavailable: boolean;
}

@Injectable()
export class PsEligibilityService {
    private readonly logger = new Logger(PsEligibilityService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly settingsService: PsSettingsService,
        private readonly intra: PsIntraClient,
    ) { }

    // As verificações internas (sanções, bloqueios, excepções) são sempre lidas na hora;
    // só os dados da Intra são reutilizados durante intraCacheMinutes.
    // skipIntra: só interessam os impedimentos internos (blockedBy), ex.: no agendador
    async check(
        userId: string,
        options: { refreshIntra?: boolean; skipIntra?: boolean } = {},
    ): Promise<EligibilityReport> {
        const now = new Date();
        const settings = await this.settingsService.get();

        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                intraId: true,
                login: true,
                role: true,
                campusId: true,
                isBlocked: true,
                blockedUntil: true,
            },
        });

        if (!user) {
            throw new NotFoundException('Utilizador não encontrado.');
        }

        const [paceStatus, sanctions, override, intraData] = await Promise.all([
            // Leitura directa do estado guardado pelo módulo de pace: inclui freeze e blackhole
            // mesmo quando não existe regra de pace para a turma do cadete
            this.prisma.studentPaceStatus.findFirst({
                where: { OR: [{ intraId: user.intraId }, { login: user.login }] },
                select: {
                    pace: true,
                    deadline: true,
                    suspended: true,
                    suspendedReason: true,
                    isFrozen: true,
                    blackholeStatus: true,
                    closedKind: true,
                },
            }),
            this.prisma.psSanction.findMany({ where: { userId } }),
            this.prisma.psEligibilityOverride.findUnique({ where: { userId } }),
            user.role === 'STUDENT' && !options.skipIntra
                ? this.getIntraData(user.id, user.intraId, settings, now, options.refreshIntra ?? false)
                : Promise.resolve({ snapshot: null, unavailable: false }),
        ]);

        const result = evaluateEligibility(
            {
                user: {
                    role: user.role,
                    campusId: user.campusId,
                    manuallyBlocked: isManualBlockActive(user, now),
                },
                pace: paceStatus
                    ? {
                        pace: paceStatus.pace,
                        milestoneDeadline: paceStatus.deadline,
                        paceSuspended: paceStatus.suspended,
                        transcender: paceStatus.suspended &&
                            paceStatus.suspendedReason === TRANSCENDER_SUSPENSION_REASON,
                        isFrozen: paceStatus.isFrozen,
                        blackholed: paceStatus.blackholeStatus === 'blackholed',
                        closed: !!paceStatus.closedKind,
                    }
                    : null,
                intra: intraData.snapshot
                    ? {
                        validatedProjectSlugs: intraData.snapshot.validatedProjectSlugs,
                        evaluationsCount: intraData.snapshot.evaluationsCount,
                    }
                    : null,
                sanctions,
                override,
            },
            settings,
            now,
        );

        return {
            ...result,
            checkedAt: now,
            intraDataAt: intraData.snapshot?.fetchedAt ?? null,
            intraUnavailable: intraData.unavailable,
        };
    }

    private async getIntraData(
        userId: string,
        intraId: number,
        settings: PsSettings,
        now: Date,
        refresh: boolean,
    ): Promise<{ snapshot: PsIntraSnapshot | null; unavailable: boolean }> {
        const cached = await this.prisma.psIntraSnapshot.findUnique({ where: { userId } });
        const age = cached ? now.getTime() - cached.fetchedAt.getTime() : Infinity;
        const fresh = age < settings.intraCacheMinutes * 60_000;
        const refreshAllowed = refresh && age >= MIN_REFRESH_INTERVAL_MS;

        if (cached && fresh && !refreshAllowed) {
            return { snapshot: cached, unavailable: false };
        }

        try {
            const evaluationsFrom = new Date(now.getTime() - settings.evaluationWindowDays * 24 * 60 * 60_000);

            const [validatedProjectSlugs, evaluationsCount] = await Promise.all([
                this.intra.getValidatedProjectSlugs(intraId, settings.cursusId),
                this.intra.countEvaluationsAsCorrector(intraId, evaluationsFrom, now),
            ]);

            const snapshot = await this.prisma.psIntraSnapshot.upsert({
                where: { userId },
                create: { userId, validatedProjectSlugs, evaluationsCount, evaluationsFrom, fetchedAt: now },
                update: { validatedProjectSlugs, evaluationsCount, evaluationsFrom, fetchedAt: now },
            });

            return { snapshot, unavailable: false };
        } catch (error) {
            if (!(error instanceof PsIntraUnavailableError)) {
                throw error;
            }

            this.logger.warn(`Intra indisponível para o utilizador ${userId}: ${error.message}`);

            // Usa os últimos dados conhecidos se forem recentes; caso contrário, os critérios falham
            return age < STALE_SNAPSHOT_LIMIT_MS
                ? { snapshot: cached, unavailable: true }
                : { snapshot: null, unavailable: true };
        }
    }
}
