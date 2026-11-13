import {
    BadRequestException,
    Injectable,
    Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parse } from 'csv-parse/sync';

import { PrismaService } from '../database/prisma.service';
import type { StudentPaceStatus } from '../../../generated/prisma/client';
import { Prisma } from '../../../generated/prisma/client';
import {
    PaceAuditTrigger,
    PaceDataSource,
    PaceWebhookType,
} from '../../../generated/prisma/enums';

import {
    PayloadError,
    SMT_CSV_HEADERS,
    mapFreezeUserPayload,
    mapPaceUserPayload,
    mapSmtCsvRow,
    type SmtCsvRow,
} from './pace-compliance.mapper';
import { PaceEnforcementService } from './pace-enforcement.service';

const MAX_REPORTED_ERRORS = 50;

@Injectable()
export class PaceDataService {
    private readonly logger = new Logger(PaceDataService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly config: ConfigService,
        private readonly enforcement: PaceEnforcementService,
    ) { }

    /*
     * ============================================================
     * WEBHOOKS DA INTRA V3
     * ============================================================
     */

    async handleWebhook(type: PaceWebhookType, body: unknown): Promise<void> {
        // Guarda sempre o payload bruto primeiro: se algo falhar, fica registado para diagnóstico
        const event = await this.prisma.paceWebhookEvent.create({
            data: {
                type,
                payload: body ?? {},
            },
        });

        try {
            if (type === PaceWebhookType.PACE_USER) {
                await this.applyPaceUser(body);
            } else if (type === PaceWebhookType.FREEZE_USER) {
                await this.applyFreezeUser(body);
            }
            // FREEZE (detalhe de cada pedido de freeze) só é guardado: o estado
            // "em freeze" vem do webhook FREEZE_USER (is_freeze).

            await this.prisma.paceWebhookEvent.update({
                where: { id: event.id },
                data: { processedAt: new Date() },
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);

            await this.prisma.paceWebhookEvent.update({
                where: { id: event.id },
                data: { error: message },
            });

            if (error instanceof PayloadError) {
                this.logger.warn(`Webhook ${type} inválido (${event.id}): ${message}`);
                throw new BadRequestException(message);
            }

            throw error;
        }
    }

    private async applyPaceUser(body: unknown): Promise<void> {
        const payload = mapPaceUserPayload(body);

        if (payload.campusId !== null && payload.campusId !== this.config.getOrThrow<number>('pace.campusId')) {
            return; // Outro campus: guardado em PaceWebhookEvent, mas ignorado
        }

        const login = await this.findLoginByIntraId(payload.intraId);
        const status = await this.findOrCreateStatus(payload.intraId, login);

        await this.prisma.studentPaceStatus.update({
            where: { id: status.id },
            data: {
                campusId: payload.campusId,
                cursusBeginDate: payload.cursusBeginDate,
                pace: payload.pace,
                milestone: payload.milestone,
                deadline: payload.deadline,
                cumulativeFreezeDays: payload.cumulativeFreezeDays,
                paceActivated: payload.paceActivated,
                paceSource: PaceDataSource.WEBHOOK,
                paceUpdatedAt: new Date(),
            },
        });

        await this.enforcement.evaluateStatuses([status.id], PaceAuditTrigger.WEBHOOK);
    }

    private async applyFreezeUser(body: unknown): Promise<void> {
        const payload = mapFreezeUserPayload(body);

        const login = payload.login ?? await this.findLoginByIntraId(payload.intraId);
        const status = await this.findOrCreateStatus(payload.intraId, login);

        await this.prisma.studentPaceStatus.update({
            where: { id: status.id },
            data: {
                isFrozen: payload.isFrozen,
                freezeUpdatedAt: new Date(),
            },
        });

        await this.enforcement.evaluateStatuses([status.id], PaceAuditTrigger.WEBHOOK);
    }

    /*
     * ============================================================
     * IMPORTAÇÃO DO CSV DO STUDENT MANAGEMENT TOOL (SMT)
     * ============================================================
     */

    async importSmtCsv(file: Express.Multer.File | undefined, performedById: string) {
        if (!file?.buffer?.length) {
            throw new BadRequestException('Envie o ficheiro CSV exportado do SMT no campo "file".');
        }

        const rows = this.parseSmtCsv(file.buffer);
        const campusName = this.config.getOrThrow<string>('pace.campusName');
        const campusRows = rows.filter((row) => row.campusName === campusName);

        if (campusRows.length === 0) {
            throw new BadRequestException(
                `Nenhuma linha do campus "${campusName}". Verifique o filtro "Campus" no SMT.`,
            );
        }

        // Sem pace, milestone e deadline o estudante é tratado como Transcender e perde os benefícios.
        // Se nenhum estudante activo os tiver, as colunas vieram vazias (exportação errada): não importar.
        const activeRows = campusRows.filter((row) => row.blackholeStatus !== 'blackholed' && !row.closedKind);

        if (activeRows.length > 0 && activeRows.every((row) => row.pace === null)) {
            throw new BadRequestException(
                'Nenhum estudante activo tem pace no CSV: as colunas pace, milestone e deadline parecem vazias. ' +
                'Exporte de novo no SMT. Nada foi importado.',
            );
        }

        // O CSV não traz o ID da Intra: usa-se o dos utilizadores que já existem na CheckCadete
        const users = await this.prisma.user.findMany({
            where: { login: { in: campusRows.map((row) => row.login) } },
            select: { login: true, intraId: true },
        });
        const intraIdByLogin = new Map(users.map((user) => [user.login, user.intraId]));

        const campusId = this.config.getOrThrow<number>('pace.campusId');
        const now = new Date();
        const statusIds: string[] = [];

        for (const row of campusRows) {
            const status = await this.findOrCreateStatus(intraIdByLogin.get(row.login) ?? null, row.login);

            await this.prisma.studentPaceStatus.update({
                where: { id: status.id },
                data: {
                    campusId,
                    cursusBeginDate: row.cursusBeginDate,
                    pace: row.pace,
                    milestone: row.milestone,
                    deadline: row.deadline,
                    blackholeStatus: row.blackholeStatus,
                    closedKind: row.closedKind,
                    paceSource: PaceDataSource.CSV,
                    paceUpdatedAt: now,
                },
            });

            statusIds.push(status.id);
        }

        const enforcement = await this.enforcement.evaluateStatuses(
            statusIds,
            PaceAuditTrigger.CSV,
            performedById,
        );

        this.logger.log(`CSV do SMT importado: ${campusRows.length} estudante(s).`);

        return {
            success: true,
            message: `${campusRows.length} estudante(s) importado(s) com sucesso.`,
            totalRows: rows.length,
            imported: campusRows.length,
            skippedOtherCampus: rows.length - campusRows.length,
            enforcement,
        };
    }

    // Valida o ficheiro inteiro antes de gravar: com qualquer erro, nada é importado
    private parseSmtCsv(buffer: Buffer): SmtCsvRow[] {
        let records: Record<string, string>[];

        try {
            records = parse(buffer.toString('utf-8'), {
                columns: true,
                skip_empty_lines: true,
                trim: true,
                bom: true,
                delimiter: [',', ';'],
                relax_column_count: false,
            });
        } catch {
            throw new BadRequestException(
                'Não foi possível interpretar o ficheiro CSV. Exporte-o de novo no SMT sem o alterar.',
            );
        }

        if (records.length === 0) {
            throw new BadRequestException('O ficheiro CSV não tem estudantes.');
        }

        const missingHeaders = SMT_CSV_HEADERS.filter((header) => !(header in records[0]));

        if (missingHeaders.length > 0) {
            throw new BadRequestException({
                message: `Faltam colunas no CSV: ${missingHeaders.join(', ')}. Seleccione-as em "Columns" no SMT.`,
                requiredColumns: SMT_CSV_HEADERS,
            });
        }

        const rows: SmtCsvRow[] = [];
        const errors: { line: number; message: string }[] = [];
        const seenLogins = new Set<string>();

        records.forEach((record, index) => {
            const line = index + 2; // +1 do cabeçalho, +1 porque as linhas começam em 1

            try {
                const row = mapSmtCsvRow(record, line);

                if (seenLogins.has(row.login)) {
                    throw new PayloadError(`Login ${row.login} repetido.`);
                }

                seenLogins.add(row.login);
                rows.push(row);
            } catch (error) {
                errors.push({
                    line,
                    message: error instanceof Error ? error.message : String(error),
                });
            }
        });

        if (errors.length > 0) {
            throw new BadRequestException({
                message: `O ficheiro tem ${errors.length} linha(s) com erros; nada foi importado.`,
                errors: errors.slice(0, MAX_REPORTED_ERRORS),
            });
        }

        return rows;
    }

    /*
     * ============================================================
     * IDENTIDADE DO ESTUDANTE (intraId e/ou login)
     * ============================================================
     */

    private async findLoginByIntraId(intraId: number): Promise<string | null> {
        const user = await this.prisma.user.findUnique({
            where: { intraId },
            select: { login: true },
        });

        return user?.login ?? null;
    }

    // O webhook do pace só traz o intraId e o CSV só traz o login. Quando se descobre que
    // dois registos são o mesmo estudante, são fundidos num só.
    private async findOrCreateStatus(
        intraId: number | null,
        login: string | null,
    ): Promise<StudentPaceStatus> {
        const [byIntraId, byLogin] = await Promise.all([
            intraId !== null
                ? this.prisma.studentPaceStatus.findUnique({ where: { intraId } })
                : null,
            login
                ? this.prisma.studentPaceStatus.findUnique({ where: { login } })
                : null,
        ]);

        if (byIntraId && byLogin && byIntraId.id !== byLogin.id) {
            return this.mergeStatuses(byIntraId, byLogin);
        }

        const existing = byIntraId ?? byLogin;

        if (!existing) {
            return this.prisma.studentPaceStatus.create({
                data: { intraId, login },
            });
        }

        const missingIdentity: Prisma.StudentPaceStatusUpdateInput = {};

        if (intraId !== null && existing.intraId === null) {
            missingIdentity.intraId = intraId;
        }

        if (login && existing.login === null) {
            missingIdentity.login = login;
        }

        if (Object.keys(missingIdentity).length === 0) {
            return existing;
        }

        return this.prisma.studentPaceStatus.update({
            where: { id: existing.id },
            data: missingIdentity,
        });
    }

    private async mergeStatuses(
        keep: StudentPaceStatus,
        drop: StudentPaceStatus,
    ): Promise<StudentPaceStatus> {
        const isNewer = (left: Date | null, right: Date | null) =>
            (left?.getTime() ?? 0) > (right?.getTime() ?? 0);

        const paceFrom = isNewer(drop.paceUpdatedAt, keep.paceUpdatedAt) ? drop : keep;
        const freezeFrom = isNewer(drop.freezeUpdatedAt, keep.freezeUpdatedAt) ? drop : keep;
        const suspendedFrom = keep.suspended ? keep : drop;

        this.logger.log(`A fundir registos de pace do estudante ${drop.login} (intraId ${keep.intraId}).`);

        return this.prisma.$transaction(async (tx) => {
            await tx.paceAuditLog.updateMany({
                where: { statusId: drop.id },
                data: { statusId: keep.id },
            });

            // Apagar primeiro, para libertar o login (é único)
            await tx.studentPaceStatus.delete({ where: { id: drop.id } });

            return tx.studentPaceStatus.update({
                where: { id: keep.id },
                data: {
                    login: drop.login,

                    campusId: paceFrom.campusId,
                    cursusBeginDate: paceFrom.cursusBeginDate,
                    pace: paceFrom.pace,
                    milestone: paceFrom.milestone,
                    deadline: paceFrom.deadline,
                    cumulativeFreezeDays: paceFrom.cumulativeFreezeDays ?? keep.cumulativeFreezeDays ?? drop.cumulativeFreezeDays,
                    paceActivated: paceFrom.paceActivated ?? keep.paceActivated ?? drop.paceActivated,
                    paceSource: paceFrom.paceSource,
                    paceUpdatedAt: paceFrom.paceUpdatedAt,

                    blackholeStatus: paceFrom.blackholeStatus ?? keep.blackholeStatus ?? drop.blackholeStatus,
                    closedKind: paceFrom.paceSource === PaceDataSource.CSV
                        ? paceFrom.closedKind
                        : keep.closedKind ?? drop.closedKind,

                    isFrozen: freezeFrom.isFrozen,
                    freezeUpdatedAt: freezeFrom.freezeUpdatedAt,

                    exempt: keep.exempt || drop.exempt,
                    exemptReason: keep.exemptReason ?? drop.exemptReason,

                    suspended: suspendedFrom.suspended,
                    suspendedAt: suspendedFrom.suspendedAt,
                    suspendedReason: suspendedFrom.suspendedReason,
                    suspendedByRuleId: suspendedFrom.suspendedByRuleId,
                },
            });
        });
    }
}
