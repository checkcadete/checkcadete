import {
    Controller,
    Get,
    Param,
    Post,
    Query,
    Body,
    UseGuards,
} from '@nestjs/common';

import {
    ApiCookieAuth,
    ApiOperation,
    ApiParam,
    ApiQuery,
    ApiResponse,
    ApiTags,
    ApiBody,
    ApiOkResponse,
    ApiCreatedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';

import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';

import { MealReceptionsService } from './meal-receptions.service';

import { MealReceptionQrDto } from './dto/meal-reception-qr.dto';
import { MealReceptionQueryDto } from './dto/meal-reception-query.dto';
import {
    MealReceptionResponseDto,
    MealReceptionListResponseDto,
} from './dto/meal-reception-responses.dto.ts';

@ApiTags('Refeições - Recepção')
@ApiCookieAuth('accessTokenCookie')
@Controller('meals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MealReceptionsController {
    constructor(
        private readonly receptionsService: MealReceptionsService,
    ) { }

    @Post(':mealId/receptions')
    @RequirePermission(StaffArea.MEALS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'registerMealReception',
        summary:
            'Registar estudante como tendo recebido uma refeição',
        description:
            'Regista a recepção da refeição através dos dados lidos no QR Code do estudante.',
    })
    @ApiParam({
        name: 'mealId',
        description: 'ID da refeição.',
        type: String,
        example: 'cm123abc',
    })
    @ApiBody({
        type: MealReceptionQrDto,
    })
    @ApiCreatedResponse({
        description:
            'Refeição registada com sucesso.',
        type: MealReceptionResponseDto,
    })
    @ApiResponse({
        status: 404,
        description:
            'Refeição ou estudante não encontrado.',
    })
    @ApiResponse({
        status: 409,
        description:
            'Estudante já recebeu a refeição ou os dados do QR são incompatíveis.',
    })
    async register(
        @Param('mealId') mealId: string,
        @Body() qrData: MealReceptionQrDto,
    ) {
        return this.receptionsService.register(
            mealId,
            qrData,
        );
    }

    @Get(':mealId/receptions')
    @ApiOperation({
        operationId: 'listMealReceptions',
        summary: 'Listar estudantes que receberam uma refeição',
        description:
            'Retorna os estudantes que receberam a refeição, com paginação.',
    })
    @ApiParam({
        name: 'mealId',
        description: 'ID da refeição.',
        example: 'cm123abc',
        required: true,
        type: String,
    })
    @ApiQuery({
        name: 'page',
        required: false,
        type: Number,
        example: 1,
        description: 'Número da página.',
    })
    @ApiQuery({
        name: 'perPage',
        required: false,
        type: Number,
        example: 20,
        description: 'Quantidade de registos por página. Máximo: 100.',
    })
    @ApiOkResponse({
        description: 'Lista paginada dos estudantes que receberam a refeição.',
        type: MealReceptionListResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Refeição não encontrada.',
    })
    async findAll(
        @Param('mealId') mealId: string,
        @Query() query: MealReceptionQueryDto,
    ) {
        return this.receptionsService.findAllByMeal(mealId, query);
    }
}