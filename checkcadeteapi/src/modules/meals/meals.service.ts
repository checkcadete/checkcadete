import {
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';

import { CreateMealDto } from './dto/create-meal.dto';
import { UpdateMealDto } from './dto/update-meal.dto';
import { MealQueryDto } from './dto/meal-query.dto';
import { MealsMapper } from './meals.mapper';
import { MealNotificationsService } from './meal-notifications.service';

@Injectable()
export class MealsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly storage: StorageService,
        private readonly mapper: MealsMapper,
        private readonly mealNotifications: MealNotificationsService,
    ) { }

    async create(
        dto: CreateMealDto,
        image?: Express.Multer.File,
    ) {
        let imageKey: string | undefined;

        if (image) {
            imageKey = await this.uploadImage(
                image,
                dto.cursusId
            );
        }

        const meal = await this.prisma.meal.create({
            data: {
                name: dto.name,
                type: dto.type,
                quantity: dto.quantity,
                cursusId: dto.cursusId,
                imageKey,
            },
        });

        if (!meal) {
            if (imageKey) {
                await this.storage.delete(
                    imageKey,
                );
            }
            throw new NotFoundException(
                'Erro ao criar refeição.',
            );
        }

        this.mealNotifications.mealCreated(meal);

        return await this.mapper.toResponse(meal);
    }

    async findAll(query: MealQueryDto) {
        const {
            page = 1,
            perPage = 20,
            cursusId,
            type,
        } = query;

        const where = {
            ...(cursusId !== undefined && {
                cursusId,
            }),
            ...(type !== undefined && {
                type,
            }),
        };

        const [meals, total] =
            await Promise.all([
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
            data: await this.mapper.toResponseList(
                meals,
            ),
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

    async findOne(id: string) {
        const meal =
            await this.prisma.meal.findUnique({
                where: { id },
            });

        if (!meal) {
            throw new NotFoundException(
                'Refeição não encontrada.',
            );
        }

        return await this.mapper.toResponse(meal);
    }

    async update(
        id: string,
        dto: UpdateMealDto,
        image?: Express.Multer.File,
    ) {
        const existing =
            await this.prisma.meal.findUnique({
                where: { id },
            });

        if (!existing) {
            throw new NotFoundException(
                'Refeição não encontrada.',
            );
        }

        let imageKey = existing.imageKey;

        if (image) {
            if (existing.imageKey) {
                await this.storage.delete(
                    existing.imageKey,
                );
            }

            imageKey = await this.uploadImage(
                image,
                dto.cursusId ?? existing.cursusId
            );
        }

        const meal =
            await this.prisma.meal.update({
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

        return await this.mapper.toResponse(meal);
    }

    async remove(id: string) {
        const meal =
            await this.prisma.meal.findUnique({
                where: { id },
            });

        if (!meal) {
            throw new NotFoundException(
                'Refeição não encontrada.',
            );
        }

        if (meal.imageKey) {
            await this.storage.delete(
                meal.imageKey,
            );
        }

        await this.prisma.meal.delete({
            where: { id },
        });

        return {
            message: 'Refeição removida com sucesso.',
        };
    }

    private async uploadImage(
        image: Express.Multer.File,
        cursusId: number,
    ): Promise<string> {
        const extension =
            image.originalname
                .split('.')
                .pop()
                ?.toLowerCase() ?? 'jpg';

        const objectKey =
            `meals/${cursusId}/${new Date().getFullYear()}/${new Date().getMonth() + 1
            }/${crypto.randomUUID()}.${extension}`;

        return this.storage.upload(
            objectKey,
            image.buffer,
            image.mimetype,
        );
    }
}