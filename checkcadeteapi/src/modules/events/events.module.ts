import { Module } from '@nestjs/common';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { IntraModule } from '../integrations/intra/intra.module';
import { EventMapper } from './events.mapper';

@Module({
  imports: [IntraModule],
  controllers: [EventsController],
  providers: [EventsService, EventMapper],
})
export class EventsModule {}
