import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { IntraModule } from './modules/integrations/intra/intra.module';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './modules/database/prisma.module';
import configuration from './config/configuration';
import { validationSchema } from './config/env.validation';
import { EventsModule } from './modules/events/events.module';
import { RedisModule } from './redis/redis.module';
import { MealsModule } from './modules/meals/meals.module';
import { CoursesModule } from './modules/courses/courses.module';
import { ManagedEventsModule } from './modules/managed-events/managed-events.module';
import { VisitFeedbackModule } from './modules/visit-feedback/visit-feedback.module';
import { ScheduleModule } from '@nestjs/schedule';
import { PaceComplianceModule } from './modules/pace-compliance/pace-compliance.module';
import { PlaystationModule } from './modules/playstation/playstation.module';
import { ReportsModule } from './modules/reports/reports.module';
import { WorkstationsModule } from './modules/workstations/workstations.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AccessModule } from './modules/access/access.module';

@Module({
  imports: [
    // ConfigModule: é um módulo que carrega as variáveis de ambiente do arquivo .env e as torna acessíveis em toda a aplicação.
    ConfigModule.forRoot({
      isGlobal: true, // evita importar ConfigModule em todos os módulos.
      cache: true, // habilita cache para melhorar a performance.
      expandVariables: true, // habilita a expansão de variáveis de ambiente no arquivo .env.
      envFilePath: '.env', // define o caminho do arquivo .env.
      load: [configuration], // carrega a configuração do arquivo configuration.ts, que organiza as variáveis de ambiente em uma estrutura de objecto.
      validationSchema, // valida as variáveis de ambiente usando o schema definido em env.validation.ts, garantindo que todas as variáveis necessárias estejam presentes e correctas.
      validationOptions: { // opções de validação do Joi, que é a biblioteca usada para validar as variáveis de ambiente.
        abortEarly: false, // permite que todas as variáveis de ambiente sejam validadas, mesmo que uma falhe, para que o desenvolvedor saiba todas as variáveis que estão faltando ou incorrectas.
      },
    }),
    ScheduleModule.forRoot(), // Módulo para agendamento de tarefas
    PrismaModule, // Banco de dados
    RedisModule,
    AuthModule,
    IntraModule,
    EventsModule,
    MealsModule,
    CoursesModule,
    ManagedEventsModule,
    VisitFeedbackModule,
    ReportsModule,
    PaceComplianceModule,
    PlaystationModule,
    WorkstationsModule,
    NotificationsModule,
    AccessModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
