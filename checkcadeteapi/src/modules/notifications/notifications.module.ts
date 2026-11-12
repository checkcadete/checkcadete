import { Module } from '@nestjs/common';

import { PrismaModule } from '../database/prisma.module';
import { AccessModule } from '../access/access.module';

import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationsScheduler } from './notifications.scheduler';
import { WebPushService } from './web-push.service';
import { SlackService } from './slack.service';

// Centro de notificações + Web Push. Outros módulos importam este módulo e usam NotificationsService.notify().
@Module({
    imports: [
        PrismaModule,
        AccessModule,
    ],
    controllers: [
        NotificationsController,
    ],
    providers: [
        NotificationsService,
        NotificationsScheduler,
        WebPushService,
        SlackService,
    ],
    exports: [
        NotificationsService,
        SlackService,
    ],
})
export class NotificationsModule { }
