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
  ForbiddenException,
  Post,
  HttpCode,
} from '@nestjs/common';

import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiOkResponse,
  ApiProduces,
  ApiQuery,
  ApiForbiddenResponse,
  ApiBody,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AccessLevel, StaffArea } from '../../../generated/prisma/enums';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { hasPermission, PermissionMap } from '../access/access.utils';

import { UsersService } from './users.service';
import { BlockUserDto } from './dto/block-user.dto';
import { StudentQueryDto } from './dto/student-query.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

import type { Response } from 'express';

import { StudentQrPdfDto } from './dto/student-qr-pdf.dto';
import { FindStudentQueryDto } from './dto/student-find-query-dto';
import {
  StudentListResponseDto,
  StudentLookupResponseDto,
} from './dto/student-list-response.dto';
import { UserActionResponseDto } from './dto/user-action-response.dto';
import { MyBlockStatusResponseDto } from './dto/my-block-status-response.dto';
import {
  DecodeStudentQrResponseDto,
  StudentQrResponseDto,
} from './dto/student-qr-response.dto';
import { DecodeStudentQrDto } from './dto/decode-student-qr.dto';
import { BlockedStudentQueryDto } from './dto/blocked-student-query.dto';
import { BlockedStudentListResponseDto } from './dto/blocked-student-response.dto';

// Utilizador autenticado (request.user do JwtStrategy), com as permissões já resolvidas.
interface RequestUser {
  id: string;
  login: string;
  cursusId: number | null;
  permissions?: PermissionMap;
}

const canViewStudents = (user: RequestUser) =>
  hasPermission(user, StaffArea.STUDENTS, AccessLevel.VIEW);

// Campos que um estudante não vê na lista de colegas.
const PEER_HIDDEN_FIELDS = new Set([
  'isBlocked',
  'blockedUntil',
  'blockedReason',
]);

// Quem lê QR Codes de estudantes no painel: consulta de estudantes, entregas de
// refeições e presenças em eventos (Intra ou geridos).
const canScanStudentQr = (user: RequestUser) =>
  canViewStudents(user) ||
  hasPermission(user, StaffArea.MEALS, AccessLevel.MANAGE) ||
  hasPermission(user, StaffArea.EVENTS, AccessLevel.MANAGE) ||
  hasPermission(user, StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE);

const STUDENTS_FORBIDDEN_MESSAGE =
  'Não tens permissão para ver "Estudantes". Pede acesso ao super admin.';

const STUDENTS_VIEW_FORBIDDEN =
  'Sem permissão para ver "Estudantes" (exige STUDENTS/VIEW).';

