import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  Body,
  Param,
  ParseIntPipe, // O ParseIntPipe é um pipe do NestJS que converte automaticamente o valor do parâmetro de rota (neste caso, eventId) de string para número inteiro. Ele também valida se o valor fornecido é um número válido e lança uma exceção se não for. Isso garante que o parâmetro eventId seja sempre tratado como um número inteiro dentro do método do controlador.
  Post,
} from '@nestjs/common';

import { CacheTTL } from '@nestjs/cache-manager';
import { HttpCacheInterceptor } from '../../common/interceptors/http-cache.interceptor';

import { EventsService } from './events.service';
import { EventQueryDto } from './dto/event-query.dto';
import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import {
  ApiCookieAuth, // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  ApiForbiddenResponse, // Documenta a resposta HTTP 403 (Forbidden) para indicar que o utilizador não tem permissão para acessar o recurso solicitado. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem as permissões adequadas que eles receberão um erro 403.
  ApiNoContentResponse, // Documenta a resposta HTTP 204 (No Content) para indicar que a operação foi bem-sucedida, mas não há conteúdo adicional a ser retornado na resposta. Isso é útil para endpoints que realizam ações sem retornar dados, como logout ou exclusão de recursos.
  ApiOkResponse, // Documenta a resposta HTTP 200 (OK) para indicar que a operação foi bem-sucedida e que o recurso solicitado foi retornado com sucesso. Isso ajuda a informar aos desenvolvedores que o endpoint retornará dados válidos quando a solicitação for bem-sucedida.
  ApiOperation, // Documenta a operação do endpoint, permitindo que os desenvolvedores forneçam uma descrição detalhada do que o endpoint faz, quais parâmetros ele aceita e quais respostas ele retorna. Isso ajuda a melhorar a compreensão do endpoint na documentação gerada pelo Swagger.
  ApiQuery, // Documenta os parâmetros de consulta (query parameters) aceitos pelo endpoint, permitindo que os desenvolvedores forneçam informações sobre quais parâmetros podem ser usados na solicitação e como eles afetam o comportamento do endpoint. Isso ajuda a melhorar a compreensão dos parâmetros de consulta na documentação gerada pelo Swagger.
  ApiTags, // Agrupa os endpoints relacionados sob uma tag específica na documentação do Swagger, permitindo que os desenvolvedores naveguem facilmente pelos endpoints relacionados a um determinado recurso ou funcionalidade. Isso ajuda a organizar a documentação e melhorar a experiência do utilizador ao explorar a API.
  ApiUnauthorizedResponse, // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada que eles receberão um erro 401.
  ApiParam, // Documenta os parâmetros de rota (path parameters) aceitos pelo endpoint, permitindo que os desenvolvedores forneçam informações sobre quais parâmetros devem ser incluídos na URL da solicitação e como eles afetam o comportamento do endpoint. Isso ajuda a melhorar a compreensão dos parâmetros de rota na documentação gerada pelo Swagger.
  ApiBody, // Documenta o corpo da solicitação (request body) aceito pelo endpoint, permitindo que os desenvolvedores forneçam informações sobre a estrutura e o formato dos dados esperados na solicitação. Isso ajuda a melhorar a compreensão do corpo da solicitação na documentação gerada pelo Swagger.
  ApiResponse, // Documenta as respostas HTTP retornadas pelo endpoint, permitindo que os desenvolvedores forneçam informações sobre os códigos de status, mensagens e formatos de resposta esperados. Isso ajuda a melhorar a compreensão das respostas do endpoint na documentação gerada pelo Swagger.
  ApiConflictResponse, // Documenta a resposta HTTP 409 (Conflict) para indicar que a solicitação não pôde ser concluída devido a um conflito com o estado atual do recurso. Isso ajuda a informar aos desenvolvedores que tentarem realizar uma ação que entra em conflito com o estado atual do recurso que eles receberão um erro 409.
  ApiExcludeEndpoint, // Exclui o endpoint da documentação gerada pelo Swagger, permitindo que os desenvolvedores ocultem endpoints específicos que não devem ser expostos publicamente. Isso é útil para endpoints internos ou experimentais que não devem ser acessados por utilizadores externos.
  ApiCreatedResponse, // Documenta a resposta HTTP 201 (Created) para indicar que a solicitação foi bem-sucedida e que um novo recurso foi criado como resultado. Isso ajuda a informar aos desenvolvedores que tentarem criar um recurso que eles receberão uma confirmação de sucesso com o código de status 201.
  ApiConsumes, // Documenta a resposta HTTP 201 (Created) para indicar que a solicitação foi bem-sucedida e que um novo recurso foi criado como resultado. Isso ajuda a informar aos desenvolvedores que tentarem criar um recurso que eles receberão uma confirmação de sucesso com o código de status 201.
  getSchemaPath,
} from '@nestjs/swagger';

