import {
    Body,
    Controller,
    Param,
    Patch,
    UseGuards,
    Query,
    ParseIntPipe,
    Get,
    Res,
    ValidationPipe
} from '@nestjs/common';

import {
    ApiCookieAuth,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiTags,
    ApiOkResponse,
    ApiProduces,
    ApiQuery
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';
import { RequirePermission } from '../access/decorators/require-permission.decorator';

import { UsersService } from './users.service';
import { BlockUserDto } from './dto/block-user.dto';
import { StudentQueryDto } from './dto/student-query.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

import type { Response } from 'express';

import { StudentQrPdfDto } from './dto/student-qr-pdf.dto';
import { FindStudentQueryDto } from './dto/student-find-query-dto';
import { StudentListResponseDto, StudentLookupResponseDto } from './dto/student-list-response.dto';
import { UserActionResponseDto } from './dto/user-action-response.dto';
import { MyBlockStatusResponseDto } from './dto/my-block-status-response.dto';

@ApiTags('Utilizadores')
@ApiCookieAuth('accessTokenCookie')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
    constructor(
        private readonly usersService: UsersService,
    ) { }

    @Get('me/block-status')
    @ApiOperation({
        operationId: 'getMyBlockStatus',
        summary: 'Estado de bloqueio do utilizador autenticado',
        description:
            'Indica se o utilizador autenticado tem um bloqueio manual activo (feito pelo staff), o motivo e até quando. Um bloqueio temporário já expirado é devolvido como não bloqueado. O bloqueio por pace é consultado em GET /pace-compliance/me.',
    })
    @ApiOkResponse({
        description: 'Estado de bloqueio retornado com sucesso.',
        type: MyBlockStatusResponseDto,
    })
    @ApiResponse({
        status: 401,
        description: 'Utilizador não autenticado.',
    })
    @ApiResponse({
        status: 404,
        description: 'Utilizador não encontrado.',
    })
    async getMyBlockStatus(
        @CurrentUser() user: { id: string },
    ) {
        return this.usersService.getMyBlockStatus(user.id);
    }

    @Get('photo-proxy')
    @ApiOperation({
        operationId: 'getIntraPhoto',
        summary: 'Foto de perfil da Intra',
        description:
            'Devolve a foto de um utilizador alojada em cdn.intra.42.fr. O CDN exige o token da Intra, que o browser não consegue enviar num <img>, por isso o backend vai buscá-la com o token do utilizador autenticado.',
    })
    @ApiQuery({
        name: 'url',
        example: 'https://cdn.intra.42.fr/users/0b17ce1c95a5334ae3afe6c26ea6e1b1/dcaliqui.jpg',
        description: 'URL da foto devolvido em imageUrl.',
    })
    @ApiProduces('image/jpeg', 'image/png')
    @ApiResponse({
        status: 400,
        description: 'URL inválido ou fora do CDN da Intra.',
    })
    @ApiResponse({
        status: 404,
        description: 'Foto não disponível no Intra.',
    })
    async getIntraPhoto(
        @CurrentUser() user: { id: string },
        @Query('url') url: string,
        @Res() res: Response,
    ) {
        const photo = await this.usersService.getIntraPhoto(user.id, url);

        res.set({
            'Content-Type': photo.contentType,
            // As fotos raramente mudam; evita repetir o pedido à Intra em cada render.
            'Cache-Control': 'private, max-age=86400',
        });
        res.send(photo.data);
    }

    @Get('me/qr')
    @ApiOperation({
        operationId: 'getMyQrCode',
        summary: 'QR Code do utilizador autenticado',
        description:
            'Devolve a imagem PNG do QR Code do utilizador autenticado, usado para registar refeições e presenças. O conteúdo e a criptografia são os mesmos dos QR Codes do PDF da turma.',
    })
    @ApiProduces('image/png')
    @ApiResponse({
        status: 200,
        description: 'QR Code gerado com sucesso.',
        content: {
            'image/png': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({
        status: 400,
        description: 'O utilizador não tem nenhum cursus associado.',
    })
    @ApiResponse({
        status: 401,
        description: 'Utilizador não autenticado.',
    })
    @ApiResponse({
        status: 404,
        description: 'Utilizador não encontrado.',
    })
    async getMyQrCode(
        @CurrentUser() user: { id: string },
        @Res() res: Response,
    ) {
        const qr = await this.usersService.generateMyQr(user.id);

        res.set({
            'Content-Type': 'image/png',
            'Content-Disposition': 'inline; filename="checkcadete-qr.png"',
            'Content-Length': qr.length,
            'Cache-Control': 'no-store',
        });

        res.end(qr);
    }

    @Patch(':userId/block')
    @RequirePermission(StaffArea.STUDENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'blockUser',
        summary: 'Bloquear estudante',
        description:
            'Bloqueia um estudante temporariamente ou permanentemente.',
    })
    @ApiParam({
        name: 'userId',
        description:
            'ID interno do utilizador. Pode ser um identificador temporário quando o estudante ainda não existe localmente; nesse caso, os dados do estudante devem ser enviados no corpo.',
        example: 'cm123abc',
    })
    @ApiOkResponse({
        description: 'Estudante bloqueado com sucesso.',
        type: UserActionResponseDto,
    })
    @ApiResponse({
        status: 400,
        description:
            'Para um estudante ainda não registado, faltam dados obrigatórios da sua identidade no Intra.',
    })
    async blockUser(
        @Param('userId') userId: string,
        @Body() dto: BlockUserDto,
    ) {
        return this.usersService.blockUser(userId, dto);
    }

    @Patch(':userId/unblock')
    @RequirePermission(StaffArea.STUDENTS, AccessLevel.MANAGE)
    @ApiOperation({
        operationId: 'unblockUser',
        summary: 'Desbloquear estudante',
    })
    @ApiParam({
        name: 'userId',
        description: 'ID interno do utilizador.',
        example: 'cm123abc',
    })
    @ApiOkResponse({
        description: 'Estudante desbloqueado com sucesso.',
        type: UserActionResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Estudante não encontrado.',
    })
    async unblockUser(
        @Param('userId') userId: string,
    ) {
        return this.usersService.unblockUser(userId);
    }

    @Get('courses/:cursusId/students')
    @ApiOperation({
        operationId: 'listStudentsByCourse',
        summary: 'Listar estudantes de um curso',
        description:
            'Lista os estudantes activos de um curso no campus 42 Luanda, utilizando os dados oficiais do Intra.',
    })
    @ApiParam({
        name: 'cursusId',
        example: 21,
        description: 'ID do cursus na Intra.',
        type: Number,
    })
    @ApiOkResponse({
        description:
            'Lista paginada de estudantes retornada com sucesso.',
        type: StudentListResponseDto,
    })
    async findStudentsByCourse(
        @CurrentUser() user: { id: string },
        @Param(
            'cursusId',
            ParseIntPipe,
        )
        cursusId: number,
        @Query() query: StudentQueryDto,
    ) {
        return this.usersService.findStudentsByCourse(
            user.id,
            cursusId,
            query,
        );
    }

    @Get('courses/:cursusId/students/find')
    @ApiOperation({
        operationId: 'findStudentByLogin',
        summary: 'Pesquisar estudante por login',
        description:
            'Pesquisa um estudante activo de um curso no campus 42 Luanda pelo seu login.',
    })
    @ApiParam({
        name: 'cursusId',
        example: 21,
        description: 'ID do cursus na Intra.',
        type: Number,
    })
    @ApiResponse({
        status: 404,
        description:
            'Estudante não encontrado no curso especificado.',
    })
    @ApiOkResponse({
        description: 'Estudante encontrado e retornado com sucesso.',
        type: StudentLookupResponseDto,
    })
    async findStudentsByUser(
        @CurrentUser() user: { id: string },
        @Param('cursusId', ParseIntPipe) cursusId: number,
        @Query() query: FindStudentQueryDto,
    ) {
        return this.usersService.findStudentsByUser(
            user.id,
            query.login,
            cursusId,
        );
    }


    @Get('courses/:cursusName/:cursusId/students/qr-pdf')
    @ApiOperation({
        operationId: 'generateStudentsQrPdf',
        summary: 'Gerar PDF dos QR Codes dos estudantes',
        description:
            'Gera um PDF com os QR Codes dos estudantes activos de um curso.',
    })
    @ApiParam({
        name: 'cursusName',
        example: '42 Cursus',
        description: 'Nome do curso no Intra.',
        type: String,
    })
    @ApiParam({
        name: 'cursusId',
        example: 21,
        description: 'ID do cursus na Intra.',
        type: Number,
    })
    @ApiProduces('application/pdf')
    @ApiResponse({
        status: 200,
        description: 'PDF gerado com sucesso.',
        content: {
            'application/pdf': {},
        },
    })
    async generateStudentsQrPdf(
        @CurrentUser() user: { id: string },

        @Param(
            'cursusName',
        )
        cursusName: string,

        @Param(
            'cursusId',
            ParseIntPipe,
        )
        cursusId: number,

        @Query()
        query: StudentQrPdfDto,

        @Res()
        res: Response,
    ) {
        const pdf =
            await this.usersService.generateStudentsQrPdf(
                user.id,
                cursusName,
                cursusId,
                query.rangeBegin,
            );

        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="checkcadete-cursus-${cursusId}-qrcodes.pdf"`,
            'Content-Length': pdf.length,
        });

        res.end(pdf);
    }
}