import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../database/prisma.service';
import type {
  PaceRule,
  StudentPaceStatus,
} from '../../../generated/prisma/client';
import {
  PaceAuditAction,
  PaceAuditTrigger,
  PaceRuleMode,
} from '../../../generated/prisma/enums';

import {
  TRANSCENDER_SUSPENSION_REASON,
  evaluatePace,
  shouldBeSuspended,
  type PaceDecision,
  type PaceRuleInput,
} from './pace-evaluator';
import {
  FREEZE_BENEFIT_RESTRICTION_MESSAGE,
  PACE_SKIP_REASON_LABELS,
  PACE_SUSPENSION_MESSAGE,
  TRANSCENDER_BENEFIT_RESTRICTION_MESSAGE,
} from './pace-compliance.constants';
import {
  PaceNotificationsService,
  type PaceEvaluationOutcome,
} from './pace-notifications.service';
import { EvaluationLock } from './pace-evaluation-lock';

export interface EnforcementSummary {
  evaluated: number;
  suspended: number; // Novas suspensões nesta execução
  restored: number; // Suspensões levantadas nesta execução
  blockedBySafetyLimit: number; // Suspensões travadas por excederem o nº confirmado pelo staff
}

// Resultado de uma alteração de regra seguida de reavaliação (ver changeRuleAndEvaluate).
// enforcement = null quando a alteração ficou gravada mas a reavaliação falhou.
export interface RuleChangeOutcome<T> {
  result: T;
  enforcement: EnforcementSummary | null;
}

export type BenefitRestriction =
  | {
      restricted: true;
      kind: 'PACE_SUSPENSION';
      message: string;
      reason: string | null;
      blockedUntil: null;
      paceSuspended: true;
      frozen: false;
    }
  | {
      restricted: true;
      kind: 'FREEZE';
      message: string;
      reason: string;
      blockedUntil: null;
      paceSuspended: false;
      frozen: true;
    }
  | {
      restricted: false;
    };

export function toRuleInput(rule: PaceRule): PaceRuleInput {
  return {
    id: rule.id,
    name: rule.name,
    cursusStartFrom: rule.cursusStartFrom,
    cursusStartTo: rule.cursusStartTo,
    maxPace: rule.maxPace,
    enforceFrom: rule.enforceFrom,
    mode: rule.mode,
    active: rule.active,
  };
}

// Motivo registado na auditoria quando a suspensão de um estudante é levantada
function describeRestore(decision: PaceDecision): string {
  switch (decision.outcome) {
    case 'COMPLIANT':
      return `Pace dentro do limite ${decision.rule.maxPace} (${decision.rule.name}).`;
    case 'PENDING_DEADLINE':
      return `O prazo da regra "${decision.rule.name}" ainda não passou.`;
    case 'SUSPEND':
      return `A regra "${decision.rule.name}" está em modo de simulação.`;
    case 'TRANSCENDER':
      return decision.reason;
    case 'SKIPPED':
      return PACE_SKIP_REASON_LABELS[decision.reason];
  }
}

@Injectable()
export class PaceEnforcementService {
  private readonly logger = new Logger(PaceEnforcementService.name);

