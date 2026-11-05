import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import type { Meal } from '../../../generated/prisma/client';
import { StorageService } from '../storage/storage.service';

import { CreateMealDto } from './dto/create-meal.dto';
import { UpdateMealDto } from './dto/update-meal.dto';
import { MealQueryDto } from './dto/meal-query.dto';
import { MealsMapper } from './meals.mapper';
import { MealNotificationsService } from './meal-notifications.service';
import { canViewAllMeals, MealViewer } from './meal-viewer';

@Injectable()
export class MealsService {
  private readonly logger = new Logger(MealsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly mapper: MealsMapper,
    private readonly mealNotifications: MealNotificationsService,
  ) {}

  async create(dto: CreateMealDto, image?: Express.Multer.File) {
    let imageKey: string | undefined;

    if (image) {
      imageKey = await this.uploadImage(image, dto.cursusId);
    }

    let meal: Meal;

    try {
      meal = await this.prisma.meal.create({
        data: {
          name: dto.name,
          type: dto.type,
          quantity: dto.quantity,
          cursusId: dto.cursusId,
          imageKey,
        },
      });
    } catch (error) {
      // A foto já carregada ficaria órfã.
      if (imageKey) {
        await this.deleteImageQuietly(imageKey);
      }

      throw error;
    }

    this.mealNotifications.mealCreated(meal);

    return await this.mapper.toResponse(meal);
  }

  // Staff com MEALS/VIEW vê todas as refeições. Os restantes (estudantes na app)
  // só vêem as do seu cursus, seja qual for o cursusId pedido.
  async findAll(query: MealQueryDto, viewer: MealViewer) {
    const { page = 1, perPage = 20, type } = query;

    let cursusId = query.cursusId;

    if (!canViewAllMeals(viewer)) {
      if (
        !viewer.cursusId ||
        (cursusId !== undefined && cursusId !== viewer.cursusId)
      ) {
        return {
          data: [],
          pagination: {
            page,
            perPage,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: page > 1,
          },
        };
      }

      cursusId = viewer.cursusId;
    }

    const where = {
      ...(cursusId !== undefined && {
        cursusId,
      }),
      ...(type !== undefined && {
        type,
      }),
    };

    const [meals, total] = await Promise.all([
      this.prisma.meal.findMany({
        where,
        skip: (page - 1) * perPage,
        take: perPage,
        orderBy: {
          createdAt: 'desc',
        },
      }),

      this.prisma.meal.count({
        where,
      }),
    ]);

    const totalPages = Math.ceil(total / perPage);

    return {
      data: await this.mapper.toResponseList(meals),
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

  async findOne(id: string, viewer: MealViewer) {
    const meal = await this.prisma.meal.findUnique({
      where: { id },
    });

    // Uma refeição de outro cursus é "não encontrada" para quem não é staff de refeições.
    if (
      !meal ||
      (!canViewAllMeals(viewer) && meal.cursusId !== viewer.cursusId)
    ) {
      throw new NotFoundException('Refeição não encontrada.');
    }

    return await this.mapper.toResponse(meal);
  }

  async update(id: string, dto: UpdateMealDto, image?: Express.Multer.File) {
    const existing = await this.prisma.meal.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Refeição não encontrada.');
    }

    // Ordem segura: carrega a nova foto, grava na base de dados e só depois
    // apaga a antiga. Se algo falhar a meio, a refeição nunca fica a apontar
    // para uma imagem que já não existe.
    let imageKey = existing.imageKey;
    let uploadedKey: string | null = null;

    if (image) {
      uploadedKey = await this.uploadImage(
        image,
        dto.cursusId ?? existing.cursusId,
      );
      imageKey = uploadedKey;
    }

    let meal: Meal;

    try {
      meal = await this.prisma.meal.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && {
            name: dto.name,
          }),

          ...(dto.type !== undefined && {
            type: dto.type,
          }),

          ...(dto.quantity !== undefined && {
            quantity: dto.quantity,
          }),

          ...(dto.cursusId !== undefined && {
            cursusId: dto.cursusId,
          }),

          imageKey,
        },
      });
    } catch (error) {
      // A nova foto ficou órfã: remove-a (best-effort) e propaga o erro original.
      if (uploadedKey) {
        await this.deleteImageQuietly(uploadedKey);
      }

      throw error;
    }

    if (uploadedKey && existing.imageKey && existing.imageKey !== uploadedKey) {
      await this.deleteImageQuietly(existing.imageKey);
    }

    return await this.mapper.toResponse(meal);
  }

  async remove(id: string) {
    const meal = await this.prisma.meal.findUnique({
      where: { id },
    });

    if (!meal) {
      throw new NotFoundException('Refeição não encontrada.');
    }

    // Primeiro a base de dados: se a remoção falhar, a refeição continua com a foto.
    await this.prisma.meal.delete({
      where: { id },
    });

    if (meal.imageKey) {
      await this.deleteImageQuietly(meal.imageKey);
    }

    return {
      message: 'Refeição removida com sucesso.',
    };
  }

  // Apagar a foto é limpeza: uma falha do armazenamento não pode desfazer nem
  // falhar uma operação já gravada na base de dados (fica só um objecto órfão).
  private async deleteImageQuietly(objectKey: string): Promise<void> {
    try {
      await this.storage.delete(objectKey);
    } catch (error) {
      this.logger.warn(
        `Não foi possível remover a imagem ${objectKey}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async uploadImage(
    image: Express.Multer.File,
    cursusId: number,
  ): Promise<string> {
    const extension =
      image.originalname.split('.').pop()?.toLowerCase() ?? 'jpg';

    const objectKey = `meals/${cursusId}/${new Date().getFullYear()}/${
      new Date().getMonth() + 1
    }/${crypto.randomUUID()}.${extension}`;

    return this.storage.upload(objectKey, image.buffer, image.mimetype);
  }
}
