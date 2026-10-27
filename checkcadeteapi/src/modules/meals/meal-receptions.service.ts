import {
    ConflictException,
    Injectable,
    NotFoundException,
    ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';

import { MealReceptionQrDto } from './dto/meal-reception-qr.dto';
import { MealReceptionQueryDto } from './dto/meal-reception-query.dto';

import { Prisma } from '../../../generated/prisma/client';

import { isManualBlockActive } from '../users/utils/block.util';
import { PaceEnforcementService } from '../pace-compliance/pace-enforcement.service';

@Injectable()
export class MealReceptionsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly paceEnforcement: PaceEnforcementService,
    ) { }

    async register(
        mealId: string,
        qrData: MealReceptionQrDto,
    ) {



        // 1. Verificar se a refeição existe
        // const meal =
        //     await this.prisma.meal.findUnique({
        //         where: {
        //             id: mealId,
        //         },
        //     });

        // if (!meal) {
        //     throw new NotFoundException(
        //         'Refeição não encontrada.',
        //     );
        // }

        // 2. Verificar se o estudante já existe no nosso sistema
        const user =
            await this.prisma.user.findUnique({
                where: {
                    intraId: qrData.intraId,
                },
                select: {
                    id: true,
                    intraId: true,
                    login: true,
                    displayName: true,
                    imageUrl: true,

                    isBlocked: true,
                    blockedUntil: true,
                    blockedReason: true,
                },
            });

        if (!user) {
            throw new NotFoundException(
                'Estudante não encontrado no sistema.',
            );
        }

        if (isManualBlockActive(user)) {
            throw new ForbiddenException({
                message: 'Estudante bloqueado.',
                reason: user.blockedReason,
                blockedUntil: user.blockedUntil,
            });
        }

        // Restrições automáticas independentes do bloqueio manual: suspensão por pace ou freeze.
        const benefitRestriction =
            await this.paceEnforcement.getBenefitRestriction(user.intraId, user.login);

        if (benefitRestriction.restricted) {
            throw new ForbiddenException({
                message: benefitRestriction.message,
                reason: benefitRestriction.reason,
                blockedUntil: benefitRestriction.blockedUntil,
                paceSuspended: benefitRestriction.paceSuspended,
                frozen: benefitRestriction.frozen,
            });
        }

        // 3. Validar campus
        // if (
        //     user.campusId !== null &&
        //     user.campusId !== qrData.campusId
        // ) {
        //     throw new ConflictException(
        //         'O campus do QR Code não corresponde ao estudante.',
        //     );
        // }

        // 4. Validar curso
        // if (
        //     user.cursusId !== null &&
        //     user.cursusId !== qrData.cursusId
        // ) {
        //     throw new ConflictException(
        //         'O curso do QR Code não corresponde ao estudante.',
        //     );
        // }

        // 5. Verificar se já recebeu esta refeição
        // const existing =
        //     await this.prisma.mealReception.findUnique({
        //         where: {
        //             mealId_userId: {
        //                 mealId,
        //                 userId: user.id,
        //             },
        //         },
        //     });

        // if (existing) {
        //     throw new ConflictException(
        //         'Este estudante já recebeu esta refeição.',
        //     );
        // }

        // 6. Registar a recepção
        // const reception =
        //     await this.prisma.mealReception.create({
        //         data: {
        //             mealId,
        //             userId: user.id,
        //         },
        //         include: {
        //             user: true,
        //             meal: true,
        //         },
        //     });

        // return {
        //     message:
        //         'Estudante registado para a refeição com sucesso.',
        //     data: {
        //         id: reception.id,
        //         mealId: reception.mealId,
        //         receivedAt: reception.receivedAt,
        //         student: {
        //             id: reception.user.id,
        //             intraId: reception.user.intraId,
        //             login: reception.user.login,
        //             displayName:
        //                 reception.user.displayName,
        //             imageUrl:
        //                 reception.user.imageUrl,
        //         },
        //         meal: {
        //             id: reception.meal.id,
        //             name: reception.meal.name,
        //             type: reception.meal.type,
        //         },
        //     },
        // };

        try {
            const reception =
                await this.prisma.mealReception.create({
                    data: {
                        mealId,
                        userId: user.id,
                    },
                });

            return {
                success: true,
                message: 'Estudante registado para a refeição com sucesso.',
                alreadyReceived: false,
                data: {
                    id: reception.id,
                    mealId: reception.mealId,
                    receivedAt: reception.receivedAt,

                    student: {
                        id: user.id,
                        intraId: user.intraId,
                        login: user.login,
                        displayName: user.displayName,
                        imageUrl: user.imageUrl,
                    },
                },
            };
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError && // P2002 é o código de erro para violação de chave única no Prisma
                error.code === 'P2002'
            ) {
                throw new ConflictException(
                    {
                        message: "Este estudante já recebeu esta refeição.",
                        error: "Conflict",
                        statusCode: 409,
                        alreadyReceived: true,
                    }
                );
            }

            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2003'
            ) {
                throw new NotFoundException(
                    {
                        message: "Refeição não encontrada.",
                        error: "Not Found",
                        statusCode: 404,
                    }
                );
            }

            throw error;
        }
    }

    async findAllByMeal(
        mealId: string,
        query: MealReceptionQueryDto,
    ) {
        const page = query.page ?? 1;
        const perPage = query.perPage ?? 20;

        const skip = (page - 1) * perPage;

        const [receptions, total] = await this.prisma.$transaction([
            this.prisma.mealReception.findMany({
                where: {
                    mealId,
                },
                skip,
                take: perPage,
                orderBy: {
                    receivedAt: 'desc',
                },
                select: {
                    id: true,
                    receivedAt: true,
                    user: {
                        select: {
                            id: true,
                            intraId: true,
                            login: true,
                            displayName: true,
                            imageUrl: true,
                        },
                    },
                },
            }),

            this.prisma.mealReception.count({
                where: {
                    mealId,
                },
            }),
        ]);

        const totalPages = Math.ceil(total / perPage);

        return {
            success: true,
            data: receptions.map((reception) => ({
                id: reception.id,
                receivedAt: reception.receivedAt,
                student: reception.user,
            })),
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
