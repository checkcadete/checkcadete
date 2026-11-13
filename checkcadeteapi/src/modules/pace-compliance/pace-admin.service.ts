import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import type { PaceRule } from '../../../generated/prisma/client';
import { Prisma } from '../../../generated/prisma/client';
import {
  PaceAuditAction,
  PaceAuditTrigger,
  PaceRuleMode,
} from '../../../generated/prisma/enums';

// Acrescentado à mensagem quando a regra foi gravada mas a reavaliação falhou
const EVALUATION_FAILED_NOTICE =
  ' Atenção: a reavaliação dos estudantes falhou; será repetida automaticamente na próxima ' +
  'execução (de hora a hora) ou pode usar "Reavaliar agora".';

import {
  findRuleForStatus,
  rulesOverlap,
  type PaceSkipReason,
} from './pace-evaluator';
import { parseDateOnly } from './pace-compliance.mapper';
import {
  PaceEnforcementService,
  toRuleInput,
  type EnforcementSummary,
} from './pace-enforcement.service';
import { PaceNotificationsService } from './pace-notifications.service';

import { CreatePaceRuleDto } from './dto/create-pace-rule.dto';
import { UpdatePaceRuleDto } from './dto/update-pace-rule.dto';
import { EnforcePaceRuleDto } from './dto/enforce-pace-rule.dto';
import { PaceStatusQueryDto } from './dto/pace-status-query.dto';
import { PaceExemptionDto } from './dto/pace-exemption.dto';
import { PaceAuditQueryDto } from './dto/pace-audit-query.dto';

