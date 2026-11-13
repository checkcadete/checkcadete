import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../database/prisma.service';
import type { StudentPaceStatus } from '../../../generated/prisma/client';
import { StaffArea } from '../../../generated/prisma/enums';
import { AccessService } from '../access/access.service';

import { NotificationsService } from '../notifications/notifications.service';
import { ADMIN_ROUTES, APP_ROUTES } from '../notifications/frontend-routes';
import type { PaceRuleInput } from './pace-evaluator';

type StudentRef = Pick<StudentPaceStatus, 'id' | 'intraId' | 'login' | 'pace'>;

export interface PaceEvaluationOutcome {
    suspended: { status: StudentRef; rule: PaceRuleInput | null }[]; // rule = null: Transcender
    restored: { status: StudentRef; reason: string }[];
    atRisk: { status: StudentRef; rule: PaceRuleInput }[]; // Acima do limite numa regra em ENFORCE cujo prazo ainda não passou
    blockedBySafetyLimit: Map<string, { rule: PaceRuleInput; count: number }>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const FINAL_WARNING_DAYS = 3; // Último aviso "em risco" nos dias antes do prazo

// Ecrã bloqueado: o pace é um assunto pessoal; o detalhe fica dentro da app
const PACE_PUSH = {
    title: 'Benefícios CheckCadete',
    body: 'Há uma actualização sobre os teus benefícios (pace). Abre a app para ver.',
};

// A app mostra a situação do pace num banner (GET /pace-compliance/me): o link abre a página inicial
const APP_HOME = APP_ROUTES.home;

// Notificações do Pace: em risco, suspensão, reposição, isenções e o limite de segurança (staff).
// Os estudantes são identificados por intraId/login; só recebem quem já entrou na CheckCadete.
@Injectable()
export class PaceNotificationsService {
    private readonly logger = new Logger(PaceNotificationsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
        private readonly config: ConfigService,
        private readonly access: AccessService,
    ) { }

    // Chamado no fim de cada avaliação (cron, webhook, CSV, isenção, alteração de regra)
    afterEvaluation(outcome: PaceEvaluationOutcome): void {
        this.run('afterEvaluation', async () => {
            const users = await this.resolveUsers([
                ...outcome.suspended.map((item) => item.status),
                ...outcome.restored.map((item) => item.status),
                ...outcome.atRisk.map((item) => item.status),
            ]);

            for (const { status, rule } of outcome.suspended) {
                const userId = users.get(status.id);

                if (userId) {
                    await this.notifications.notify({
                        userIds: [userId],
                        type: 'PACE_STATUS',
                        title: '⛔ Benefícios suspensos',
                        body: rule
                            ? `O teu pace (${status.pace}) está acima do limite (${rule.maxPace}). ` +
                                'Refeições, eventos e PlayStation ficam suspensos até regularizares o pace.'
                            : 'Concluíste o Common Core (Transcender): pelas regras da 42 Luanda, deixas de ter ' +
                                'acesso às refeições, eventos e PlayStation. Fala com o staff se achares que é um engano.',
                        url: APP_HOME,
                        urgency: 'high',
                        tag: 'pace-status',
                        push: PACE_PUSH,
                    });
                }
            }

            for (const { status, reason } of outcome.restored) {
                const userId = users.get(status.id);

                if (userId) {
                    // Notícia boa: pode aparecer no ecrã bloqueado
                    await this.notifications.notify({
                        userIds: [userId],
                        type: 'PACE_STATUS',
                        title: '✅ Benefícios repostos',
                        body: `Voltas a ter acesso às refeições, eventos e PlayStation. ${reason}`,
                        url: APP_HOME,
                        tag: 'pace-status',
                    });
                }
            }

            for (const { status, rule } of outcome.atRisk) {
                const userId = users.get(status.id);

                if (userId) {
                    await this.notifyAtRisk(userId, status, rule);
                }
            }

            for (const [ruleId, { rule, count }] of outcome.blockedBySafetyLimit) {
                // No máximo um aviso por regra e por dia (a avaliação corre de hora a hora)
                await this.notifications.notifyOnce(`pace-safety:${ruleId}:${this.day(new Date())}`, {
                    userIds: await this.staffIds(),
                    type: 'PACE_SAFETY_LIMIT',
                    title: '🛑 Suspensões de pace em espera',
                    body: `A regra "${rule.name}" ia suspender mais ${count} estudante(s) do que o número confirmado. ` +
                        'Revê o relatório da regra e confirma de novo.',
                    url: ADMIN_ROUTES.paceRule(ruleId),
                    urgency: 'high',
                    tag: `pace-safety-${ruleId}`,
                });
            }
        });
    }

