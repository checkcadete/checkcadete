import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SuperAdminOnly } from './decorators/require-permission.decorator';
import { AccessService } from './access.service';
import {
  AccessAuditQueryDto,
  SetPermissionsDto,
  SetRoleDto,
  StaffQueryDto,
} from './dto/access.dto';

interface AuthUser {
  id: string;
  login: string;
}

@ApiTags('Controlo de acesso')
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: 'Não autenticado.' })
@ApiForbiddenResponse({
  description: 'Só o super admin (variável SUPER_ADMINS).',
})
@UseGuards(JwtAuthGuard, RolesGuard)
@SuperAdminOnly()
@Controller('access')
export class AccessController {
  constructor(private readonly accessService: AccessService) {}

  @Get('catalog')
  @ApiOperation({
    summary: 'Áreas do painel e níveis disponíveis (VIEW/MANAGE)',
  })
  @ApiOkResponse({ description: 'Catálogo de áreas.' })
  catalog() {
    return this.accessService.catalog();
  }

  @Get('staff')
  @ApiOperation({
    summary: 'Lista o staff com acesso ao painel e as respectivas permissões',
  })
  @ApiOkResponse({ description: 'Lista de staff.' })
  listStaff(@Query() query: StaffQueryDto) {
    return this.accessService.listStaff(query.search);
  }

  @Get('users/:login')
  @ApiOperation({ summary: 'Acesso de um utilizador pelo login' })
  @ApiParam({ name: 'login', example: 'jdoe' })
  getUser(@Param('login') login: string) {
    return this.accessService.getUser(login);
  }

  @Put('users/:login/permissions')
  @ApiOperation({
    summary: 'Substitui as permissões de um STAFF',
    description:
      'Envia a lista completa: as áreas que não constarem ficam sem acesso. Lista vazia retira tudo.',
  })
  @ApiParam({ name: 'login', example: 'jdoe' })
  setPermissions(
    @CurrentUser() user: AuthUser,
    @Param('login') login: string,
    @Body() dto: SetPermissionsDto,
  ) {
    return this.accessService.setPermissions(user, login, dto);
  }

  @Patch('users/:login/role')
  @ApiOperation({
    summary: 'Promove a ADMIN (acesso total) ou despromove a STAFF',
  })
  @ApiParam({ name: 'login', example: 'jdoe' })
  setRole(
    @CurrentUser() user: AuthUser,
    @Param('login') login: string,
    @Body() dto: SetRoleDto,
  ) {
    return this.accessService.setRole(user, login, dto);
  }

  @Get('audit')
  @ApiOperation({ summary: 'Histórico de alterações de acesso' })
  listAudit(@Query() query: AccessAuditQueryDto) {
    return this.accessService.listAudit(query);
  }
}
