import { Module } from '@nestjs/common';
import { PingModule } from '../integrations/42ping/42ping.module';
import { PrismaModule } from '../database/prisma.module';

import { VisitFeedbackSyncService } from './visit-feedback-sync.service';
import { VisitFeedbackSyncScheduler } from './visit-feedback-sync.scheduler';
import { VisitFeedbackController } from './visit-feedback.controller';
import { VisitFeedbackService } from './visit-feedback.service';

@Module({
    imports: [
        PrismaModule,
        PingModule,
    ],
    controllers: [
        VisitFeedbackController,
    ],
    providers: [
        VisitFeedbackService,
        VisitFeedbackSyncService,
        VisitFeedbackSyncScheduler,
    ],
    exports: [
        VisitFeedbackService,
        VisitFeedbackSyncService,
    ],
})
export class VisitFeedbackModule { }