import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../../../generated/prisma/client';

import { nullableText } from '../playstation.utils';
import { PsAuditService } from './ps-audit.service';
import { PsReservationsService } from './ps-reservations.service';
import { PsNotificationsService } from './ps-notifications.service';

import {
  CreateBlackoutDto,
  CreateConsoleDto,
  CreateGameDto,
  UpdateConsoleDto,
  UpdateGameDto,
} from '../dto/catalog.dto';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

@Injectable()
export class PsCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PsAuditService,
    private readonly reservations: PsReservationsService,
    private readonly notifier: PsNotificationsService,
  ) {}

  /*
   * ============================================================
   * CONSOLAS
   * ============================================================
   */

  listConsoles() {
    return this.prisma.psConsole.findMany({
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
  }

  async createConsole(dto: CreateConsoleDto, actorId: string) {
    try {
      const console = await this.prisma.psConsole.create({
        data: { name: dto.name.trim(), notes: dto.notes },
      });
      await this.audit.log(
        actorId,
        'CONSOLE_CREATED',
        'PsConsole',
        console.id,
        { name: console.name },
      );
      return console;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Já existe uma consola com esse nome.');
      }

      throw error;
    }
  }

  async updateConsole(
    consoleId: string,
    dto: UpdateConsoleDto,
    actorId: string,
  ) {
    const existing = await this.prisma.psConsole.findUnique({
      where: { id: consoleId },
    });

    if (!existing) {
      throw new NotFoundException('Consola não encontrada.');
    }

    try {
      const { cancelledIds, ...result } = await this.prisma.$transaction(
        async (tx) => {
          const console = await tx.psConsole.update({
            where: { id: consoleId },
            data: {
              name: dto.name?.trim(),
              notes: nullableText(dto.notes),
              active: dto.active,
            },
          });

          // Uma consola desactivada (avaria, reparação) deixa de ter reservas futuras
          const cancelledIds =
            existing.active && dto.active === false
              ? await this.reservations.cancelMany(
                  { consoleId, startsAt: { gt: new Date() } },
                  `A consola ${console.name} ficou indisponível.`,
                  actorId,
                  tx,
                )
              : [];

          await this.audit.log(
            actorId,
            'CONSOLE_UPDATED',
            'PsConsole',
            consoleId,
            {
              changes: dto,
              cancelled: cancelledIds.length,
            },
            tx,
          );

          return {
            ...console,
            cancelledReservations: cancelledIds.length,
            cancelledIds,
          };
        },
      );

      this.notifier.reservationsCancelled(cancelledIds, actorId);

      return result;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Já existe uma consola com esse nome.');
      }

      throw error;
    }
  }

  /*
   * ============================================================
   * JOGOS (Art. 6.º)
   * ============================================================
   */

  listGames(includeInactive: boolean) {
    return this.prisma.psGame.findMany({
      where: includeInactive ? {} : { active: true },
      orderBy: { title: 'asc' },
    });
  }

  async createGame(dto: CreateGameDto, actorId: string) {
    try {
      const game = await this.prisma.psGame.create({
        data: { ...dto, title: dto.title.trim(), createdById: actorId },
      });
      await this.audit.log(actorId, 'GAME_CREATED', 'PsGame', game.id, {
        title: game.title,
      });
      return game;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Esse jogo já existe no catálogo.');
      }

      throw error;
    }
  }

  async updateGame(gameId: string, dto: UpdateGameDto, actorId: string) {
    try {
      const game = await this.prisma.psGame.update({
        where: { id: gameId },
        data: {
          title: dto.title?.trim(),
          category: nullableText(dto.category),
          pegiRating: dto.pegiRating,
          maxPlayers: dto.maxPlayers,
          description: nullableText(dto.description),
          active: dto.active,
        },
      });
      await this.audit.log(actorId, 'GAME_UPDATED', 'PsGame', gameId, {
        changes: dto,
      });
      return game;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Esse jogo já existe no catálogo.');
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Jogo não encontrado.');
      }

      throw error;
    }
  }

  /*
   * ============================================================
   * PERÍODOS BLOQUEADOS (exames, avaliações, eventos obrigatórios — Art. 4.º-e)
   * ============================================================
   */

  listBlackouts(from?: Date) {
    return this.prisma.psBlackout.findMany({
      where: from ? { endsAt: { gt: from } } : {},
      orderBy: { startsAt: 'asc' },
    });
  }

  async createBlackout(dto: CreateBlackoutDto, actorId: string) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    if (
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime()) ||
      startsAt >= endsAt
    ) {
      throw new BadRequestException('O início tem de ser anterior ao fim.');
    }

    const { cancelledIds, ...result } = await this.prisma.$transaction(
      async (tx) => {
        const blackout = await tx.psBlackout.create({
          data: {
            startsAt,
            endsAt,
            reason: dto.reason.trim(),
            createdById: actorId,
          },
        });

        // As reservas que coincidem com o período são canceladas, com o motivo
        const cancelledIds = await this.reservations.cancelMany(
          { startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
          `Período indisponível: ${blackout.reason}.`,
          actorId,
          tx,
        );

        await this.audit.log(
          actorId,
          'BLACKOUT_CREATED',
          'PsBlackout',
          blackout.id,
          {
            startsAt,
            endsAt,
            reason: blackout.reason,
            cancelled: cancelledIds.length,
          },
          tx,
        );

        return {
          ...blackout,
          cancelledReservations: cancelledIds.length,
          cancelledIds,
        };
      },
    );

    this.notifier.reservationsCancelled(cancelledIds, actorId);

    return result;
  }

  async deleteBlackout(blackoutId: string, actorId: string) {
    const blackout = await this.prisma.psBlackout.findUnique({
      where: { id: blackoutId },
    });

    if (!blackout) {
      throw new NotFoundException('Período não encontrado.');
    }

    await this.prisma.psBlackout.delete({ where: { id: blackoutId } });
    await this.audit.log(
      actorId,
      'BLACKOUT_DELETED',
      'PsBlackout',
      blackoutId,
      {
        startsAt: blackout.startsAt,
        endsAt: blackout.endsAt,
        reason: blackout.reason,
      },
    );
  }
}
