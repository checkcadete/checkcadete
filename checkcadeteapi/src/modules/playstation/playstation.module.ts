import { Module } from '@nestjs/common';

import { PrismaModule } from '../database/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';

import { PsStudentController } from './controllers/ps-student.controller';
import { PsAdminController } from './controllers/ps-admin.controller';

import { PsIntraClient } from './intra/ps-intra.client';
import { PsSettingsService } from './services/ps-settings.service';
import { PsAuditService } from './services/ps-audit.service';
import { PsUsersService } from './services/ps-users.service';
import { PsEligibilityService } from './services/ps-eligibility.service';
import { PsReservationsService } from './services/ps-reservations.service';
import { PsCatalogService } from './services/ps-catalog.service';
import { PsDisciplineService } from './services/ps-discipline.service';
import { PsNotificationsService } from './services/ps-notifications.service';
import { PlaystationScheduler } from './playstation.scheduler';

// Política de Utilização da PlayStation 42 Luanda (Agosto 2025)
@Module({
    imports: [
        PrismaModule,
        NotificationsModule,
    ],
    controllers: [
        PsStudentController,
        PsAdminController,
    ],
    providers: [
        PsIntraClient,
        PsSettingsService,
        PsAuditService,
        PsUsersService,
        PsEligibilityService,
        PsReservationsService,
        PsCatalogService,
        PsDisciplineService,
        PsNotificationsService,
        PlaystationScheduler,
    ],
})
export class PlaystationModule { }