    exemptionChanged(status: StudentRef, exempt: boolean, reason: string): void {
        this.run('exemptionChanged', async () => {
            const userId = (await this.resolveUsers([status])).get(status.id);

            if (!userId) {
                return;
            }

            await this.notifications.notify({
                userIds: [userId],
                type: 'PACE_STATUS',
                title: exempt ? 'Isenção de pace concedida' : 'Isenção de pace removida',
                body: exempt
                    ? `Os teus benefícios não dependem do pace enquanto a isenção estiver em vigor. ${reason}`
                    : 'Os teus benefícios voltam a depender do teu pace.',
                url: APP_HOME,
                tag: 'pace-status',
                push: PACE_PUSH,
            });
        });
    }

    // Um aviso por semana enquanto estiver em risco, e um último aviso nos dias antes do prazo
    private async notifyAtRisk(userId: string, status: StudentRef, rule: PaceRuleInput): Promise<void> {
        const now = new Date();
        const daysLeft = Math.ceil((rule.enforceFrom.getTime() - now.getTime()) / DAY_MS);
        const final = daysLeft <= FINAL_WARNING_DAYS;
        const key = final
            ? `pace-risk-final:${status.id}:${rule.id}:${rule.enforceFrom.getTime()}`
            : `pace-risk:${status.id}:${rule.id}:${this.weekOf(now)}`;

        await this.notifications.notifyOnce(key, {
            userIds: [userId],
            type: 'PACE_STATUS',
            title: final ? '⚠️ Último aviso: o teu pace está acima do limite' : '⚠️ O teu pace está acima do limite',
            body: `Pace ${status.pace} (limite ${rule.maxPace}). Se não regularizares até ${this.date(rule.enforceFrom)}, ` +
                'as refeições, os eventos e a PlayStation ficam suspensos.',
            url: APP_HOME,
            urgency: final ? 'high' : 'normal',
            tag: 'pace-status',
            push: PACE_PUSH,
        });
    }

    // statusId → User.id (pelo intraId ou, na falta dele, pelo login)
    private async resolveUsers(statuses: StudentRef[]): Promise<Map<string, string>> {
        const intraIds = statuses.flatMap((status) => (status.intraId !== null ? [status.intraId] : []));
        const logins = statuses.flatMap((status) => (status.login ? [status.login.toLowerCase()] : []));

        if (intraIds.length === 0 && logins.length === 0) {
            return new Map();
        }

        const users = await this.prisma.user.findMany({
            where: { OR: [{ intraId: { in: intraIds } }, { login: { in: logins } }] },
            select: { id: true, intraId: true, login: true },
        });

        const byIntraId = new Map(users.map((user) => [user.intraId, user.id]));
        const byLogin = new Map(users.map((user) => [user.login.toLowerCase(), user.id]));

        return new Map(statuses.flatMap((status) => {
            const userId = (status.intraId !== null ? byIntraId.get(status.intraId) : undefined)
                ?? (status.login ? byLogin.get(status.login.toLowerCase()) : undefined);
            return userId ? [[status.id, userId] as const] : [];
        }));
    }

    // Quem tem acesso ao Pace no painel (ADMIN, super admins e STAFF com a permissão)
    private staffIds(): Promise<string[]> {
        return this.access.userIdsWithAccess(StaffArea.PACE);
    }

    private get timezone(): string {
        return this.config.get<string>('pace.timezone') ?? 'Africa/Luanda';
    }

    private date(value: Date): string {
        return new Intl.DateTimeFormat('pt-PT', { timeZone: this.timezone, day: '2-digit', month: '2-digit', year: 'numeric' })
            .format(value);
    }

    private day(value: Date): string {
        return new Intl.DateTimeFormat('en-CA', { timeZone: this.timezone }).format(value);
    }

    // Segunda-feira da semana (hora de Luanda), para o aviso semanal
    private weekOf(value: Date): string {
        const local = new Date(`${this.day(value)}T00:00:00Z`);
        const weekday = (local.getUTCDay() + 6) % 7; // 0 = segunda
        local.setUTCDate(local.getUTCDate() - weekday);
        return local.toISOString().slice(0, 10);
    }

    private run(name: string, task: () => Promise<void>): void {
        task().catch((error) => this.logger.error(
            `Falha nas notificações do pace (${name})`,
            error instanceof Error ? error.stack : String(error),
        ));
    }
}
