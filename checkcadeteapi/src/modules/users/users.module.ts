import { Module, forwardRef } from '@nestjs/common';

import { PrismaModule } from '../database/prisma.module';
import { IntraModule } from '../integrations/intra/intra.module';
import { NotificationsModule } from '../notifications/notifications.module';

import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { AccountNotificationsService } from './account-notifications.service';
import { UsersScheduler } from './users.scheduler';

@Module({
  imports: [
    PrismaModule,
    NotificationsModule,
    forwardRef(() => IntraModule), // forwardRef é usado para resolver dependências circulares entre módulos. Neste caso, o módulo IntraModule depende do UsersModule e vice-versa. Ao usar forwardRef, estamos dizendo ao NestJS para resolver a dependência de forma atrasada, permitindo que ambos os módulos sejam carregados corretamente.
  ],
  controllers: [
    UsersController,
  ],
  providers: [
    UsersService,
    AccountNotificationsService,
    UsersScheduler,
  ],
  exports: [
    UsersService,
  ],
})
export class UsersModule { }