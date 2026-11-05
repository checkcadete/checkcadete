import { Module } from '@nestjs/common';

import { PrismaModule } from '../database/prisma.module';
import { IntraModule } from '../integrations/intra/intra.module';

import { ReportsController } from './reports.controller';
import { ReportsEventsService } from './reports-events.service';
import { ReportsMealsService } from './reports-meals.service';
import { ReportsMealsRecipientsService } from './reports-meals-recipients.service';
import { ReportsUsersService } from './reports-users.service';

@Module({
  imports: [PrismaModule, IntraModule],
  controllers: [ReportsController],
  providers: [
    ReportsEventsService,
    ReportsMealsService,
    ReportsMealsRecipientsService,
    ReportsUsersService,
  ],
})
export class ReportsModule {}
