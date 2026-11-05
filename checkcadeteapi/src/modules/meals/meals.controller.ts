import { MealType } from '../../../generated/prisma/enums';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UploadedFile,
  UseInterceptors,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';

import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiResponse,
  ApiCreatedResponse,
  ApiUnauthorizedResponse,
  ApiNoContentResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiQuery,
} from '@nestjs/swagger';

import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';

import { FileInterceptor } from '@nestjs/platform-express';

import { MealsService } from './meals.service';
import { CreateMealDto } from './dto/create-meal.dto';
import { UpdateMealDto } from './dto/update-meal.dto';
import { MealQueryDto } from './dto/meal-query.dto';
import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { MealViewer } from './meal-viewer';
import {
  MealDeleteResponseDto,
  MealListResponseDto,
  MealResponseDto,
} from './dto/meal-response.dto';

@ApiTags('Refeições')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({
  description: 'Utilizador não autenticado.',
}) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
@UseGuards(JwtAuthGuard) // O guard JwtAuthGuard é responsável por verificar se o utilizador está autenticado antes de permitir o acesso aos endpoints do controller. Ele verifica a presença e validade do token JWT no cookie de autenticação (accessTokenCookie) e garante que apenas utilizadores autenticados possam acessar os endpoints protegidos.
@Controller('meals')
export class MealsController {
  constructor(private readonly mealsService: MealsService) {}

