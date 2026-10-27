import {
    Body,
    Controller,
    Param,
    Post,
    Get,
    Req,
    Query,
    UseGuards,
} from '@nestjs/common';

import {
    ApiBody,
    ApiCookieAuth,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiCreatedResponse,
    ApiOkResponse,
    ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';

import { CreateMealReviewDto } from './dto/create-meal-review.dto';
import { MealReviewsService } from './meal-reviews.service';
import { MealReviewQueryDto } from './dto/meal-review-query.dto';
import { MealReviewActionResponseDto, MealReviewListResponseDto, MealReviewResponseDto } from './dto/meal-review-response.dto';

@ApiTags('Refeições - Avaliações')
@ApiCookieAuth('accessTokenCookie')
@Controller('meals')
@UseGuards(JwtAuthGuard)
export class MealReviewsController {
    constructor(
        private readonly mealReviewsService: MealReviewsService,
    ) { }

    @Post(':mealId/reviews')
    @ApiOperation({
        operationId: 'createMealReview',
        summary: 'Avaliar e comentar uma refeição',
        description:
            'Permite ao utilizador avaliar uma refeição uma única vez, com possibilidade de manter a avaliação anónima.',
    })
    @ApiParam({
        name: 'mealId',
        description: 'ID da refeição.',
        example: 'cm123abc',
        type: String,
    })
    @ApiBody({
        type: CreateMealReviewDto,
    })
    @ApiCreatedResponse({
        description: 'Avaliação registada com sucesso.',
        type: MealReviewActionResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Refeição não encontrada.',
    })
    @ApiResponse({
        status: 409,
        description: 'O utilizador já avaliou esta refeição.',
    })
    async create(
        @Param('mealId') mealId: string,
        @Body() dto: CreateMealReviewDto,
        @Req() req: any,
    ) {
        return this.mealReviewsService.create(
            mealId,
            req.user.id,
            dto,
        );
    }

    @Get(':mealId/reviews/me')
    @ApiOperation({
        operationId: 'getMyMealReview',
        summary: 'Consultar a minha avaliação de uma refeição',
        description:
            'Retorna a avaliação e o comentário feitos pelo utilizador autenticado para uma determinada refeição.',
    })
    @ApiParam({
        name: 'mealId',
        description: 'ID da refeição.',
        example: 'cm123abc',
        type: String,
    })
    @ApiOkResponse({
        description: 'Avaliação do utilizador retornada com sucesso.',
        type: MealReviewResponseDto,
    })
    async findMyReview(
        @Param('mealId') mealId: string,
        @Req() req: any,
    ) {
        return this.mealReviewsService.findMyReview(
            mealId,
            req.user.id,
        );
    }

    @Get(':mealId/reviews')
    @ApiOperation({
        operationId: 'listMealReviews',
        summary: 'Consultar avaliações e comentários de uma refeição',
        description:
            'Retorna as avaliações e comentários da refeição com paginação, média e distribuição das estrelas.',
    })
    @ApiParam({
        name: 'mealId',
        description: 'ID da refeição.',
        example: 'cm123abc',
    })
    @ApiOkResponse({
        description:
            'Avaliações e comentários retornados com sucesso.',
        type: MealReviewListResponseDto,
    })
    async findAll(
        @Param('mealId') mealId: string,
        @Query() query: MealReviewQueryDto,
    ) {
        return this.mealReviewsService.findAll(
            mealId,
            query,
        );
    }
}