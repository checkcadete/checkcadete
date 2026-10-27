import { Injectable } from '@nestjs/common';

import { EventResponseDto } from './dto/event-response.dto';
import { IntraEvent } from '../integrations/intra/intra.types';

@Injectable()
export class EventMapper {
  toResponse(event: IntraEvent): EventResponseDto {
    return {
      id: event.id,
      name: event.name,
      description: event.description,
      location: event.location,
      beginAt: event.begin_at,
      endAt: event.end_at,
      kind: event.kind,
      maxPeople: event.max_people,
      subscribers: event.nbr_subscribers,
      isSubscribed: false,
    };
  }

  toResponseList(events: IntraEvent[]): EventResponseDto[] {
    return events.map((event) => this.toResponse(event));
  }
}