  @RequirePermission(StaffArea.MEALS, AccessLevel.MANAGE)
  @UseGuards(RolesGuard) // O guard RolesGuard é responsável por verificar se o utilizador autenticado possui as funções (roles) necessárias para acessar o endpoint. Ele é usado em conjunto com o decorator @Roles para garantir que apenas utilizadores com as funções especificadas possam acessar o endpoint.
  @Post()
  @ApiOperation({
    operationId: 'createMeal',
    summary: 'Criar refeição',
    description: 'Cria uma nova refeição no sistema.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'type', 'quantity', 'cursusId'],
      properties: {
        name: {
          type: 'string',
          example: 'Arroz com frango',
        },
        type: {
          type: 'string',
          enum: [
            'BREAKFAST',
            'MORNING_SNACK',
            'LUNCH',
            'AFTERNOON_SNACK',
            'DINNER',
          ],
          example: 'LUNCH',
        },
        quantity: {
          type: 'integer',
          example: 350,
        },
        cursusId: {
          type: 'integer',
          example: 21,
        },
        image: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(
    // será usado para interceptar o arquivo enviado no request e processá-lo antes de chegar ao método create
    FileInterceptor('image'), // o nome do campo que será usado para enviar o arquivo no request
  )
  @ApiCreatedResponse({
    description: 'Refeição criada com sucesso.',
    type: MealResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Erro ao criar refeição.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos.',
  })
  @ApiForbiddenResponse({
    description:
      'Acesso negado. O utilizador não possui as permissões necessárias para acessar este recurso.',
  })
  async create(
    @Body() dto: CreateMealDto,
    // será usado para injetar o arquivo enviado no request no parâmetro image
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 1024 * 1024 * 5 }), // Máximo 5MB
          new FileTypeValidator({ fileType: '.(png|jpeg|jpg|webp)' }), // Apenas imagens
        ],
        fileIsRequired: false, // <--- ISTO TORNA O FICHEIRO OPCIONAL NA VALIDAÇÃO
      }),
    )
    image?: Express.Multer.File, // Express.Multer.File é o tipo do arquivo enviado no request, que é processado pelo Multer
  ) {
    return this.mealsService.create(dto, image);
  }

  @Get()
  @ApiOperation({
    operationId: 'listMeals',
    summary: 'Listar refeições',
    description:
      'Lista as refeições. Usado pelo admin e pela app dos estudantes: com a permissão MEALS/VIEW vêem-se todas (filtráveis por cursusId); sem ela, só as do cursus do utilizador autenticado (um cursusId diferente devolve uma lista vazia). Sem cache: a lista reflecte logo as criações/edições e o imageUrl é um link assinado que expira.',
  })
  @ApiQuery({
    name: 'cursusId',
    required: false,
    type: Number,
    description: 'Filtra as refeições pelo ID do curso.',
    example: 21,
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: MealType,
    enumName: 'MealType',
    description: 'Filtra as refeições pelo tipo.',
    example: MealType.LUNCH,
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
    description: 'Número de itens por página.',
    example: 20,
  })
  @ApiOkResponse({
    description: 'Lista de refeições retornada com sucesso.',
    type: MealListResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Erro ao listar refeições.',
  })
  @ApiForbiddenResponse({
    description:
      'Acesso negado. O utilizador não possui as permissões necessárias para acessar este recurso.',
  })
  @ApiNoContentResponse({
    description: 'Nenhuma refeição encontrada.',
  })
  async findAll(@Query() query: MealQueryDto, @CurrentUser() user: MealViewer) {
    return this.mealsService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({
    operationId: 'getMealById',
    summary: 'Obter uma refeição',
    description:
      'Retorna os detalhes de uma refeição. Sem a permissão MEALS/VIEW, só as refeições do cursus do utilizador autenticado (as outras dão 404).',
  })
  @ApiParam({
    name: 'id',
    description: 'ID da refeição',
    type: 'string',
    example: '1',
  })
  @ApiOkResponse({
    description: 'Refeição retornada com sucesso.',
    type: MealResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Refeição não encontrada.',
  })
  async findOne(@Param('id') id: string, @CurrentUser() user: MealViewer) {
    return this.mealsService.findOne(id, user);
  }

  @RequirePermission(StaffArea.MEALS, AccessLevel.MANAGE)
  @UseGuards(RolesGuard)
  @Patch(':id')
  @ApiOperation({
    operationId: 'updateMeal',
    summary: 'Actualizar refeição',
    description: 'Actualiza os dados de uma refeição específica.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID da refeição',
    type: 'string',
    example: '1',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          example: 'Arroz com frango',
        },
        type: {
          type: 'string',
          enum: [
            'BREAKFAST',
            'MORNING_SNACK',
            'LUNCH',
            'AFTERNOON_SNACK',
            'DINNER',
          ],
          example: 'LUNCH',
        },
        quantity: {
          type: 'integer',
          example: 350,
        },
        cursusId: {
          type: 'integer',
          example: 21,
        },
        image: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image'))
  @ApiOkResponse({
    description: 'Refeição actualizada com sucesso.',
    type: MealResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Refeição não encontrada.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos.',
  })
  @ApiForbiddenResponse({
    description:
      'Acesso negado. O utilizador não possui as permissões necessárias para acessar este recurso.',
  })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateMealDto,
    // será usado para injetar o arquivo enviado no request no parâmetro image
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 1024 * 1024 * 5 }), // Máximo 5MB
          new FileTypeValidator({ fileType: '.(png|jpeg|jpg|webp)' }), // Apenas imagens
        ],
        fileIsRequired: false, // <--- ISTO TORNA O FICHEIRO OPCIONAL NA VALIDAÇÃO
      }),
    )
    image?: Express.Multer.File,
  ) {
    return this.mealsService.update(id, dto, image);
  }

  @RequirePermission(StaffArea.MEALS, AccessLevel.MANAGE)
  @UseGuards(RolesGuard)
  @Delete(':id')
  @ApiOperation({
    operationId: 'deleteMeal',
    summary: 'Remover refeição',
    description: 'Remove uma refeição específica do sistema.',
  })
  @ApiParam({
    name: 'id',
    description: 'ID da refeição',
    type: 'string',
    example: '1',
  })
  @ApiOkResponse({
    description: 'Refeição removida com sucesso.',
    type: MealDeleteResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Refeição não encontrada.',
  })
  @ApiForbiddenResponse({
    description:
      'Acesso negado. O utilizador não possui as permissões necessárias para acessar este recurso.',
  })
  async remove(@Param('id') id: string) {
    return this.mealsService.remove(id);
  }
}
