import { ManagedEventQueryDto } from '../../managed-events/dto/managed-event-query.dto';

/**
 * Filtros da lista de eventos do 42Ping (GET /visit-feedback/events).
 * São os mesmos de GET /managed-events, para que a tabela de eventos avaliados
 * se comporte igual sem exigir a permissão de gestão de eventos.
 */
export class VisitFeedbackEventsQueryDto extends ManagedEventQueryDto {}