import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { CreateEventRatingDto } from './dto/create-event-rating.dto';
import { CreateEventCommentDto } from './dto/create-event-comment.dto';
import { EventCommentQueryDto } from './dto/event-comment-query.dto';
import { EventRatingResponseDto } from './dto/event-rating-response.dto';
import { EventCommentResponseDto } from './dto/event-comment-response.dto';
import { EventUsersQueryDto } from './dto/event-users-query.dto';
import { EventUserPresenceResponseDto } from './dto/event-user-presence-response.dto';
import { EventAttendanceScanDto } from './dto/event-attendance-scan.dto';
import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { EventResponseDto } from './dto/event-response.dto';
import { EventRatingTotalResponseDto } from './dto/event-rating-total-response.dto';
import {
  AttendanceActionResponseDto,
  EventCommentListResponseDto,
  EventListResponseDto,
  EventUserPresenceListResponseDto,
} from './dto/event-response-wrappers.dto';

@ApiTags('Eventos') // Define a tag para o Swagger, agrupando os endpoints relacionados a eventos sob o título "Eventos" na documentação da API.
// A cache HTTP é aplicada rota a rota (e não no controller inteiro): presenças,
// "a minha avaliação" e "o meu comentário" mudam com os POST deste controller e
// não podem ficar presas na cache durante minutos.
@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  })
  @ApiOperation({
    operationId: 'listEvents',
    summary: 'Lista de eventos',
    description: 'Retorna uma lista de eventos com paginação.',
  }) // Fornece uma breve descrição do endpoint, explicando que ele retorna uma lista de eventos.
  @ApiQuery({
    name: 'page',
    required: false,
    description:
      'Número da página a ser retornada. Se não for fornecido, o valor padrão será 1.',
    type: Number,
    example: 1,
  }) // Documenta o parâmetro de consulta `page`, indicando que ele é opcional e descrevendo seu propósito.
  @ApiQuery({
    name: 'perPage',
    required: false,
    description:
      'Número de eventos por página. Se não for fornecido, o valor padrão será 20.',
    type: Number,
    example: 20,
  }) // Documenta o parâmetro de consulta `perPage`, indicando que ele é opcional e descrevendo seu propósito.
  @ApiOkResponse({
    description: 'Lista de eventos retornada com sucesso.',
    type: EventListResponseDto,
  }) // Documenta a resposta HTTP 200 (OK), indicando que a operação foi bem-sucedida e que a lista de eventos foi retornada.
  @ApiResponse({
    status: 404,
    description: 'Erro ao listar eventos.',
  })
  @ApiUnauthorizedResponse({
    description:
      'Utilizador não autenticado ou token de acesso inválido. O acesso ao recurso é negado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized), indicando que o utilizador não está autenticado ou que o token de acesso fornecido é inválido.
  @ApiForbiddenResponse({
    description:
      'Utilizador autenticado, mas sem permissão para acessar o recurso. O acesso ao recurso é negado.',
  }) // Documenta a resposta HTTP 403 (Forbidden), indicando que o utilizador está autenticado, mas não tem permissão para acessar o recurso solicitado.
  @ApiNoContentResponse({
    description: 'Nenhum evento encontrado para os critérios fornecidos.',
  }) // Documenta a resposta HTTP 204 (No Content), indicando que a operação foi bem-sucedida, mas não há eventos correspondentes aos critérios fornecidos.
  @UseInterceptors(HttpCacheInterceptor)
  @CacheTTL(300000) // 5 minutos em milissegundos
  async findAll(@Req() request, @Query() query: EventQueryDto) {
    return this.eventsService.findAll(request.user, query);
  }

  @Get(':eventId')
  @ApiCookieAuth('accessTokenCookie')
  @ApiOperation({
    operationId: 'getEvent',
    summary: 'Detalhe de um evento',
    description:
      'Retorna um evento da Intra pelo ID, com o mesmo formato e o mesmo âmbito (campus/cursus) da listagem de eventos.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiOkResponse({
    description: 'Evento retornado com sucesso.',
    type: EventResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Evento não encontrado.',
  })
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado ou sessão do Intra expirada.',
  })
  @ApiResponse({
    status: 502,
    description: 'Não foi possível obter o evento da Intra.',
  })
  @UseInterceptors(HttpCacheInterceptor)
  @CacheTTL(300000) // 5 minutos em milissegundos
  async findOne(
    @Req() request,
    @Param('eventId', ParseIntPipe) eventId: number,
  ) {
    return this.eventsService.findOne(request.user, eventId);
  }

  @Post(':eventId/rating') // : Define que o endpoint aceita requisições POST para a rota /events/:eventId/rating, onde :eventId é um parâmetro de rota que representa o ID do evento a ser avaliado.
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada que eles receberão um erro 401.
  @ApiOperation({
    operationId: 'rateEvent',
    summary: 'Avalia um evento',
    description:
      'Permite ao utilizador autenticado atribuir uma avaliação de 1 a 5 estrelas a um evento. Cada utilizador pode avaliar um evento apenas uma vez.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiBody({
    type: CreateEventRatingDto,
  })
  @ApiCreatedResponse({
    description: 'Evento avaliado com sucesso.',
    type: EventRatingResponseDto,
  })
  @ApiConflictResponse({
    description: 'O utilizador já avaliou este evento.',
  })
  async rateEvent(
    @Param('eventId', ParseIntPipe) eventId: number,
    @CurrentUser()
    user: {
      id: string;
    },
    @Body() dto: CreateEventRatingDto,
  ) {
    return this.eventsService.rateEvent(user.id, eventId, dto);
  }

  @Post(':eventId/comments') // : Define que o endpoint aceita requisições POST para a rota /events/:eventId/comments, onde :eventId é um parâmetro de rota que representa o ID do evento a ser comentado.
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @ApiOperation({
    operationId: 'commentEvent',
    summary: 'Comenta um evento',
    description:
      'Permite ao utilizador autenticado comentar um evento. O comentário pode ser público ou anónimo. Cada utilizador pode comentar um evento apenas uma vez.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiBody({
    type: CreateEventCommentDto,
  })
  @ApiCreatedResponse({
    description: 'Comentário criado com sucesso.',
    type: EventCommentResponseDto,
  })
  @ApiConflictResponse({
    description: 'O utilizador já comentou este evento.',
  })
  async commentEvent(
    @Param('eventId', ParseIntPipe) eventId: number,
    @CurrentUser()
    user: {
      id: string;
    },
    @Body() dto: CreateEventCommentDto,
  ) {
    return this.eventsService.commentEvent(user.id, eventId, dto);
  }

  @Get(':eventId/rating')
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @ApiOperation({
    operationId: 'getEventRating',
    summary: 'Consulta a avaliação de um evento',
    description:
      'Retorna a média das avaliações e o número total de avaliações do evento.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiOkResponse({
    description: 'Avaliação do evento retornada com sucesso.',
    type: EventRatingTotalResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Evento não encontrado.',
  })
  @UseInterceptors(HttpCacheInterceptor)
  @CacheTTL(300000) // 5 minutos em milissegundos
  async getEventRating(@Param('eventId', ParseIntPipe) eventId: number) {
    return this.eventsService.getEventRating(eventId);
  }

  @Get(':eventId/comments')
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @ApiOperation({
    operationId: 'listEventComments',
    summary: 'Lista os comentários de um evento',
    description:
      'Retorna uma lista de comentários associados a um evento específico.',
  })
  @ApiParam({
    name: 'eventId',
    type: Number,
    description: 'ID do evento no Intra.',
    example: 123,
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Número da página a ser retornada.',
    example: 1,
  })
  @ApiQuery({
    name: 'perPage',
    required: false,
    type: Number,
    description: 'Número de comentários por página.',
    example: 20,
  })
  @ApiOkResponse({
    description: 'Comentários paginados retornados com sucesso.',
    type: EventCommentListResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Evento não encontrado.',
  })
  @UseInterceptors(HttpCacheInterceptor)
  @CacheTTL(300000) // 5 minutos em milissegundos
  async getEventCommentsPaginated(
    @Param('eventId', ParseIntPipe) eventId: number,
    @Query() query: EventCommentQueryDto,
  ) {
    return this.eventsService.getEventCommentsPaginated(eventId, query);
  }

  @Get('deprecated/:eventId/comments')
  @ApiExcludeEndpoint() // Exclui o endpoint da documentação gerada pelo Swagger, permitindo que os desenvolvedores ocultem endpoints específicos que não devem ser expostos publicamente. Isso é útil para endpoints internos ou experimentais que não devem ser acessados por utilizadores externos.
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @ApiOperation({
    operationId: 'listLegacyEventComments',
    summary: 'Lista os comentários de um evento',
    description:
      'Retorna os comentários de um evento. A identidade do autor não é apresentada quando o comentário foi marcado como anónimo.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiOkResponse({
    description: 'Comentários retornados com sucesso.',
    type: [EventCommentResponseDto],
  })
  @UseInterceptors(HttpCacheInterceptor)
  @CacheTTL(300000) // 5 minutos em milissegundos
  async getEventComments(@Param('eventId', ParseIntPipe) eventId: number) {
    return this.eventsService.getEventComments(eventId);
  }

  @Get(':eventId/my-rating')
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @ApiOperation({
    operationId: 'getMyEventRating',
    summary: 'Consulta a minha avaliação do evento',
    description:
      'Retorna a avaliação feita pelo utilizador autenticado para o evento. Retorna null caso ainda não tenha avaliado.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiOkResponse({
    description: 'Avaliação do utilizador retornada com sucesso.',
    schema: {
      nullable: true,
      allOf: [{ $ref: getSchemaPath(EventRatingResponseDto) }],
    },
  })
  async getMyEventRating(
    @Param('eventId', ParseIntPipe) eventId: number,
    @CurrentUser() user: { id: string },
  ) {
    return this.eventsService.getMyEventRating(user.id, eventId);
  }

  @Get(':eventId/my-comment')
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @ApiOperation({
    operationId: 'getMyEventComment',
    summary: 'Consulta o meu comentário do evento',
    description:
      'Retorna o comentário feito pelo utilizador autenticado para o evento. Retorna null caso ainda não tenha comentado.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiOkResponse({
    description: 'Comentário do utilizador retornado com sucesso.',
    schema: {
      nullable: true,
      allOf: [{ $ref: getSchemaPath(EventCommentResponseDto) }],
    },
  })
  async getMyEventComment(
    @Param('eventId', ParseIntPipe) eventId: number,
    @CurrentUser() user: { id: string },
  ) {
    return this.eventsService.getMyEventComment(user.id, eventId);
  }

  @Get(':eventId/users')
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @ApiOperation({
    operationId: 'listEventUsers',
    summary: 'Lista estudantes de um evento',
    description:
      'Retorna os estudantes associados ao evento no Intra juntamente com o estado de check-in e checkout armazenado no PostgreSQL.',
  })
  @ApiParam({
    name: 'eventId',
    description: 'ID do evento no Intra.',
    type: Number,
    example: 123,
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Número da página a ser retornada.',
    example: 1,
  })
  @ApiQuery({
    name: 'perPage',
    required: false,
    type: Number,
    description: 'Número de estudantes por página.',
    example: 30,
  })
  @ApiOkResponse({
    description:
      'Lista paginada de estudantes em um evento retornada com sucesso.',
    type: EventUserPresenceListResponseDto,
  })
  // Sem cache: o check-in/checkout feito no scanner tem de aparecer logo na lista.
  async getEventUsers(
    @Param('eventId', ParseIntPipe) eventId: number,
    @Query() query: EventUsersQueryDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.eventsService.getEventUsers(user.id, eventId, query);
  }

  @RequirePermission(StaffArea.EVENTS, AccessLevel.MANAGE)
  @UseGuards(RolesGuard) // O guard RolesGuard é responsável por verificar se o utilizador autenticado possui as funções (roles) necessárias para acessar o endpoint. Ele é usado em conjunto com o decorator @Roles para garantir que apenas utilizadores com as funções especificadas possam acessar o endpoint.
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @Post(':eventId/attendance/check-in')
  @ApiOperation({
    operationId: 'checkInEvent',
    summary: 'Regista o check-in de um estudante',
    description:
      'Regista no PostgreSQL a entrada de um estudante no evento. O estudante não precisa estar inscrito no evento no Intra.',
  })
  @ApiParam({
    name: 'eventId',
    type: Number,
    example: 123,
    description: 'ID do evento no Intra.',
  })
  @ApiBody({
    type: EventAttendanceScanDto,
  })
  @ApiCreatedResponse({
    description: 'Check-in realizado com sucesso.',
    type: AttendanceActionResponseDto,
  })
  @ApiConflictResponse({
    description: 'O estudante já realizou o check-in.',
  })
  async checkIn(
    @Param('eventId', ParseIntPipe) eventId: number,
    @Body() dto: EventAttendanceScanDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.eventsService.checkIn(user.id, eventId, dto);
  }

  @RequirePermission(StaffArea.EVENTS, AccessLevel.MANAGE)
  @UseGuards(RolesGuard) // O guard RolesGuard é responsável por verificar se o utilizador autenticado possui as funções (roles) necessárias para acessar o endpoint. Ele é usado em conjunto com o decorator @Roles para garantir que apenas utilizadores com as funções especificadas possam acessar o endpoint.
  @ApiCookieAuth('accessTokenCookie') // Indica que o endpoint requer autenticação via cookie, permitindo que o Swagger gere a documentação adequada para endpoints protegidos por autenticação baseada em cookies.
  @ApiUnauthorizedResponse({
    description: 'Utilizador não autenticado.',
  }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
  @Post(':eventId/attendance/check-out')
  @ApiOperation({
    operationId: 'checkOutEvent',
    summary: 'Regista o checkout de um estudante',
    description:
      'Regista no PostgreSQL a saída de um estudante. O checkout só pode ser realizado depois de um check-in.',
  })
  @ApiParam({
    name: 'eventId',
    type: Number,
    example: 123,
    description: 'ID do evento no Intra.',
  })
  @ApiBody({
    type: EventAttendanceScanDto,
  })
  @ApiCreatedResponse({
    description: 'Checkout realizado com sucesso.',
    type: AttendanceActionResponseDto,
  })
  @ApiConflictResponse({
    description: 'O estudante ainda não fez check-in ou já fez checkout.',
  })
  async checkOut(
    @Param('eventId', ParseIntPipe) eventId: number,
    @Body() dto: EventAttendanceScanDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.eventsService.checkOut(user.id, eventId, dto);
  }
}
