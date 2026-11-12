import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { NotificationApp, Role } from '../../../generated/prisma/enums';
import type { Meal, MealType } from '../../../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { SlackService } from '../notifications/slack.service';
import { context, escape, link, message, quote, section, stars, truncate } from '../notifications/slack.format';
import { ADMIN_ROUTES, APP_ROUTES } from '../notifications/frontend-routes';

const APP_MEALS = APP_ROUTES.meals;
const adminMealUrl = ADMIN_ROUTES.meal;
const MAX_COMMENT = 1500; // Comentários maiores ficam cortados no Slack (o texto completo está no painel)

const MEAL_LABELS: Record<MealType, string> = {
    BREAKFAST: 'Pequeno-almoço',
    MORNING_SNACK: 'Lanche da manhã',
    LUNCH: 'Almoço',
    AFTERNOON_SNACK: 'Lanche da tarde',
    DINNER: 'Jantar',
};

// Avisa os cadetes quando uma refeição fica disponível na copa.
// Só recebe quem pode levantar a refeição: estudantes do cursus, sem bloqueio activo e sem suspensão por pace ou freeze.
@Injectable()
export class MealNotificationsService {
    private readonly logger = new Logger(MealNotificationsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
        private readonly slack: SlackService,
    ) { }

    // Não espera pelo envio: criar a refeição não pode ficar à espera de centenas de pushes
    mealCreated(meal: Pick<Meal, 'id' | 'name' | 'type' | 'cursusId'>): void {
        this.run('mealCreated', async () => {
            const userIds = await this.eligibleStudentIds(meal.cursusId);
            const label = MEAL_LABELS[meal.type];
            const title = `🍽️ ${label} servido na copa`;
            const body = `Hoje há ${meal.name}. Dirige-te à copa para levantares a tua refeição.`;

            await this.notifications.notify({
                userIds,
                type: 'MEAL_AVAILABLE',
                title,
                body,
                url: APP_MEALS,
                urgency: 'high',
                tag: `meal-${meal.id}`,
                data: { mealId: meal.id, mealType: meal.type },
            });

            // Slack: o mesmo aviso que os cadetes recebem, com quantos foram avisados
            const panelUrl = this.slack.url(NotificationApp.ADMIN, adminMealUrl(meal.id));

            await this.slack.post('meals', message(
                `${title}: ${body}`,
                section(`*${escape(title)}*\n${escape(body)}`),
                context(
                    `📣 Notificação enviada a *${userIds.length}* ${userIds.length === 1 ? 'estudante' : 'estudantes'}`,
                    panelUrl && link(panelUrl, 'Ver no painel →'),
                ),
            ));
        });
    }

    // Nova avaliação de uma refeição. Numa avaliação anónima, o autor nem é lido da base de dados.
    reviewCreated(reviewId: string): void {
        this.run('reviewCreated', async () => {
            const review = await this.prisma.mealReview.findUnique({
                where: { id: reviewId },
                select: {
                    rating: true,
                    comment: true,
                    isAnonymous: true,
                    userId: true,
                    meal: { select: { id: true, name: true, type: true } },
                },
            });

            if (!review) {
                return;
            }

            const author = review.isAnonymous
                ? null
                : await this.prisma.user.findUnique({
                    where: { id: review.userId },
                    select: { displayName: true, login: true },
                });

            const label = MEAL_LABELS[review.meal.type];
            const comment = review.comment?.trim();
            const panelUrl = this.slack.url(NotificationApp.ADMIN, adminMealUrl(review.meal.id));
            const authorText = author
                ? `👤 ${escape(author.displayName || author.login)} (${escape(author.login)})`
                : '🕶️ Avaliação anónima';

            await this.slack.post('meals', message(
                `⭐ ${review.rating}/5 · ${label}: ${review.meal.name}${comment ? ` · "${truncate(comment, 200)}"` : ''}`,
                section(
                    `*⭐ Nova avaliação · ${escape(label)}*\n` +
                    `${escape(review.meal.name)}\n` +
                    `${stars(review.rating)}  *${review.rating}/5*`,
                ),
                section(comment ? quote(truncate(comment, MAX_COMMENT)) : '_Sem comentário._'),
                context(authorText, panelUrl && link(panelUrl, 'Ver avaliações no painel →')),
            ));
        });
    }

    private async eligibleStudentIds(cursusId: number): Promise<string[]> {
        const now = new Date();

        const students = await this.prisma.user.findMany({
            where: {
                role: Role.STUDENT,
                cursusId,
                // Mesma regra do isManualBlockActive: bloqueio sem data ou ainda dentro do prazo
                NOT: {
                    isBlocked: true,
                    OR: [{ blockedUntil: null }, { blockedUntil: { gt: now } }],
                },
            },
            select: { id: true, intraId: true, login: true },
        });

        if (students.length === 0) {
            return [];
        }

        // Suspensos por pace ou em freeze não podem levantar refeições (ver PaceEnforcementService.getBenefitRestriction)
        const restricted = await this.prisma.studentPaceStatus.findMany({
            where: {
                OR: [{ suspended: true }, { isFrozen: true }],
                AND: {
                    OR: [
                        { intraId: { in: students.map((student) => student.intraId) } },
                        { login: { in: students.map((student) => student.login) } },
                    ],
                },
            },
            select: { intraId: true, login: true },
        });

        const restrictedIntraIds = new Set(restricted.map((status) => status.intraId));
        const restrictedLogins = new Set(restricted.map((status) => status.login));

        return students
            .filter((student) => !restrictedIntraIds.has(student.intraId) && !restrictedLogins.has(student.login))
            .map((student) => student.id);
    }

    private run(name: string, task: () => Promise<void>): void {
        task().catch((error) => this.logger.error(
            `Falha nas notificações das refeições (${name})`,
            error instanceof Error ? error.stack : String(error),
        ));
    }
}