  // Partilhado pela avaliação global e pelas alterações de regras (ver changeRuleAndEvaluate)
  private readonly evaluationLock = new EvaluationLock();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifier: PaceNotificationsService,
  ) {}

  get campusId(): number {
    return this.config.getOrThrow<number>('pace.campusId');
  }

  // Usado por integrações antigas; getBenefitRestriction cobre também freeze.
  getActiveSuspension(intraId: number, login: string) {
    return this.prisma.studentPaceStatus.findFirst({
      where: {
        suspended: true,
        OR: [{ intraId }, { login }],
      },
      select: {
        pace: true,
        suspendedAt: true,
        suspendedReason: true,
      },
    });
  }

  // Usado pelas refeições e pelos eventos para negar benefícios presenciais.
  async getBenefitRestriction(
    intraId: number,
    login: string,
  ): Promise<BenefitRestriction> {
    const status = await this.prisma.studentPaceStatus.findFirst({
      where: {
        OR: [{ intraId }, { login }],
      },
      select: {
        isFrozen: true,
        suspended: true,
        suspendedReason: true,
      },
    });

    if (!status) {
      return { restricted: false };
    }

    if (status.isFrozen) {
      return {
        restricted: true,
        kind: 'FREEZE',
        message: FREEZE_BENEFIT_RESTRICTION_MESSAGE,
        reason: 'Estudante em freeze.',
        blockedUntil: null,
        paceSuspended: false,
        frozen: true,
      };
    }

    if (status.suspended) {
      return {
        restricted: true,
        kind: 'PACE_SUSPENSION',
        message:
          status.suspendedReason === TRANSCENDER_SUSPENSION_REASON
            ? TRANSCENDER_BENEFIT_RESTRICTION_MESSAGE
            : PACE_SUSPENSION_MESSAGE,
        reason: status.suspendedReason,
        blockedUntil: null,
        paceSuspended: true,
        frozen: false,
      };
    }

    return { restricted: false };
  }

  // Situação do próprio estudante (GET /pace-compliance/me). Não expõe notas internas do staff.
  async getStudentView(intraId: number, login: string) {
    const status = await this.prisma.studentPaceStatus.findFirst({
      where: { OR: [{ intraId }, { login }] },
    });

    if (!status) {
      return { tracked: false as const, situation: 'NOT_EVALUATED' as const };
    }

    const decision = this.decide(
      status,
      (await this.findActiveRules()).map(toRuleInput),
    );

    // SUSPENDED: sem benefícios agora. AT_RISK: acima do pace, mas o prazo ainda não passou
    // ou a regra está em simulação. COMPLIANT: cumpre. NOT_EVALUATED: sem regra, freeze, isento...
    const situation = status.suspended
      ? ('SUSPENDED' as const)
      : decision.outcome === 'PENDING_DEADLINE' ||
          decision.outcome === 'SUSPEND'
        ? ('AT_RISK' as const)
        : decision.outcome === 'COMPLIANT'
          ? ('COMPLIANT' as const)
          : ('NOT_EVALUATED' as const);

    return {
      tracked: true as const,
      situation,
      notEvaluatedReason:
        decision.outcome === 'SKIPPED' ? decision.reason : null,
      benefitsAvailable: !status.suspended && !status.isFrozen,
      benefitRestrictionReason: status.isFrozen
        ? 'FREEZE'
        : status.suspended
          ? status.suspendedReason === TRANSCENDER_SUSPENSION_REASON
            ? 'TRANSCENDER'
            : 'PACE_SUSPENSION'
          : null,
      pace: status.pace,
      milestone: status.milestone,
      milestoneDeadline: status.deadline,
      isFrozen: status.isFrozen,
      suspendedAt: status.suspendedAt,
      suspendedReason: status.suspendedReason,
      dataUpdatedAt: status.paceUpdatedAt,
      rule: decision.rule
        ? {
            name: decision.rule.name,
            maxPace: decision.rule.maxPace,
            enforceFrom: decision.rule.enforceFrom,
          }
        : null,
    };
  }

  async findActiveRules(): Promise<PaceRule[]> {
    return this.prisma.paceRule.findMany({
      where: { active: true },
      orderBy: { cursusStartFrom: 'asc' },
    });
  }

  decide(
    status: StudentPaceStatus,
    rules: PaceRuleInput[],
    ignoreDeadline = false,
  ): PaceDecision {
    return evaluatePace(status, rules, {
      now: new Date(),
      campusId: this.campusId,
      ignoreDeadline,
    });
  }

  // Reavalia todos os estudantes (cron, pedido manual)
  async evaluateAll(
    trigger: PaceAuditTrigger,
    performedById: string | null = null,
  ): Promise<EnforcementSummary> {
    return this.evaluationLock.runExclusive(
      () => this.evaluateAllUnlocked(trigger, performedById),
      () => new ConflictException('Já existe uma avaliação do pace em curso.'),
    );
  }

  // Altera regras e reavalia todos os estudantes com o trinco da avaliação global já adquirido.
  // - Se houver uma avaliação em curso, responde 409 ANTES de executar change: nada é alterado.
  // - Se change falhar (validação, 409 do expectedSuspensions...), o erro propaga-se e não há reavaliação.
  // - Se change for gravada mas a reavaliação falhar, não se devolve erro (a regra JÁ mudou e um 500
  //   levaria o staff a repetir a acção): devolve-se enforcement = null e a próxima avaliação
  //   automática (de hora a hora) aplica a regra.
  async changeRuleAndEvaluate<T>(
    change: () => Promise<T>,
    performedById: string,
  ): Promise<RuleChangeOutcome<T>> {
    return this.evaluationLock.runExclusive<RuleChangeOutcome<T>>(
      async () => {
        const result = await change();

        try {
          const enforcement = await this.evaluateAllUnlocked(
            PaceAuditTrigger.RULE_CHANGE,
            performedById,
          );
          return { result, enforcement };
        } catch (error) {
          this.logger.error(
            'A regra foi alterada, mas a reavaliação do pace falhou. Será repetida na próxima execução automática.',
            error instanceof Error ? error.stack : String(error),
          );
          return { result, enforcement: null };
        }
      },
      () =>
        new ConflictException(
          'Já existe uma avaliação do pace em curso. Nenhuma alteração foi feita: tente novamente dentro de instantes.',
        ),
    );
  }

  get isRunning(): boolean {
    return this.evaluationLock.isHeld;
  }

  // Só pode ser chamado com o trinco adquirido (evaluateAll / changeRuleAndEvaluate)
  private async evaluateAllUnlocked(
    trigger: PaceAuditTrigger,
    performedById: string | null,
  ): Promise<EnforcementSummary> {
    const statuses = await this.prisma.studentPaceStatus.findMany();
    return this.applyDecisions(statuses, trigger, performedById);
  }

  // Reavalia apenas alguns estudantes (webhook, CSV, isenção)
  async evaluateStatuses(
    statusIds: string[],
    trigger: PaceAuditTrigger,
    performedById: string | null = null,
  ): Promise<EnforcementSummary> {
    const statuses = await this.prisma.studentPaceStatus.findMany({
      where: { id: { in: statusIds } },
    });

    return this.applyDecisions(statuses, trigger, performedById);
  }

  private async applyDecisions(
    statuses: StudentPaceStatus[],
    trigger: PaceAuditTrigger,
    performedById: string | null,
  ): Promise<EnforcementSummary> {
    const rules = await this.findActiveRules();
    const ruleInputs = rules.map(toRuleInput);
    const remainingBudget = await this.computeSuspensionBudget(rules);

    const summary: EnforcementSummary = {
      evaluated: statuses.length,
      suspended: 0,
      restored: 0,
      blockedBySafetyLimit: 0,
    };

    // Para as notificações, enviadas no fim (fora das transacções)
    const outcome: PaceEvaluationOutcome = {
      suspended: [],
      restored: [],
      atRisk: [],
      blockedBySafetyLimit: new Map(),
    };

    for (const status of statuses) {
      const decision = this.decide(status, ruleInputs);
      const mustBeSuspended = shouldBeSuspended(decision);

      // Transcender: sem regra, sem prazo e fora do limite de segurança das regras
      // (esse limite compara com o nº de suspensões por pace confirmado pelo staff).
      if (decision.outcome === 'TRANSCENDER') {
        if (!status.suspended) {
          if (
            await this.suspend(
              status,
              null,
              decision.reason,
              trigger,
              performedById,
            )
          ) {
            summary.suspended++;
            outcome.suspended.push({ status, rule: null });
          }
        } else if (status.suspendedReason !== decision.reason) {
          // Já estava suspenso por pace: passa a contar como Transcender (e deixa de
          // ocupar o limite da regra)
          await this.switchToTranscender(
            status,
            decision.reason,
            trigger,
            performedById,
          );
        }

        continue;
      }

      if (
        mustBeSuspended &&
        !status.suspended &&
        decision.outcome === 'SUSPEND'
      ) {
        const budget = remainingBudget.get(decision.rule.id) ?? 0;

        // Disjuntor: os dados indicam mais suspensões do que o staff confirmou.
        // Na dúvida, não se suspende ninguém novo (levantar suspensões continua a funcionar).
        if (budget <= 0) {
          summary.blockedBySafetyLimit++;
          const blocked = outcome.blockedBySafetyLimit.get(decision.rule.id);
          outcome.blockedBySafetyLimit.set(decision.rule.id, {
            rule: decision.rule,
            count: (blocked?.count ?? 0) + 1,
          });
          continue;
        }

        if (
          await this.suspend(
            status,
            decision.rule.id,
            decision.reason,
            trigger,
            performedById,
          )
        ) {
          remainingBudget.set(decision.rule.id, budget - 1);
          summary.suspended++;
          outcome.suspended.push({ status, rule: decision.rule });
        }

        continue;
      }

      if (!mustBeSuspended && status.suspended) {
        const reason = describeRestore(decision);

        if (await this.restore(status, reason, trigger, performedById)) {
          summary.restored++;
          outcome.restored.push({ status, reason });
        }

        continue;
      }

      // Em risco: acima do limite numa regra confirmada (ENFORCE) cujo prazo ainda não passou.
      // As regras em simulação (DRY_RUN) não avisam os estudantes.
      if (
        decision.outcome === 'PENDING_DEADLINE' &&
        decision.rule.mode === 'ENFORCE' &&
        !status.suspended
      ) {
        outcome.atRisk.push({ status, rule: decision.rule });
      }
    }

    this.notifier.afterEvaluation(outcome);

    if (summary.blockedBySafetyLimit > 0) {
      this.logger.error(
        `${summary.blockedBySafetyLimit} suspensão(ões) travada(s): os dados indicam mais estudantes ` +
          'acima do pace do que o número confirmado pelo staff. Verifique o relatório da regra e confirme de novo.',
      );
    }

    if (summary.suspended > 0 || summary.restored > 0) {
      this.logger.log(
        `Pace (${trigger}): ${summary.suspended} suspenso(s), ${summary.restored} reposto(s), ` +
          `${summary.evaluated} avaliado(s).`,
      );
    }

    return summary;
  }

  // Quantas suspensões novas cada regra em ENFORCE ainda pode aplicar
  private async computeSuspensionBudget(
    rules: PaceRule[],
  ): Promise<Map<string, number>> {
    const tolerance = this.config.getOrThrow<number>(
      'pace.suspensionTolerance',
    );
    const enforcedRules = rules.filter(
      (rule) => rule.mode === PaceRuleMode.ENFORCE,
    );

    const counts =
      enforcedRules.length > 0
        ? await this.prisma.studentPaceStatus.groupBy({
            by: ['suspendedByRuleId'],
            where: {
              suspended: true,
              suspendedByRuleId: { in: enforcedRules.map((rule) => rule.id) },
            },
            _count: { _all: true },
          })
        : [];

    const currentByRule = new Map(
      counts.map((count) => [count.suspendedByRuleId, count._count._all]),
    );

    return new Map(
      enforcedRules.map((rule) => [
        rule.id,
        (rule.confirmedSuspensionCount ?? 0) +
          tolerance -
          (currentByRule.get(rule.id) ?? 0),
      ]),
    );
  }

  private async suspend(
    status: StudentPaceStatus,
    ruleId: string | null,
    reason: string,
    trigger: PaceAuditTrigger,
    performedById: string | null,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      // A condição suspended=false evita suspensões (e auditorias) duplicadas em execuções concorrentes
      const { count } = await tx.studentPaceStatus.updateMany({
        where: { id: status.id, suspended: false },
        data: {
          suspended: true,
          suspendedAt: new Date(),
          suspendedReason: reason,
          suspendedByRuleId: ruleId,
        },
      });

      if (count === 0) {
        return false;
      }

      await tx.paceAuditLog.create({
        data: {
          statusId: status.id,
          intraId: status.intraId,
          login: status.login,
          action: PaceAuditAction.SUSPENDED,
          trigger,
          reason,
          pace: status.pace,
          ruleId,
          performedById,
        },
      });

      return true;
    });
  }

  private async switchToTranscender(
    status: StudentPaceStatus,
    reason: string,
    trigger: PaceAuditTrigger,
    performedById: string | null,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.studentPaceStatus.updateMany({
        where: { id: status.id, suspended: true },
        data: { suspendedReason: reason, suspendedByRuleId: null },
      });

      if (count === 0) {
        return;
      }

      await tx.paceAuditLog.create({
        data: {
          statusId: status.id,
          intraId: status.intraId,
          login: status.login,
          action: PaceAuditAction.SUSPENDED,
          trigger,
          reason,
          pace: status.pace,
          ruleId: null,
          performedById,
        },
      });
    });
  }

  private async restore(
    status: StudentPaceStatus,
    reason: string,
    trigger: PaceAuditTrigger,
    performedById: string | null,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.studentPaceStatus.updateMany({
        where: { id: status.id, suspended: true },
        data: {
          suspended: false,
          suspendedAt: null,
          suspendedReason: null,
          suspendedByRuleId: null,
        },
      });

      if (count === 0) {
        return false;
      }

      await tx.paceAuditLog.create({
        data: {
          statusId: status.id,
          intraId: status.intraId,
          login: status.login,
          action: PaceAuditAction.RESTORED,
          trigger,
          reason,
          pace: status.pace,
          ruleId: status.suspendedByRuleId,
          performedById,
        },
      });

      return true;
    });
  }
}
