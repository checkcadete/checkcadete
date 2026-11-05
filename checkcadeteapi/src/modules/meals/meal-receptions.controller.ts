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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { MealViewer } from './meal-viewer';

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
  constructor(private readonly receptionsService: MealReceptionsService) {}

  @Post(':mealId/receptions')
  @RequirePermission(StaffArea.MEALS, AccessLevel.MANAGE)
  @ApiOperation({
    operationId: 'registerMealReception',
    summary: 'Registar estudante como tendo recebido uma refeição',
    description:
      'Regista a recepção da refeição a partir do QR Code do estudante. Enviar `qrCode` com o texto lido, sem alterações: o backend decifra-o (a chave só existe no servidor). O corpo antigo `{ intraId, campusId, cursusId }` continua aceite por compatibilidade. Valida o campus (42 Luanda) e o curso (o da refeição tem de ser o gravado no QR Code ou o curso actual do estudante). Todas as recusas trazem `code` (INVALID_QR, MEAL_NOT_FOUND, STUDENT_NOT_FOUND, CAMPUS_MISMATCH, CURSUS_MISMATCH, BLOCKED, BENEFIT_RESTRICTED, ALREADY_RECEIVED) e, quando o estudante foi identificado, `student`.',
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
    description: 'Refeição registada com sucesso.',
    type: MealReceptionResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'QR Code inválido (code INVALID_QR) ou corpo inválido.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Estudante bloqueado (code BLOCKED, com reason/blockedUntil) ou suspenso por pace/freeze (code BENEFIT_RESTRICTED, com paceSuspended/frozen). Também sem a permissão MEALS/MANAGE (sem code).',
  })
  @ApiResponse({
    status: 404,
    description:
      'Refeição (MEAL_NOT_FOUND) ou estudante (STUDENT_NOT_FOUND) não encontrado.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Já recebeu a refeição (ALREADY_RECEIVED, alreadyReceived=true, receivedAt) ou o QR é de outro campus/curso (CAMPUS_MISMATCH / CURSUS_MISMATCH, alreadyReceived=false).',
  })
  async register(
    @Param('mealId') mealId: string,
    @Body() qrData: MealReceptionQrDto,
  ) {
    return this.receptionsService.register(mealId, qrData);
  }

  @Get(':mealId/receptions')
  @ApiOperation({
    operationId: 'listMealReceptions',
    summary: 'Listar estudantes que receberam uma refeição',
    description:
      'Retorna os estudantes que receberam a refeição, com paginação. Usado pelo admin e pela app: sem a permissão MEALS/VIEW só se vêem as refeições do próprio cursus (as outras dão 404).',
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
    @CurrentUser() user: MealViewer,
  ) {
    return this.receptionsService.findAllByMeal(mealId, query, user);
  }
}
