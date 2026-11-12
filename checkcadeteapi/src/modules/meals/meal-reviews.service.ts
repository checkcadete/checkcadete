import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { CreateMealReviewDto } from './dto/create-meal-review.dto';
import { MealReviewQueryDto } from './dto/meal-review-query.dto';
import { MealNotificationsService } from './meal-notifications.service';

@Injectable()
export class MealReviewsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly mealNotifications: MealNotificationsService,
    ) { }

    async create(
        mealId: string,
        userId: string,
        dto: CreateMealReviewDto,
    ) {
        const meal = await this.prisma.meal.findUnique({
            where: {
                id: mealId,
            },
            select: {
                id: true,
            },
        });

        if (!meal) {
            throw new NotFoundException(
                'Refeição não encontrada.',
            );
        }

        try {
            const review = await this.prisma.mealReview.create({
                data: {
                    mealId,
                    userId,
                    rating: dto.rating,
                    comment: dto.comment?.trim() || null,
                    isAnonymous: dto.isAnonymous,
                },
                select: {
                    id: true,
                    rating: true,
                    comment: true,
                    isAnonymous: true,
                    createdAt: true,
                },
            });

            // Não espera pelo Slack
            this.mealNotifications.reviewCreated(review.id);

            return {
                success: true,
                message: 'Avaliação registada com sucesso.',
                data: review,
            };
        } catch (error) {
            if (
                error instanceof Error &&
                'code' in error &&
                error.code === 'P2002'
            ) {
                throw new ConflictException(
                    'Já avaliou esta refeição.',
                );
            }

            throw error;
        }
    }

    async findMyReview(
        mealId: string,
        userId: string,
    ) {
        const review = await this.prisma.mealReview.findUnique({
            where: {
                mealId_userId: {
                    mealId,
                    userId,
                },
            },
            select: {
                id: true,
                rating: true,
                comment: true,
                isAnonymous: true,
                createdAt: true,
            },
        });

        if (!review) {
            return {
                success: true,
                data: null,
            };
        }

        return {
            success: true,
            data: review,
        };
    }

    async findAll(
        mealId: string,
        query: MealReviewQueryDto,
    ) {
        const page = query.page ?? 1;
        const perPage = query.perPage ?? 20;

        const skip = (page - 1) * perPage;

        const [reviews, total, distribution] =
            await this.prisma.$transaction([
                this.prisma.mealReview.findMany({
                    where: {
                        mealId,
                    },
                    skip,
                    take: perPage,
                    orderBy: {
                        createdAt: 'desc',
                    },
                    select: {
                        id: true,
                        rating: true,
                        comment: true,
                        isAnonymous: true,
                        createdAt: true,

                        user: {
                            select: {
                                id: true,
                                login: true,
                                displayName: true,
                                imageUrl: true,
                            },
                        },
                    },
                }),

                this.prisma.mealReview.count({
                    where: {
                        mealId,
                    },
                }),

                this.prisma.mealReview.groupBy({
                    by: ['rating'],
                    where: {
                        mealId,
                    },
                    _count: {
                        rating: true,
                    },
                    orderBy: {
                        rating: 'asc',
                    }
                }),
            ]);

        const totalPages = Math.ceil(total / perPage);

        const distributionResult = {
            '5': 0,
            '4': 0,
            '3': 0,
            '2': 0,
            '1': 0,
        };

        // Validação de segurança para o TypeScript inferir corretamente as propriedades
        for (const item of distribution) {
            const count = item._count && typeof item._count === 'object' ? item._count.rating : 0;
            if (typeof count === 'number') {
                distributionResult[item.rating as unknown as keyof typeof distributionResult] = count;
            }
        }

        // Corrigido: Mesma validação aplicada no reduce
        const ratingSum = distribution.reduce(
            (sum, item) => {
                const count = item._count && typeof item._count === 'object' ? item._count.rating : 0;
                return sum + item.rating * (typeof count === 'number' ? count : 0);
            },
            0,
        );

        const average =
            total > 0
                ? Number((ratingSum / total).toFixed(2))
                : 0;

        return {
            success: true,

            data: reviews.map((review) => ({
                id: review.id,
                rating: review.rating,
                comment: review.comment,
                isAnonymous: review.isAnonymous,
                createdAt: review.createdAt,

                user: review.isAnonymous
                    ? null
                    : review.user,
            })),

            summary: {
                total,
                average,
                distribution: distributionResult,
            },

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
}