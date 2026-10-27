import { Module } from '@nestjs/common';

import { PingModule } from '../../integrations/42ping/42ping.module';
import { PrismaModule } from '../../database/prisma.module';

import { FeedbackInvitesController } from './feedback-invites.controller';
import { FeedbackInvitesService } from './feedback-invites.service';

@Module({
    imports: [
        PrismaModule,
        PingModule,
    ],
    controllers: [
        FeedbackInvitesController,
    ],
    providers: [
        FeedbackInvitesService,
    ],
})
export class FeedbackInvitesModule { }