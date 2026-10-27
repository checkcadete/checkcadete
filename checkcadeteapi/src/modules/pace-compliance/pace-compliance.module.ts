import { Module } from '@nestjs/common';

import { PrismaModule } from '../database/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccessModule } from '../access/access.module';

import { PaceComplianceController } from './pace-compliance.controller';
import { PaceWebhooksController } from './pace-webhooks.controller';
import { PaceEnforcementService } from './pace-enforcement.service';
import { PaceDataService } from './pace-data.service';
import { PaceAdminService } from './pace-admin.service';
import { PaceComplianceScheduler } from './pace-compliance.scheduler';
import { PaceNotificationsService } from './pace-notifications.service';
import { WebhookSecretGuard } from './guards/webhook-secret.guard';

@Module({
    imports: [
        PrismaModule,
        NotificationsModule,
        AccessModule,
    ],
    controllers: [
        PaceComplianceController,
        PaceWebhooksController,
    ],
    providers: [
        PaceEnforcementService,
        PaceDataService,
        PaceAdminService,
        PaceComplianceScheduler,
        PaceNotificationsService,
        WebhookSecretGuard,
    ],
    exports: [
        PaceEnforcementService, // Usado pelas refeições e eventos para verificar a suspensão
    ],
})
export class PaceComplianceModule { }
