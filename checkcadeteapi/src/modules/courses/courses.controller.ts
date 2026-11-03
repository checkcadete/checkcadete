import {
    Controller,
    Get,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';

import {
    ApiCookieAuth,
    ApiOperation,
    ApiTags,
    ApiOkResponse,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { CoursesService } from './courses.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CourseListResponseDto } from './dto/course-list-response.dto';

import { CacheTTL } from '@nestjs/cache-manager';
import { HttpCacheInterceptor } from '../../common/interceptors/http-cache.interceptor';

import type { Role } from '../../../generated/prisma/enums';

@ApiTags('Cursos')
@ApiCookieAuth('accessTokenCookie')
@Controller('courses')
@UseGuards(JwtAuthGuard)
@UseInterceptors(HttpCacheInterceptor) // Aplica para TODAS as rotas GET deste controller
export class CoursesController {
    constructor(
        private readonly coursesService: CoursesService,
    ) { }

    @Get()
    @ApiUnauthorizedResponse({
        description: 'Utilizador não autenticado.',
    }) // Documenta a resposta HTTP 401 (Unauthorized) para indicar que o utilizador não está autenticado ou que as credenciais fornecidas são inválidas. Isso ajuda a informar aos desenvolvedores que tentarem acessar o endpoint sem autenticação adequada
    @ApiOperation({
        operationId: 'listCourses',
        summary: 'Listar cursos',
        description:
            'Lista os cursos disponíveis para utilização no CheckCadete.',
    })
    @ApiOkResponse({
        description: 'Lista de cursos retornada com sucesso.',
        type: CourseListResponseDto,
    })
    @CacheTTL(300000) // 5 minutos em milissegundos
    async findAll(@CurrentUser() user: { id: string, login: string, cursusId: number, role: Role },) {
        return this.coursesService.findAll(user.id, user.login, user.cursusId, user.role);
    }
}