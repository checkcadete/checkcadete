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
      // Não há `isSubscribed`: a listagem de eventos da Intra não diz se o
      // utilizador está inscrito, e devolver sempre `false` era enganador.
      // A inscrição real vê-se em GET /events/:eventId/users.
    };
  }

  toResponseList(events: IntraEvent[]): EventResponseDto[] {
    return events.map((event) => this.toResponse(event));
  }
}
