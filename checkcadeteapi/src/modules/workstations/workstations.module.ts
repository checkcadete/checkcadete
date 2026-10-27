import { Module } from '@nestjs/common';

import { PrismaModule } from '../database/prisma.module';
import { StorageModule } from '../storage/storage.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccessModule } from '../access/access.module';

import { WsStudentController } from './controllers/ws-student.controller';
import { WsAdminController } from './controllers/ws-admin.controller';
import { WsReportsController } from './controllers/ws-reports.controller';
import { WsReportsService } from './services/ws-reports.service';

import { WsUsersService } from './services/ws-users.service';
import { WsWorkstationsService } from './services/ws-workstations.service';
import { WsTicketsService } from './services/ws-tickets.service';
import { WsLiveService } from './services/ws-live.service';
import { WsLocationsService } from './services/ws-locations.service';
import { WsNotificationsService } from './services/ws-notifications.service';
import { WsIntraClient } from './intra/ws-intra.client';
import { WorkstationsScheduler } from './workstations.scheduler';

// SGA: mapa dos postos dos clusters e helpdesk técnico (reporte → staff → resolução)
@Module({
    imports: [
        PrismaModule,
        StorageModule,
        NotificationsModule,
        AccessModule,
    ],
    controllers: [
        WsReportsController,
        WsAdminController,
        WsStudentController,
    ],
    providers: [
        WsUsersService,
        WsWorkstationsService,
        WsTicketsService,
        WsLiveService,
        WsLocationsService,
        WsNotificationsService,
        WsReportsService,
        WsIntraClient,
        WorkstationsScheduler,
    ],
})
export class WorkstationsModule { }