@ApiTags('Utilizadores')
@ApiCookieAuth('accessTokenCookie')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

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
  async getMyBlockStatus(@CurrentUser() user: { id: string }) {
    return this.usersService.getMyBlockStatus(user.id);
  }

  @Get('developers')
  @ApiOperation({
    operationId: 'listDevelopers',
    summary: 'Equipa que desenvolveu o CheckCadete',
    description:
      'Nome, login, foto (imageUrl do CDN da Intra, a mostrar através de GET /users/photo-proxy) e link do perfil na Intra de cada pessoa da equipa. imageUrl é null para quem ainda não entrou na CheckCadete.',
  })
  @ApiOkResponse({ description: 'Lista da equipa, pela ordem da página.' })
  listDevelopers() {
    return this.usersService.getDevelopers();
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
    example:
      'https://cdn.intra.42.fr/users/0b17ce1c95a5334ae3afe6c26ea6e1b1/dcaliqui.jpg',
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
  async getMyQrCode(@CurrentUser() user: { id: string }, @Res() res: Response) {
    const qr = await this.usersService.generateMyQr(user.id);

    res.set({
      'Content-Type': 'image/png',
      'Content-Disposition': 'inline; filename="checkcadete-qr.png"',
      'Content-Length': qr.length,
      'Cache-Control': 'no-store',
    });

    res.end(qr);
  }

  @Post('qr/decode')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'decodeStudentQrCode',
    summary: 'Ler o QR Code de um estudante',
    description:
      'Decifra e valida no servidor o texto lido do QR Code de credencial de um estudante e devolve a identidade gravada. Serve os scanners do painel (a chave nunca vai para o browser). Exige STUDENTS/VIEW, MEALS/MANAGE, EVENTS/MANAGE ou MANAGED_EVENTS/MANAGE. Não confirma que o estudante tem conta no CheckCadete nem o estado de bloqueio.',
  })
  @ApiBody({ type: DecodeStudentQrDto })
  @ApiOkResponse({
    description: 'QR Code válido.',
    type: DecodeStudentQrResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'QR Code inválido (code INVALID_QR).',
  })
  @ApiForbiddenResponse({
    description: 'Sem permissão para ler QR Codes de estudantes.',
  })
  decodeStudentQrCode(
    @CurrentUser() user: RequestUser,
    @Body() dto: DecodeStudentQrDto,
  ) {
    if (!canScanStudentQr(user)) {
      throw new ForbiddenException(
        'Não tens permissão para ler QR Codes de estudantes. Pede acesso ao super admin.',
      );
    }

    return this.usersService.decodeStudentQr(dto.qrCode);
  }

  @Get('blocked')
  @RequirePermission(StaffArea.STUDENTS, AccessLevel.VIEW)
  @ApiOperation({
    operationId: 'listBlockedStudents',
    summary: 'Listar estudantes bloqueados (todos os cursos)',
    description:
      'Lista paginada dos bloqueios manuais registados na base de dados local, de todos os cursos. Por omissão só devolve os bloqueios com efeito (permanentes ou temporários com data futura); com includeExpired=true inclui também os temporários já expirados, assinalados com isExpired.',
  })
  @ApiOkResponse({
    description: 'Lista paginada de estudantes bloqueados.',
    type: BlockedStudentListResponseDto,
  })
  @ApiForbiddenResponse({ description: STUDENTS_VIEW_FORBIDDEN })
  async findBlockedStudents(@Query() query: BlockedStudentQueryDto) {
    return this.usersService.findBlockedStudents(query);
  }

  @Patch(':userId/block')
  @RequirePermission(StaffArea.STUDENTS, AccessLevel.MANAGE)
  @ApiOperation({
    operationId: 'blockUser',
    summary: 'Bloquear estudante',
    description: 'Bloqueia um estudante temporariamente ou permanentemente.',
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
  async blockUser(@Param('userId') userId: string, @Body() dto: BlockUserDto) {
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
  async unblockUser(@Param('userId') userId: string) {
    return this.usersService.unblockUser(userId);
  }

  /*
   * Sem @RequirePermission: o RolesGuard só aceita uma permissão e esta lista tem três usos:
   *  - staff com STUDENTS/VIEW (painel de cursos);
   *  - staff com MANAGED_EVENTS/MANAGE (escolher o cadete a inscrever num evento gerido);
   *  - staff com MEALS/VIEW (lista de levantamentos de uma refeição: cadetes do curso + recepções);
   *  - estudantes na app (página "Colegas"): só o próprio cursus, só status=all e
   *    sem os dados de bloqueio dos colegas.
   */
  @Get('courses/:cursusId/students')
  @ApiForbiddenResponse({
    description:
      'Sem permissão: exige STUDENTS/VIEW, MEALS/VIEW ou MANAGED_EVENTS/MANAGE. Um estudante só pode listar o próprio cursus com status=all.',
  })
  @ApiOperation({
    operationId: 'listStudentsByCourse',
    summary: 'Listar estudantes de um curso',
    description:
      'Lista os estudantes de um curso no campus 42 Luanda. Com status=all os dados vêm do Intra; com status=blocked/active vêm da base de dados local (só estudantes que já entraram no CheckCadete). "blocked" só inclui bloqueios com efeito: um bloqueio temporário expirado conta como "active".',
  })
  @ApiParam({
    name: 'cursusId',
    example: 21,
    description: 'ID do cursus na Intra.',
    type: Number,
  })
  @ApiOkResponse({
    description: 'Lista paginada de estudantes retornada com sucesso.',
    type: StudentListResponseDto,
  })
  async findStudentsByCourse(
    @CurrentUser() user: RequestUser,
    @Param('cursusId', ParseIntPipe)
    cursusId: number,
    @Query() query: StudentQueryDto,
  ) {
    if (
      canViewStudents(user) ||
      hasPermission(user, StaffArea.MEALS, AccessLevel.VIEW) ||
      hasPermission(user, StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
    ) {
      return this.usersService.findStudentsByCourse(user.id, cursusId, query);
    }

    if (user.cursusId !== cursusId || (query.status ?? 'all') !== 'all') {
      throw new ForbiddenException(STUDENTS_FORBIDDEN_MESSAGE);
    }

    const result = await this.usersService.findStudentsByCourse(
      user.id,
      cursusId,
      query,
    );

    // O estado de bloqueio (e o motivo) de um colega não é da conta de outro estudante.
    return {
      ...result,
      data: (result.data as Record<string, unknown>[]).map((student) =>
        Object.fromEntries(
          Object.entries(student).filter(
            ([key]) => !PEER_HIDDEN_FIELDS.has(key),
          ),
        ),
      ),
    };
  }

  // Staff com STUDENTS/VIEW procura qualquer login; um estudante (app, "Meu perfil
  // académico") só o próprio, no próprio cursus. Verificação feita no método.
  @Get('courses/:cursusId/students/find')
  @ApiForbiddenResponse({
    description:
      'Sem permissão: exige STUDENTS/VIEW, ou ser o próprio estudante no seu cursus.',
  })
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
    description: 'Estudante não encontrado na Intra ou no curso especificado.',
  })
  @ApiResponse({
    status: 502,
    description: 'A Intra não respondeu como esperado.',
  })
  @ApiOkResponse({
    description: 'Estudante encontrado e retornado com sucesso.',
    type: StudentLookupResponseDto,
  })
  async findStudentsByUser(
    @CurrentUser() user: RequestUser,
    @Param('cursusId', ParseIntPipe) cursusId: number,
    @Query() query: FindStudentQueryDto,
  ) {
    const isSelf =
      user.cursusId === cursusId &&
      query.login?.trim().toLowerCase() === user.login?.toLowerCase();

    if (!canViewStudents(user) && !isSelf) {
      throw new ForbiddenException(STUDENTS_FORBIDDEN_MESSAGE);
    }

    return this.usersService.findStudentsByUser(user.id, query.login, cursusId);
  }

  @Get('courses/:cursusId/students/:login/qr')
  @RequirePermission(StaffArea.STUDENTS, AccessLevel.VIEW)
  @ApiOperation({
    operationId: 'getStudentQrCode',
    summary: 'QR Code de um estudante',
    description:
      'Devolve o conteúdo cifrado do QR Code de credencial de um estudante (o mesmo de GET /users/me/qr e do PDF da turma), para o staff o desenhar ou imprimir. A identidade é sempre obtida do Intra pelo backend e a cifra só existe no servidor.',
  })
  @ApiParam({
    name: 'cursusId',
    example: 21,
    description: 'ID do cursus na Intra (fica gravado no QR Code).',
    type: Number,
  })
  @ApiParam({
    name: 'login',
    example: 'ateca',
    description: 'Login do estudante no Intra.',
    type: String,
  })
  @ApiOkResponse({
    description: 'QR Code gerado com sucesso.',
    type: StudentQrResponseDto,
  })
  @ApiResponse({
    status: 404,
    description:
      'Estudante não encontrado na Intra, no curso ou no campus 42 Luanda.',
  })
  @ApiResponse({
    status: 502,
    description: 'A Intra não respondeu como esperado.',
  })
  @ApiForbiddenResponse({ description: STUDENTS_VIEW_FORBIDDEN })
  async getStudentQrCode(
    @CurrentUser() user: { id: string },
    @Param('cursusId', ParseIntPipe) cursusId: number,
    @Param('login') login: string,
  ) {
    return this.usersService.getStudentQr(user.id, cursusId, login);
  }

  @Get('courses/:cursusName/:cursusId/students/qr-pdf')
  @RequirePermission(StaffArea.STUDENTS, AccessLevel.VIEW)
  @ApiForbiddenResponse({ description: STUDENTS_VIEW_FORBIDDEN })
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

    @Param('cursusName')
    cursusName: string,

    @Param('cursusId', ParseIntPipe)
    cursusId: number,

    @Query()
    query: StudentQrPdfDto,

    @Res()
    res: Response,
  ) {
    const pdf = await this.usersService.generateStudentsQrPdf(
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
