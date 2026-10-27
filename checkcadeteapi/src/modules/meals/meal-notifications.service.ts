import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { Role } from '../../../generated/prisma/enums';
import type { Meal, MealType } from '../../../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

const APP_MEALS = '/cadet/meals';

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
    ) { }

    // Não espera pelo envio: criar a refeição não pode ficar à espera de centenas de pushes
    mealCreated(meal: Pick<Meal, 'id' | 'name' | 'type' | 'cursusId'>): void {
        this.run('mealCreated', async () => {
            const userIds = await this.eligibleStudentIds(meal.cursusId);
            const label = MEAL_LABELS[meal.type];

            await this.notifications.notify({
                userIds,
                type: 'MEAL_AVAILABLE',
                title: `🍽️ ${label} servido na copa`,
                body: `Hoje há ${meal.name}. Dirige-te à copa para levantares a tua refeição.`,
                url: APP_MEALS,
                urgency: 'high',
                tag: `meal-${meal.id}`,
                data: { mealId: meal.id, mealType: meal.type },
            });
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
