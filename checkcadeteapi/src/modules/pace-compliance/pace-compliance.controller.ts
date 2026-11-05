import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequirePermission } from '../access/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AccessLevel, Role, StaffArea } from '../../../generated/prisma/enums';

import { PaceAdminService } from './pace-admin.service';
import { PaceDataService } from './pace-data.service';
import { PaceEnforcementService } from './pace-enforcement.service';
import { SMT_CSV_HEADERS } from './pace-compliance.mapper';

import { CreatePaceRuleDto } from './dto/create-pace-rule.dto';
import { UpdatePaceRuleDto } from './dto/update-pace-rule.dto';
import { EnforcePaceRuleDto } from './dto/enforce-pace-rule.dto';
import { PaceStatusQueryDto } from './dto/pace-status-query.dto';
import { PaceExemptionDto } from './dto/pace-exemption.dto';
import { PaceAuditQueryDto } from './dto/pace-audit-query.dto';

const enforcementSummarySchema = {
  type: 'object',
  properties: {
    evaluated: { type: 'integer', example: 130 },
    suspended: { type: 'integer', example: 2 },
    restored: { type: 'integer', example: 1 },
    blockedBySafetyLimit: { type: 'integer', example: 0 },
  },
};

@ApiTags('Pace')
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({
  description: 'Utilizador não autenticado.',
})
@ApiResponse({
  status: 403,
  description:
    'Acesso negado. O utilizador não tem permissões suficientes para aceder a este recurso.',
})
@Controller('pace-compliance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaceComplianceController {
  constructor(
    private readonly paceAdmin: PaceAdminService,
    private readonly paceData: PaceDataService,
    private readonly paceEnforcement: PaceEnforcementService,
  ) {}

  /*
   * ============================================================
   * ESTUDANTE (o próprio)
   * ============================================================
   */

  @Get('me')
  @Roles(Role.STUDENT, Role.STAFF, Role.ADMIN) // Qualquer utilizador autenticado (os restantes endpoints exigem a permissão PACE)
  @ApiOperation({
    operationId: 'getMyPaceStatus',
    summary: 'Situação de pace do utilizador autenticado',
    description:
      'Permite ao estudante ver se os seus benefícios estão suspensos por pace, indisponíveis por freeze, se está em risco (acima do pace, antes do prazo) ou se cumpre. situation: SUSPENDED | AT_RISK | COMPLIANT | NOT_EVALUATED.',
  })
  @ApiResponse({
    status: 200,
    description: 'Situação obtida com sucesso.',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            tracked: {
              type: 'boolean',
              example: true,
              description: 'false quando não há dados de pace do utilizador',
            },
            situation: {
              type: 'string',
              enum: ['SUSPENDED', 'AT_RISK', 'COMPLIANT', 'NOT_EVALUATED'],
              example: 'AT_RISK',
            },
            notEvaluatedReason: {
              type: 'string',
              nullable: true,
              example: null,
              description:
                'Motivo quando situation = NOT_EVALUATED (ex.: FROZEN, NO_RULE)',
            },
            benefitsAvailable: {
              type: 'boolean',
              example: true,
              description:
                'false quando há suspensão por pace ou freeze activo.',
            },
            benefitRestrictionReason: {
              type: 'string',
              nullable: true,
              enum: ['PACE_SUSPENSION', 'FREEZE', null],
              example: null,
            },
            pace: { type: 'integer', nullable: true, example: 22 },
            milestone: { type: 'integer', nullable: true, example: 5 },
            milestoneDeadline: {
              type: 'string',
              format: 'date-time',
              nullable: true,
            },
            isFrozen: { type: 'boolean', example: false },
            suspendedAt: {
              type: 'string',
              format: 'date-time',
              nullable: true,
            },
            suspendedReason: { type: 'string', nullable: true },
            dataUpdatedAt: {
              type: 'string',
              format: 'date-time',
              nullable: true,
            },
            rule: {
              type: 'object',
              nullable: true,
              properties: {
                name: { type: 'string', example: 'Turma 2 – Pace 18' },
                maxPace: { type: 'integer', example: 18 },
                enforceFrom: {
                  type: 'string',
                  format: 'date-time',
                  example: '2026-11-05T23:00:00.000Z',
                },
              },
            },
          },
        },
      },
    },
  })
  async getMyPaceStatus(
    @CurrentUser() user: { intraId: number; login: string },
  ) {
    return {
      success: true,
      data: await this.paceEnforcement.getStudentView(user.intraId, user.login),
    };
  }

  /*
   * ============================================================
   * REGRAS
   * ============================================================
   */

  @RequirePermission(StaffArea.PACE)
  @Get('rules')
  @ApiOperation({
    operationId: 'listPaceRules',
    summary: 'Listar regras de pace',
  })
  async listRules() {
    return { success: true, data: await this.paceAdmin.listRules() };
  }

  @RequirePermission(StaffArea.PACE)
  @Get('rules/:ruleId')
  @ApiOperation({
    operationId: 'getPaceRule',
    summary: 'Obter uma regra de pace',
    description:
      'Devolve a regra e contagens leves (sem avaliar ninguém): estudantes da turma, isentos e suspensos actualmente por esta regra (os que recuperam os benefícios se a regra for desactivada ou voltar à simulação). Para quem seria suspenso, use o relatório (/preview).',
  })
  @ApiResponse({
    status: 200,
    description: 'Regra obtida com sucesso.',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            rule: { type: 'object' },
            counts: {
              type: 'object',
              properties: {
                students: {
                  type: 'integer',
                  example: 130,
                  description:
                    'Estudantes cuja data de início do cursus está no intervalo da regra',
                },
                suspended: {
                  type: 'integer',
                  example: 4,
                  description: 'Suspensos actualmente por esta regra',
                },
                exempt: {
                  type: 'integer',
                  example: 1,
                  description: 'Isentos na turma da regra',
                },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Regra não encontrada.' })
  async getRule(@Param('ruleId') ruleId: string) {
    return this.paceAdmin.getRule(ruleId);
  }

  @RequirePermission(StaffArea.PACE)
  @Get('cohorts')
  @ApiOperation({
    operationId: 'listPaceCohorts',
    summary: 'Listar as turmas presentes nos dados de pace',
    description:
      'Datas de início do cursus distintas (apenas deste campus), da mais recente para a mais antiga, com o número de estudantes e a regra activa que cobre cada turma. Serve para escolher a turma ao criar uma regra.',
  })
  @ApiResponse({
    status: 200,
    description: 'Turmas obtidas com sucesso.',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              date: { type: 'string', format: 'date', example: '2025-06-09' },
              students: { type: 'integer', example: 130 },
              activeRule: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string', example: 'Turma 2 – Pace 18' },
                  mode: { type: 'string', enum: ['DRY_RUN', 'ENFORCE'] },
                },
              },
            },
          },
        },
      },
    },
  })
  async listCohorts() {
    return this.paceAdmin.listCohorts();
  }

  @RequirePermission(StaffArea.PACE, AccessLevel.MANAGE)
  @Post('rules')
  @ApiOperation({
    operationId: 'createPaceRule',
    summary: 'Criar regra de pace para uma turma',
    description:
      'A regra é criada em modo de simulação (DRY_RUN): ninguém é suspenso até o staff confirmar o relatório em POST /pace-compliance/rules/:id/enforce.',
  })
  @ApiResponse({
    status: 409,
    description: 'As datas sobrepõem-se a outra regra activa.',
  })
  async createRule(
    @CurrentUser() user: { id: string },
    @Body() dto: CreatePaceRuleDto,
  ) {
    return this.paceAdmin.createRule(dto, user.id);
  }

  @RequirePermission(StaffArea.PACE, AccessLevel.MANAGE)
  @Patch('rules/:ruleId')
  @ApiOperation({
    operationId: 'updatePaceRule',
    summary: 'Alterar ou desactivar uma regra de pace',
    description:
      'Uma regra em vigor (ENFORCE) só pode ser desactivada; para alterar os critérios, passe-a primeiro para simulação. Desactivar levanta as suspensões da regra. Se a regra for gravada mas a reavaliação falhar, a resposta é 200 com enforcement = null (a avaliação automática de hora a hora aplica-a).',
  })
  @ApiResponse({
    status: 409,
    description:
      'A regra está em vigor, as datas sobrepõem-se a outra regra ou já existe uma avaliação do pace em curso; nada foi alterado.',
  })
  async updateRule(
    @CurrentUser() user: { id: string },
    @Param('ruleId') ruleId: string,
    @Body() dto: UpdatePaceRuleDto,
  ) {
    return this.paceAdmin.updateRule(ruleId, dto, user.id);
  }

  @RequirePermission(StaffArea.PACE)
  @Get('rules/:ruleId/preview')
  @ApiOperation({
    operationId: 'previewPaceRule',
    summary: 'Relatório da regra (simulação)',
    description:
      'Mostra, com os dados actuais, quem seria suspenso quando o prazo passar, quem cumpre e quem fica de fora (freeze, blackhole, isento...). expectedSuspensions é o valor a confirmar para activar a regra.',
  })
  async previewRule(@Param('ruleId') ruleId: string) {
    return this.paceAdmin.previewRule(ruleId);
  }

  @RequirePermission(StaffArea.PACE, AccessLevel.MANAGE)
  @Post('rules/:ruleId/enforce')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'enforcePaceRule',
    summary: 'Activar a regra (aplicar suspensões)',
    description:
      'Passa a regra para ENFORCE. É preciso enviar o expectedSuspensions do relatório; se os dados mudaram entretanto, o pedido é recusado para que o relatório seja revisto. Se a regra for gravada mas a reavaliação falhar, a resposta é 200 com enforcement = null (a avaliação automática de hora a hora aplica-a).',
  })
  @ApiResponse({
    status: 200,
    description: 'Regra activada.',
    schema: {
      type: 'object',
      properties: {
        enforcement: { ...enforcementSummarySchema, nullable: true },
      },
    },
  })
  @ApiResponse({
    status: 409,
    description:
      'O número confirmado já não corresponde ao relatório (o corpo traz expectedSuspensions) ou já existe uma avaliação do pace em curso; nada foi alterado.',
  })
  async enforceRule(
    @CurrentUser() user: { id: string },
    @Param('ruleId') ruleId: string,
    @Body() dto: EnforcePaceRuleDto,
  ) {
    return this.paceAdmin.enforceRule(ruleId, dto, user.id);
  }

  @RequirePermission(StaffArea.PACE, AccessLevel.MANAGE)
  @Post('rules/:ruleId/dry-run')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'dryRunPaceRule',
    summary: 'Voltar a regra à simulação',
    description:
      'Levanta todas as suspensões aplicadas por esta regra. Se a regra for gravada mas a reavaliação falhar, a resposta é 200 com enforcement = null (a avaliação automática de hora a hora aplica-a).',
  })
  @ApiResponse({
    status: 409,
    description: 'Já existe uma avaliação do pace em curso; nada foi alterado.',
  })
  async setRuleDryRun(
    @CurrentUser() user: { id: string },
    @Param('ruleId') ruleId: string,
  ) {
    return this.paceAdmin.setRuleDryRun(ruleId, user.id);
  }

  @RequirePermission(StaffArea.PACE, AccessLevel.MANAGE)
  @Post('evaluate')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'evaluatePace',
    summary: 'Reavaliar todos os estudantes agora',
    description:
      'Executa de imediato a avaliação que corre automaticamente a cada hora.',
  })
  @ApiResponse({
    status: 200,
    description: 'Avaliação concluída.',
    schema: enforcementSummarySchema,
  })
  @ApiResponse({
    status: 409,
    description: 'Já existe uma avaliação em curso.',
  })
  async evaluate(@CurrentUser() user: { id: string }) {
    return this.paceAdmin.evaluateAll(user.id);
  }

  /*
   * ============================================================
   * DADOS
   * ============================================================
   */

  @RequirePermission(StaffArea.PACE, AccessLevel.MANAGE)
  @Post('import')
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    operationId: 'importPaceCsv',
    summary: 'Importar o CSV do Student Management Tool',
    description: `Importa o pace exportado no SMT da Intra (Export to CSV). Colunas obrigatórias: ${SMT_CSV_HEADERS.join(', ')}. Se alguma linha tiver erros, nada é importado. Serve para a carga inicial e para corrigir eventuais webhooks perdidos.`,
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Ficheiro CSV exportado do SMT',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Ficheiro inválido; a lista de erros por linha é devolvida.',
  })
  async importCsv(
    @CurrentUser() user: { id: string },
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.paceData.importSmtCsv(file, user.id);
  }

  @RequirePermission(StaffArea.PACE)
  @Get('students')
  @ApiOperation({
    operationId: 'listPaceStudents',
    summary: 'Listar o estado de pace dos estudantes',
  })
  async listStudents(@Query() query: PaceStatusQueryDto) {
    return this.paceAdmin.listStatuses(query);
  }

  @RequirePermission(StaffArea.PACE, AccessLevel.MANAGE)
  @Patch('students/:statusId/exemption')
  @ApiOperation({
    operationId: 'setPaceExemption',
    summary: 'Isentar (ou deixar de isentar) um estudante',
    description:
      'Um estudante isento nunca é suspenso pelo pace. A acção fica registada na auditoria.',
  })
  @ApiResponse({ status: 404, description: 'Estudante não encontrado.' })
  async setExemption(
    @CurrentUser() user: { id: string },
    @Param('statusId') statusId: string,
    @Body() dto: PaceExemptionDto,
  ) {
    return this.paceAdmin.setExemption(statusId, dto, user.id);
  }

  @RequirePermission(StaffArea.PACE)
  @Get('audit')
  @ApiOperation({
    operationId: 'listPaceAudit',
    summary: 'Histórico de suspensões e isenções',
  })
  async listAudit(@Query() query: PaceAuditQueryDto) {
    return this.paceAdmin.listAudit(query);
  }
}
