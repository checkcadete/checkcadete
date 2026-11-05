import { BadRequestException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';
import type { PsSettings } from '../../../../generated/prisma/client';

import { parseHHMM } from '../domain/schedule';
import { UpdatePsSettingsDto } from '../dto/settings.dto';
import { PsAuditService } from './ps-audit.service';

const SETTINGS_ID = 'default';

@Injectable()
export class PsSettingsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: PsAuditService,
    ) { }

    // A linha de configuração é criada com os valores por defeito da política na primeira leitura
    async get(): Promise<PsSettings> {
        try {
            return await this.prisma.psSettings.upsert({
                where: { id: SETTINGS_ID },
                create: { id: SETTINGS_ID },
                update: {},
            });
        } catch (error) {
            // Dois jobs podem tentar criar a configuração inicial ao mesmo tempo.
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                const settings = await this.prisma.psSettings.findUnique({ where: { id: SETTINGS_ID } });
                if (settings) {
                    return settings;
                }
            }

            throw error;
        }
    }

    async update(dto: UpdatePsSettingsDto, actorId: string): Promise<PsSettings> {
        const current = await this.get();
        const next = { ...current, ...dto };

        const open = parseHHMM(next.openTime);
        const close = parseHHMM(next.closeTime);

        if (open >= close) {
            throw new BadRequestException('A hora de abertura tem de ser anterior à de fecho.');
        }

        if (next.maxDailyMin % next.slotStepMin !== 0 || next.maxExtensionMin % next.slotStepMin !== 0) {
            throw new BadRequestException('maxDailyMin e maxExtensionMin têm de ser múltiplos de slotStepMin.');
        }

        if ((close - open) % next.slotStepMin !== 0) {
            throw new BadRequestException('O horário de abertura tem de ser múltiplo de slotStepMin.');
        }

        try {
            new Intl.DateTimeFormat('en-US', { timeZone: next.timezone });
        } catch {
            throw new BadRequestException(`Fuso horário inválido: ${next.timezone}.`);
        }

        const updated = await this.prisma.psSettings.update({
            where: { id: SETTINGS_ID },
            data: {
                ...dto,
                ...(dto.requiredProjectSlugs
                    ? { requiredProjectSlugs: [...new Set(dto.requiredProjectSlugs.map((slug) => slug.trim()).filter(Boolean))] }
                    : {}),
                updatedById: actorId,
            },
        });

        await this.audit.log(actorId, 'SETTINGS_UPDATED', 'PsSettings', SETTINGS_ID, { changes: dto });

        return updated;
    }
}