@Injectable()
export class PaceAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enforcement: PaceEnforcementService,
    private readonly notifier: PaceNotificationsService,
  ) {}

  /*
   * ============================================================
   * REGRAS
   * ============================================================
   */

  listRules() {
    return this.prisma.paceRule.findMany({
      orderBy: [{ active: 'desc' }, { cursusStartFrom: 'desc' }],
    });
  }

  // Regra + contagens leves (sem avaliar ninguém), para ecrãs que não precisam do relatório completo
  async getRule(ruleId: string) {
    const rule = await this.findRuleOrFail(ruleId);
    const inCohort: Prisma.StudentPaceStatusWhereInput = {
      cursusBeginDate: {
        gte: rule.cursusStartFrom,
        lte: rule.cursusStartTo,
      },
    };

    const [students, suspended, exempt] = await this.prisma.$transaction([
      this.prisma.studentPaceStatus.count({ where: inCohort }),
      // Pelo suspendedByRuleId (e não pela turma): é exactamente quem recupera os benefícios
      // se a regra for desactivada ou voltar à simulação.
      this.prisma.studentPaceStatus.count({
        where: { suspended: true, suspendedByRuleId: rule.id },
      }),
      this.prisma.studentPaceStatus.count({
        where: { ...inCohort, exempt: true },
      }),
    ]);

    return {
      success: true,
      data: {
        rule,
        counts: { students, suspended, exempt },
      },
    };
  }

  // Turmas (data de início do cursus) presentes nos dados de pace deste campus, da mais recente
  // para a mais antiga, com o nº de estudantes e a regra activa que as cobre (se houver).
  async listCohorts() {
    const campusId = this.enforcement.campusId;

    const [groups, activeRules] = await Promise.all([
      this.prisma.studentPaceStatus.groupBy({
        by: ['cursusBeginDate'],
        where: {
          cursusBeginDate: { not: null },
          // Igual ao avaliador: outro campus é ignorado (OTHER_CAMPUS); campusId null conta como deste campus
          OR: [{ campusId }, { campusId: null }],
        },
        _count: { _all: true },
      }),
      this.enforcement.findActiveRules(),
    ]);
    const ruleInputs = activeRules.map(toRuleInput);

    const data = groups
      .flatMap((group) =>
        group.cursusBeginDate
          ? [
              {
                cursusBeginDate: group.cursusBeginDate,
                count: group._count._all,
              },
            ]
          : [],
      )
      .sort((a, b) => b.cursusBeginDate.getTime() - a.cursusBeginDate.getTime())
      .map(({ cursusBeginDate, count }) => {
        const rule = findRuleForStatus({ cursusBeginDate }, ruleInputs);

        return {
          date: this.formatDate(cursusBeginDate),
          students: count,
          activeRule: rule
            ? { id: rule.id, name: rule.name, mode: rule.mode }
            : null,
        };
      });

    return { success: true, data };
  }

  async createRule(dto: CreatePaceRuleDto, performedById: string) {
    const range = this.parseCursusRange(dto.cursusStartFrom, dto.cursusStartTo);
    await this.assertNoOverlap(range);

    // Uma regra nova começa sempre em simulação: só suspende depois de o staff confirmar o relatório
    const rule = await this.prisma.paceRule.create({
      data: {
        name: dto.name,
        ...range,
        maxPace: dto.maxPace ?? 18,
        enforceFrom: this.parseEnforceFrom(dto.enforceFrom),
        mode: PaceRuleMode.DRY_RUN,
        createdById: performedById,
      },
    });

    return {
      success: true,
      message:
        'Regra criada em modo de simulação. Consulte o relatório antes de a activar.',
      data: rule,
    };
  }

  // Todas as alterações de regras correm com o trinco da avaliação global (changeRuleAndEvaluate):
  // se houver uma avaliação em curso, o 409 garante que nada foi alterado.
  async updateRule(
    ruleId: string,
    dto: UpdatePaceRuleDto,
    performedById: string,
  ) {
    const { result: updated, enforcement } =
      await this.enforcement.changeRuleAndEvaluate(async () => {
        const rule = await this.findRuleOrFail(ruleId);

        const changesCriteria =
          dto.name !== undefined ||
          dto.cursusStartFrom !== undefined ||
          dto.cursusStartTo !== undefined ||
          dto.maxPace !== undefined ||
          dto.enforceFrom !== undefined ||
          dto.active === true;

        // Uma regra em vigor não pode mudar de critérios sem nova confirmação do relatório
        if (rule.mode === PaceRuleMode.ENFORCE && changesCriteria) {
          throw new ConflictException(
            'A regra está em vigor. Passe-a para simulação (dry-run) antes de a alterar.',
          );
        }

        const range = this.parseCursusRange(
          dto.cursusStartFrom ?? this.formatDate(rule.cursusStartFrom),
          dto.cursusStartTo ?? this.formatDate(rule.cursusStartTo),
        );
        const willBeActive = dto.active ?? rule.active;

        if (willBeActive) {
          await this.assertNoOverlap(range, rule.id);
        }

        return this.prisma.paceRule.update({
          where: { id: rule.id },
          data: {
            name: dto.name,
            ...range,
            maxPace: dto.maxPace,
            enforceFrom: dto.enforceFrom
              ? this.parseEnforceFrom(dto.enforceFrom)
              : undefined,
            active: dto.active,
            // Desactivar volta à simulação: reactivar obriga a confirmar de novo
            ...(dto.active === false ? this.dryRunData() : {}),
          },
        });
      }, performedById);

    return this.ruleChangeResponse('Regra actualizada.', updated, enforcement);
  }

  // Relatório da regra: quem seria suspenso com os dados actuais, mesmo antes do prazo
  async previewRule(ruleId: string) {
    const rule = await this.findRuleOrFail(ruleId);
    const ruleInput = { ...toRuleInput(rule), active: true };

    const statuses = await this.prisma.studentPaceStatus.findMany({
      where: {
        cursusBeginDate: {
          gte: rule.cursusStartFrom,
          lte: rule.cursusStartTo,
        },
      },
      orderBy: { login: 'asc' },
    });

    const wouldSuspend: {
      statusId: string;
      intraId: number | null;
      login: string | null;
      pace: number | null;
      milestone: number | null;
      deadline: Date | null;
      paceSource: string | null;
      paceUpdatedAt: Date | null;
      currentlySuspended: boolean;
    }[] = [];
    const skipped: Partial<Record<PaceSkipReason, number>> = {};
    let compliant = 0;
    let transcenders = 0; // Suspensos por serem Transcender, não por esta regra

    for (const status of statuses) {
      const decision = this.enforcement.decide(status, [ruleInput], true);

      if (decision.outcome === 'SUSPEND') {
        wouldSuspend.push({
          statusId: status.id,
          intraId: status.intraId,
          login: status.login,
          pace: status.pace,
          milestone: status.milestone,
          deadline: status.deadline,
          paceSource: status.paceSource,
          paceUpdatedAt: status.paceUpdatedAt,
          currentlySuspended: status.suspended,
        });
      } else if (decision.outcome === 'COMPLIANT') {
        compliant++;
      } else if (decision.outcome === 'TRANSCENDER') {
        transcenders++;
      } else if (decision.outcome === 'SKIPPED') {
        skipped[decision.reason] = (skipped[decision.reason] ?? 0) + 1;
      }
    }

    const oldestData = statuses.reduce<Date | null>(
      (oldest, status) =>
        status.paceUpdatedAt && (!oldest || status.paceUpdatedAt < oldest)
          ? status.paceUpdatedAt
          : oldest,
      null,
    );

    return {
      success: true,
      data: {
        rule,
        deadlinePassed: new Date() >= rule.enforceFrom,
        totals: {
          students: statuses.length,
          wouldSuspend: wouldSuspend.length,
          compliant,
          transcenders,
          skipped,
        },
        // Valor a enviar em POST /rules/:id/enforce para confirmar
        expectedSuspensions: wouldSuspend.length,
        oldestPaceData: oldestData,
        wouldSuspend,
      },
    };
  }

  async enforceRule(
    ruleId: string,
    dto: EnforcePaceRuleDto,
    performedById: string,
  ) {
    // O relatório é recalculado com o trinco adquirido: nenhuma avaliação o pode alterar
    // entre a verificação do expectedSuspensions e a activação.
    const { result, enforcement } =
      await this.enforcement.changeRuleAndEvaluate(async () => {
        const rule = await this.findRuleOrFail(ruleId);

        if (!rule.active) {
          throw new ConflictException('A regra está desactivada.');
        }

        const preview = await this.previewRule(rule.id);
        const expected = preview.data.expectedSuspensions;

        // O staff tem de confirmar o número que viu no relatório; se os dados mudaram entretanto, tem de o rever
        if (dto.expectedSuspensions !== expected) {
          throw new ConflictException({
            message:
              `O relatório indica agora ${expected} estudante(s) a suspender, ` +
              `mas foi confirmado ${dto.expectedSuspensions}. Reveja o relatório e confirme de novo.`,
            expectedSuspensions: expected,
          });
        }

        const updated = await this.prisma.paceRule.update({
          where: { id: rule.id },
          data: {
            mode: PaceRuleMode.ENFORCE,
            confirmedById: performedById,
            confirmedAt: new Date(),
            confirmedSuspensionCount: expected,
          },
        });

        return { updated, deadlinePassed: preview.data.deadlinePassed };
      }, performedById);

    const message = !result.deadlinePassed
      ? `Regra activada: as suspensões são aplicadas a partir de ${result.updated.enforceFrom.toISOString()}.`
      : enforcement
        ? 'Regra em vigor: as suspensões foram aplicadas.'
        : 'Regra em vigor.';

    return this.ruleChangeResponse(message, result.updated, enforcement);
  }

  // Volta à simulação e levanta todas as suspensões desta regra
  async setRuleDryRun(ruleId: string, performedById: string) {
    const { result: updated, enforcement } =
      await this.enforcement.changeRuleAndEvaluate(async () => {
        const rule = await this.findRuleOrFail(ruleId);

        return this.prisma.paceRule.update({
          where: { id: rule.id },
          data: this.dryRunData(),
        });
      }, performedById);

    return this.ruleChangeResponse(
      'Regra em modo de simulação.',
      updated,
      enforcement,
    );
  }

  evaluateAll(performedById: string) {
    return this.enforcement.evaluateAll(PaceAuditTrigger.MANUAL, performedById);
  }

  /*
   * ============================================================
   * ESTUDANTES
   * ============================================================
   */

  async listStatuses(query: PaceStatusQueryDto) {
    const { page, perPage, suspended, search } = query;

    const where: Prisma.StudentPaceStatusWhereInput = {
      ...(suspended !== undefined ? { suspended: suspended === 'true' } : {}),
      ...(search?.trim()
        ? { login: { contains: search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.studentPaceStatus.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: [{ suspended: 'desc' }, { login: 'asc' }],
      }),
      this.prisma.studentPaceStatus.count({ where }),
    ]);

    return this.paginate(data, total, page, perPage);
  }

  async setExemption(
    statusId: string,
    dto: PaceExemptionDto,
    performedById: string,
  ) {
    const status = await this.prisma.studentPaceStatus.findUnique({
      where: { id: statusId },
    });

    if (!status) {
      throw new NotFoundException('Estudante não encontrado.');
    }

    if (dto.exempt && !dto.reason?.trim()) {
      throw new BadRequestException('Indique o motivo da isenção.');
    }

    const reason = dto.exempt
      ? dto.reason!.trim()
      : dto.reason?.trim() || 'Isenção removida pelo staff.';

    await this.prisma.$transaction([
      this.prisma.studentPaceStatus.update({
        where: { id: status.id },
        data: {
          exempt: dto.exempt,
          exemptReason: dto.exempt ? reason : null,
        },
      }),
      this.prisma.paceAuditLog.create({
        data: {
          statusId: status.id,
          intraId: status.intraId,
          login: status.login,
          action: dto.exempt
            ? PaceAuditAction.EXEMPTED
            : PaceAuditAction.EXEMPTION_REMOVED,
          trigger: PaceAuditTrigger.MANUAL,
          reason,
          pace: status.pace,
          performedById,
        },
      }),
    ]);

    if (dto.exempt !== status.exempt) {
      this.notifier.exemptionChanged(status, dto.exempt, reason);
    }

    const enforcement = await this.enforcement.evaluateStatuses(
      [status.id],
      PaceAuditTrigger.MANUAL,
      performedById,
    );

    return {
      success: true,
      message: dto.exempt ? 'Estudante isento.' : 'Isenção removida.',
      enforcement,
    };
  }

  async listAudit(query: PaceAuditQueryDto) {
    const { page, perPage, login } = query;

    const where: Prisma.PaceAuditLogWhereInput = login?.trim()
      ? { login: login.trim() }
      : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.paceAuditLog.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.paceAuditLog.count({ where }),
    ]);

    // performedById não tem relação no schema (o histórico não deve depender do utilizador existir):
    // os nomes são obtidos numa segunda consulta. null = acção automática.
    const performerIds = [
      ...new Set(
        data.flatMap((log) => (log.performedById ? [log.performedById] : [])),
      ),
    ];
    const performers =
      performerIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: performerIds } },
            select: { id: true, login: true, displayName: true },
          })
        : [];
    const performerById = new Map(performers.map((user) => [user.id, user]));

    const withPerformer = data.map((log) => ({
      ...log,
      performedBy: log.performedById
        ? (performerById.get(log.performedById) ?? null)
        : null,
    }));

    return this.paginate(withPerformer, total, page, perPage);
  }

  /*
   * ============================================================
   * AUXILIARES
   * ============================================================
   */

  private async findRuleOrFail(ruleId: string): Promise<PaceRule> {
    const rule = await this.prisma.paceRule.findUnique({
      where: { id: ruleId },
    });

    if (!rule) {
      throw new NotFoundException('Regra não encontrada.');
    }

    return rule;
  }

  private parseEnforceFrom(value: string): Date {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('enforceFrom não é uma data válida.');
    }

    return date;
  }

  private parseCursusRange(from: string, to: string) {
    let cursusStartFrom: Date;
    let cursusStartTo: Date;

    try {
      cursusStartFrom = parseDateOnly(from)!;
      cursusStartTo = parseDateOnly(to)!;
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Data inválida.',
      );
    }

    if (cursusStartFrom > cursusStartTo) {
      throw new BadRequestException(
        'cursusStartFrom tem de ser anterior ou igual a cursusStartTo.',
      );
    }

    return { cursusStartFrom, cursusStartTo };
  }

  // Duas regras activas para a mesma turma tornariam o resultado ambíguo
  private async assertNoOverlap(
    range: { cursusStartFrom: Date; cursusStartTo: Date },
    excludeRuleId?: string,
  ) {
    const activeRules = await this.prisma.paceRule.findMany({
      where: {
        active: true,
        ...(excludeRuleId ? { id: { not: excludeRuleId } } : {}),
      },
    });

    const conflict = activeRules.find((rule) => rulesOverlap(rule, range));

    if (conflict) {
      throw new ConflictException(
        `As datas sobrepõem-se à regra activa "${conflict.name}".`,
      );
    }
  }

  // enforcement = null: a regra foi gravada mas a reavaliação falhou (ver changeRuleAndEvaluate)
  private ruleChangeResponse(
    message: string,
    rule: PaceRule,
    enforcement: EnforcementSummary | null,
  ) {
    return {
      success: true,
      message: enforcement ? message : message + EVALUATION_FAILED_NOTICE,
      data: rule,
      enforcement,
    };
  }

  private dryRunData() {
    return {
      mode: PaceRuleMode.DRY_RUN,
      confirmedById: null,
      confirmedAt: null,
      confirmedSuspensionCount: null,
    };
  }

  private formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private paginate<T>(data: T[], total: number, page: number, perPage: number) {
    const totalPages = Math.ceil(total / perPage);

    return {
      success: true,
      data,
      pagination: {
        page,
        perPage,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}
