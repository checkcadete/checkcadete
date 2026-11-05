import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { decodeStudentQr } from '../users/utils/student-qr.codec';

import { IntraService } from '../integrations/intra/intra.service';

import { EventQueryDto } from './dto/event-query.dto';
import { EventMapper } from './events.mapper';
import {
  PaginatedResponse,
  PaginationMeta,
} from '../../common/pagination/paginated-response';
import { EventResponseDto } from './dto/event-response.dto';
import { PrismaService } from '../database/prisma.service';
import { CreateEventRatingDto } from './dto/create-event-rating.dto';
import { CreateEventCommentDto } from './dto/create-event-comment.dto';
import { IntraEvent } from '../integrations/intra/intra.types';
import { EventCommentQueryDto } from './dto/event-comment-query.dto';
import { EventCommentResponseDto } from './dto/event-comment-response.dto';
import { EventRatingResponseDto } from './dto/event-rating-response.dto';
import { EventRatingTotalResponseDto } from './dto/event-rating-total-response.dto';
import { EventUsersQueryDto } from './dto/event-users-query.dto';
import { EventUserPresenceResponseDto } from './dto/event-user-presence-response.dto';
import { EventAttendanceScanDto } from './dto/event-attendance-scan.dto';

/** Campos do `request.user` (JwtStrategy) usados para delimitar os eventos visíveis. */
export interface EventViewer {
  id: string;
  campusId: number | null;
  cursusId: number | null;
  role: string;
}

@Injectable()
export class EventsService {
  constructor(
    private readonly intraService: IntraService,
    private readonly mapper: EventMapper,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Identifica o estudante do check-in/checkout: pelo QR Code (decifrado aqui, a chave
   * só existe no servidor) ou pelo intraId do registo manual.
   */
  private resolveScanIntraId(dto: EventAttendanceScanDto): number {
    if (dto.qrCode !== undefined) {
      return decodeStudentQr(dto.qrCode, this.config).intraId;
    }
    return dto.intraId as number; // garantido pelo DTO quando não há qrCode
  }

  async findAll(
    user: EventViewer,
    query: EventQueryDto,
  ): Promise<PaginatedResponse<EventResponseDto>> {
    const response = await this.intraService.getEvents(
      user,
      query.rangeBegin,
      query.page,
      query.perPage,
    );

    return {
      data: this.mapper.toResponseList(response.data), // Converte a lista de eventos retornada pela API do Intra para o formato de resposta esperado pelo cliente, utilizando o EventMapper.
      pagination: this.toPagination(response.headers, query), // Constrói os metadados de paginação com base nos cabeçalhos da resposta HTTP e nos parâmetros de consulta fornecidos pelo cliente, garantindo que a resposta contenha informações sobre a página actual, o número de itens por página, o total de itens e o total de páginas disponíveis.
    };
  }

  /**
   * Detalhe de um evento da Intra. Aplica o mesmo âmbito da listagem: um
   * evento de outro campus (ou, para estudantes, de outro cursus) não aparece
   * em GET /events e por isso também não é devolvido aqui.
   */
  async findOne(user: EventViewer, eventId: number): Promise<EventResponseDto> {
    const event = await this.intraService.getEventById(user.id, eventId);

    if (!this.isVisibleTo(event, user)) {
      throw new NotFoundException('Evento não encontrado.');
    }

    return this.mapper.toResponse(event);
  }

  private isVisibleTo(event: IntraEvent, user: EventViewer): boolean {
    const campusIds = event.campus_ids ?? [];
    if (
      user.campusId &&
      campusIds.length > 0 &&
      !campusIds.includes(user.campusId)
    ) {
      return false;
    }

    // O staff vê os eventos do campus inteiro (ver IntraService.getEvents).
    if (user.role !== 'STUDENT') {
      return true;
    }

    const cursusIds = event.cursus_ids ?? [];
    return (
      !user.cursusId ||
      cursusIds.length === 0 ||
      cursusIds.includes(user.cursusId)
    );
  }

  private toPagination(
    headers: Record<string, unknown>,
    query: EventQueryDto,
  ): PaginationMeta {
    const page = this.headerNumber(headers, 'x-page', query.page);
    const perPage = this.headerNumber(headers, 'x-per-page', query.perPage);
    const total = this.headerNumber(headers, 'x-total', 0);

    // Tenta obter do cabeçalho; se não existir ou for 0, calcula com base no total e perPage
    const headerTotalPages = this.headerNumber(headers, 'x-total-pages', 0);
    const calculatedTotalPages = perPage > 0 ? Math.ceil(total / perPage) : 0;

    const totalPages =
      headerTotalPages > 0 ? headerTotalPages : calculatedTotalPages;

    return {
      page,
      perPage,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  private headerNumber(
    headers: Record<string, unknown>,
    name: string,
    fallback: number,
  ): number {
    const value = headers[name] ?? headers[name.toLowerCase()];
    const number = Number(value);

    return Number.isFinite(number) ? number : fallback;
  }

  async rateEvent(
    userId: string,
    eventId: number,
    dto: CreateEventRatingDto,
  ): Promise<EventRatingResponseDto> {
    await this.ensureEventExists(userId, eventId);
    const existingRating = await this.prisma.eventRating.findUnique({
      where: {
        eventId_userId: {
          eventId,
          userId,
        },
      },
    });

    if (existingRating) {
      throw new ConflictException('Já avaliou este evento.');
    }

    return this.prisma.eventRating.create({
      data: {
        eventId,
        userId,
        rating: dto.rating,
      },
      select: {
        id: true,
        rating: true,
        createdAt: true,
      },
    });
  }

  async commentEvent(
    userId: string,
    eventId: number,
    dto: CreateEventCommentDto,
  ): Promise<EventCommentResponseDto> {
    await this.ensureEventExists(userId, eventId);
    const existingComment = await this.prisma.eventComment.findUnique({
      where: {
        eventId_userId: {
          eventId,
          userId,
        },
      },
    });

    if (existingComment) {
      throw new ConflictException('Já comentou este evento.');
    }

    return this.prisma.eventComment.create({
      data: {
        eventId,
        userId,
        content: dto.content.trim(),
        isAnonymous: dto.isAnonymous ?? false,
      },
      select: {
        id: true,
        content: true,
        isAnonymous: true,
        createdAt: true,
      },
    });
  }

  async getEventRating(eventId: number): Promise<EventRatingTotalResponseDto> {
    const [averageResult, distributionResult] = await Promise.all([
      this.prisma.eventRating.aggregate({
        // aggregate é um método do Prisma que permite realizar operações de agregação em um conjunto de registros, como calcular a média, soma, contagem, etc. Neste caso, ele está sendo usado para calcular a média e a contagem das avaliações (ratings) de um evento específico.
        where: {
          eventId,
        },
        _avg: {
          rating: true,
        },
        _count: {
          rating: true,
        },
      }),

      this.prisma.eventRating.groupBy({
        by: ['rating'],
        where: {
          eventId,
        },
        _count: {
          rating: true,
        },
        orderBy: {
          rating: 'desc',
        },
      }),
    ]);

    const distribution = {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0,
    };

    for (const item of distributionResult) {
      distribution[item.rating] = item._count.rating;
    }

    return {
      average: averageResult._avg.rating ?? 0,
      total: averageResult._count.rating,
      distribution,
    };
  }

  async getEventComments(eventId: number): Promise<EventCommentResponseDto[]> {
    const comments = await this.prisma.eventComment.findMany({
      where: {
        eventId,
      },

      orderBy: {
        createdAt: 'desc',
      },

      select: {
        id: true,
        content: true,
        isAnonymous: true,
        createdAt: true,

        user: {
          select: {
            id: true,
            login: true,
            displayName: true,
          },
        },
      },
    });

    return comments.map((comment) => ({
      id: comment.id,
      content: comment.content,
      isAnonymous: comment.isAnonymous,
      author: comment.isAnonymous ? null : comment.user,
      createdAt: comment.createdAt,
    }));
  }

  // O IntraClient já traduz o 404 da Intra para NotFoundException ("Evento não
  // encontrado.") e devolve 401/502 nos restantes casos — antes, qualquer
  // falha (sessão expirada, Intra em baixo) passava por "evento inexistente".
  private async ensureEventExists(userId: string, eventId: number) {
    return this.intraService.getEventById(userId, eventId);
  }

  async getEventCommentsPaginated(
    eventId: number,
    query: EventCommentQueryDto,
  ): Promise<PaginatedResponse<EventCommentResponseDto>> {
    const { page, perPage } = query;

    const skip = (page - 1) * perPage; // Calcula o número de comentários a serem ignorados com base na página actual e no número de comentários por página. Isso é usado para implementar a paginação, garantindo que apenas os comentários relevantes para a página solicitada sejam retornados.

    const [comments, total] = await Promise.all([
      this.prisma.eventComment.findMany({
        where: {
          eventId,
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: perPage, // Define o número máximo de comentários a serem retornados na consulta, com base no parâmetro perPage fornecido pelo cliente. Isso limita a quantidade de dados retornados e permite que a resposta seja paginada de forma eficiente.
        select: {
          id: true,
          content: true,
          isAnonymous: true,
          createdAt: true,

          user: {
            // Seleciona os campos do usuário associado ao comentário, caso o comentário não seja anônimo. Isso permite que as informações do autor sejam incluídas na resposta, a menos que o comentário tenha sido feito anonimamente.
            select: {
              id: true,
              login: true,
              displayName: true,
            },
          },
        },
      }),

      this.prisma.eventComment.count({
        where: {
          eventId,
        },
      }),
    ]);

    const totalPages = Math.ceil(total / perPage);

    const data = comments.map((comment) => ({
      id: comment.id,
      content: comment.content,
      isAnonymous: comment.isAnonymous,
      author: comment.isAnonymous ? null : comment.user,
      createdAt: comment.createdAt,
    }));

    return {
      data,
      pagination: {
        page,
        perPage,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async getMyEventRating(userId: string, eventId: number) {
    return this.prisma.eventRating.findUnique({
      where: {
        eventId_userId: {
          eventId,
          userId,
        },
      },
      select: {
        id: true,
        rating: true,
        createdAt: true,
      },
    });
  }

  async getMyEventComment(userId: string, eventId: number) {
    return this.prisma.eventComment.findUnique({
      where: {
        eventId_userId: {
          eventId,
          userId,
        },
      },
      select: {
        id: true,
        content: true,
        isAnonymous: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async getEventUsers(
    userId: string,
    eventId: number,
    query: EventUsersQueryDto,
  ): Promise<PaginatedResponse<EventUserPresenceResponseDto>> {
    const response = await this.intraService.getEventUsers(
      userId,
      eventId,
      query.page,
      query.perPage,
    );

    const intraUsers = response.data;

    // Obter os IDs dos usuários do Intra
    const intraIds = intraUsers.map((user) => user.id);

    // Obter os usuários locais correspondentes aos IDs do Intra
    const localUsers = await this.prisma.user.findMany({
      where: {
        intraId: {
          in: intraIds,
        },
      },
      select: {
        id: true,
        intraId: true,
      },
    });

    const localUserMap = new Map(
      localUsers.map((user) => [user.intraId, user.id]),
    );

    const localUserIds = localUsers.map((user) => user.id);

    const attendances = await this.prisma.eventAttendance.findMany({
      where: {
        eventId,
        userId: {
          in: localUserIds,
        },
      },
      select: {
        userId: true,
        checkedInAt: true,
        checkedOutAt: true,
      },
    });

    const attendanceMap = new Map(
      attendances.map((attendance) => [attendance.userId, attendance]),
    );

    const data = intraUsers.map((user) => {
      const localUserId = localUserMap.get(user.id);

      const attendance = localUserId
        ? attendanceMap.get(localUserId)
        : undefined;

      return {
        intraId: user.id,
        login: user.login,
        displayName:
          user.displayname ??
          `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim(),
        imageUrl: user.image?.link ?? null,

        checkedIn: !!attendance?.checkedInAt,

        checkedOut: !!attendance?.checkedOutAt,

        checkedInAt: attendance?.checkedInAt ?? null,

        checkedOutAt: attendance?.checkedOutAt ?? null,
      };
    });

    return {
      data,

      pagination: this.toPagination(response.headers, query),
    };
  }

  async checkIn(
    adminUserId: string,
    eventId: number,
    dto: EventAttendanceScanDto,
  ) {
    const user = await this.prisma.user.findUnique({
      where: {
        intraId: this.resolveScanIntraId(dto),
      },
      select: {
        id: true,
        intraId: true,
        displayName: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Estudante não encontrado no sistema.');
    }

    const existing = await this.prisma.eventAttendance.findUnique({
      where: {
        eventId_userId: {
          eventId,
          userId: user.id,
        },
      },
    });

    if (existing?.checkedInAt) {
      throw new ConflictException('O estudante já realizou o check-in.');
    }

    const attendance = existing
      ? await this.prisma.eventAttendance.update({
          where: {
            id: existing.id,
          },
          data: {
            checkedInAt: new Date(),
          },
        })
      : await this.prisma.eventAttendance.create({
          data: {
            eventId,
            userId: user.id,
            checkedInAt: new Date(),
          },
        });

    return {
      message: 'Check-in realizado com sucesso.',
      user: {
        intraId: user.intraId,
        displayName: user.displayName,
      },
      attendance: {
        checkedInAt: attendance.checkedInAt,
        checkedOutAt: attendance.checkedOutAt,
      },
    };
  }

  async checkOut(
    adminUserId: string,
    eventId: number,
    dto: EventAttendanceScanDto,
  ) {
    const user = await this.prisma.user.findUnique({
      where: {
        intraId: this.resolveScanIntraId(dto),
      },
      select: {
        id: true,
        intraId: true,
        displayName: true,
      },
    });

    if (!user) {
      throw new NotFoundException('Estudante não encontrado no sistema.');
    }

    const attendance = await this.prisma.eventAttendance.findUnique({
      where: {
        eventId_userId: {
          eventId,
          userId: user.id,
        },
      },
    });

    if (!attendance) {
      throw new ConflictException('O estudante ainda não realizou o check-in.');
    }

    if (!attendance.checkedInAt) {
      throw new ConflictException('O estudante ainda não realizou o check-in.');
    }

    if (attendance.checkedOutAt) {
      throw new ConflictException('O estudante já realizou o checkout.');
    }

    const updated = await this.prisma.eventAttendance.update({
      where: {
        id: attendance.id,
      },
      data: {
        checkedOutAt: new Date(),
      },
    });

    return {
      message: 'Checkout realizado com sucesso.',
      user: {
        intraId: user.intraId,
        displayName: user.displayName,
      },
      attendance: {
        checkedInAt: updated.checkedInAt,
        checkedOutAt: updated.checkedOutAt,
      },
    };
  }
}
