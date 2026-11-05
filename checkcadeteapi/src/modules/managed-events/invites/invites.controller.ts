import {
  Controller,
  Get,
  Param,
  Res,
  Post,
  Body,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBody,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import type { Response } from 'express';
import { AccessLevel, StaffArea } from '../../../../generated/prisma/enums';

import { RequirePermission } from '../../access/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../../jwt/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { InvitePdfService } from './invite-pdf.service';

import { SendInviteDto } from './dto/send-invite.dto';
import { InviteEmailService } from './email/invite-email.service';
import { InviteBulkPdfService } from './invite-bulk-pdf.service';

@ApiTags('Eventos Geridos - Convites')
@Controller('managed-events/:eventId/invites')
@UseGuards(JwtAuthGuard, RolesGuard) // Sem os guards o @Roles não é aplicado e os endpoints ficavam públicos.
@ApiCookieAuth('accessTokenCookie')
@ApiUnauthorizedResponse({
  description: 'Utilizador não autenticado.',
})
@ApiForbiddenResponse({
  description: 'Sem permissão para a área de eventos geridos.',
})
export class InvitesController {
  constructor(
    private readonly invitePdfService: InvitePdfService,
    private readonly inviteBulkPdfService: InviteBulkPdfService,
    private readonly inviteEmailService: InviteEmailService,
  ) {}

  @Get(':participantId/pdf')
  @RequirePermission(StaffArea.MANAGED_EVENTS)
  @ApiOperation({
    operationId: 'generateInvitePdf',
    summary: 'Gerar PDF do convite de participação de um participante.',
    description: `Este endpoint gera um PDF contendo o convite de participação de um participante em um evento gerido, incluindo o QR Code para registro de presença.
            
            ┌──────────────────────────────────────────────┐
            │                                              │
            │  42 LUANDA                     ORGANIZAÇÃO   │
            │  ESCOLA · COMUNIDADE · INOVAÇÃO     UNITEL   │
            │══════════════════════════════════════════════│
            │                                              │
            │  CONVITE OFICIAL                             │
            │                                              │
            │  Hackathon de Inteligência Artificial        │
            │  ━━━━━                                       │
            │                                              │
            │  ESTE CONVITE É DESTINADO A                  │
            │                                              │
            │  ANTÓNIO TECA                                │
            │  42 Luanda                                   │
            │                                              │
            │  DATA                         TIPO           │
            │  15 de outubro...             HACKATHON      │
            │                                              │
            │  LOCAL                        ORGANIZAÇÃO    │
            │  Auditório Principal          UNITEL         │
            │                                              │
            │                              ┌───────────┐   │
            │                              │           │   │
            │                              │    QR     │   │
            │                              │           │   │
            │                              └───────────┘   │
            │                              APRESENTE...    │
            │                                              │
            ├──────────────────────────────────────────────┤
            │ Convite pessoal · Digital ou impresso        │
            └──────────────────────────────────────────────┘
            `,
  })
  @ApiParam({
    name: 'eventId',
    example: 'cm9wYW5pY2F0aW9uLWV2ZW50LWFwcA==',
    description: 'ID do evento gerido.',
    required: true,
  })
  @ApiParam({
    name: 'participantId',
    example: 'cm9wYW5pY2F0aW9uLWV2ZW50LWFwcA==',
    description: 'ID do participante.',
    required: true,
  })
  @ApiProduces('application/pdf')
  @ApiResponse({
    status: 200,
    description: 'PDF do convite gerado com sucesso.',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Participante não encontrado neste evento.',
  })
  async generatePdf(
    @Param('eventId') eventId: string,
    @Param('participantId') participantId: string,
    @Res() response: Response,
  ) {
    const pdf = await this.invitePdfService.generate(eventId, participantId);

    // Configura os cabeçalhos da resposta para indicar que o conteúdo é um PDF e que deve ser exibido inline no navegador.
    // inline; filename="convite-${participantId}.pdf" indica que o PDF deve ser exibido no navegador em vez de ser baixado como um arquivo.
    // atachment; filename="convite-${participantId}.pdf" indicaria que o PDF deve ser baixado como um arquivo.
    response.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="convite-${participantId}.pdf"`,
      'Content-Length': pdf.length,
      'Cache-Control': 'no-store',
    });

    response.send(pdf);
  }

  @Post(':participantId/email')
  @RequirePermission(StaffArea.MANAGED_EVENTS, AccessLevel.MANAGE)
  @ApiOperation({
    operationId: 'sendInviteEmail',
    summary:
      'Enviar convite de participação por email para um participante (ainda não disponível).',
    description: `**Ainda não disponível:** não existe nenhum fornecedor de email configurado, pelo que este endpoint responde sempre 503 e NÃO marca o convite como enviado (\`emailInviteSentAt\` mantém-se inalterado). Quando um fornecedor for configurado (implementação de \`InviteMailer\` registada com o token \`INVITE_MAILER\`), o endpoint passa a enviar o convite.

            Também não existe envio por WhatsApp: o campo \`whatsappInviteSentAt\` existe no modelo mas não é preenchido por nenhum endpoint.

            Quando ativo, envia o convite de participação de um participante em um evento gerido por email, incluindo o PDF do convite e o QR Code para registro de presença.
            
            ┌──────────────────────────────────────────────┐
            │                                              │
            │  42 LUANDA                     ORGANIZAÇÃO   │
            │  ESCOLA · COMUNIDADE · INOVAÇÃO     UNITEL   │
            │══════════════════════════════════════════════│
            │                                              │
            │  CONVITE OFICIAL                             │
            │                                              │
            │  Hackathon de Inteligência Artificial        │
            │  ━━━━━                                       │
            │                                              │
            │  ESTE CONVITE É DESTINADO A                  │
            │                                              │
            │  ANTÓNIO TECA                                │
            │  42 Luanda                                   │
            │                                              │
            │  DATA                         TIPO           │
            │  15 de outubro...             HACKATHON      │
            │                                              │
            │  LOCAL                        ORGANIZAÇÃO    │
            │  Auditório Principal          UNITEL         │
            │                                              │
            │                              ┌───────────┐   │
            │                              │           │   │
            │                              │    QR     │   │
            │                              │           │   │
            │                              └───────────┘   │
            │                              APRESENTE...    │
            │                                              │
            ├──────────────────────────────────────────────┤
            │ Convite pessoal · Digital ou impresso        │
            └──────────────────────────────────────────────┘
            `,
  })
  @ApiParam({
    name: 'eventId',
    example: 'cm9wYW5pY2F0aW9uLWV2ZW50LWFwcA==',
    description: 'ID do evento gerido.',
    required: true,
  })
  @ApiParam({
    name: 'participantId',
    example: 'cm9wYW5pY2F0aW9uLWV2ZW50LWFwcA==',
    description: 'ID do participante.',
    required: true,
  })
  @ApiBody({ type: SendInviteDto, required: false })
  @ApiResponse({
    status: 201,
    description:
      'Convite enviado por email com sucesso (apenas quando existir um fornecedor de email configurado).',
  })
  @ApiResponse({
    status: 404,
    description: 'Participante não encontrado neste evento.',
  })
  @ApiResponse({
    status: 409,
    description: 'O participante não possui um endereço de email.',
  })
  @ApiResponse({
    status: 503,
    description: 'O envio de convites por email ainda não está configurado.',
  })
  async sendEmail(
    @Param('eventId') eventId: string,
    @Param('participantId') participantId: string,
    @Body() dto: SendInviteDto,
  ) {
    return this.inviteEmailService.send(eventId, participantId, dto);
  }

  @Get('/pdf')
  @RequirePermission(StaffArea.MANAGED_EVENTS)
  @ApiOperation({
    operationId: 'generateAllInvitationsPdf',
    summary: 'Gerar PDF com todos os convites do evento',
    description: `Este endpoint gera um PDF contendo todos os convites de participação dos participantes de um evento gerido, incluindo os QR Codes para registro de presença.
            
            ┌──────────────────────────────────────────────┐
            │                                              │
            │  42 LUANDA                     ORGANIZAÇÃO   │
            │  ESCOLA · COMUNIDADE · INOVAÇÃO     UNITEL   │
            │══════════════════════════════════════════════│
            │                                              │
            │  CONVITE OFICIAL                             │
            │                                              │
            │  Hackathon de Inteligência Artificial        │
            │  ━━━━━                                       │
            │                                              │
            │  ESTE CONVITE É DESTINADO A                  │
            │                                              │
            │  ANTÓNIO TECA                                │
            │  42 Luanda                                   │
            │                                              │
            │  DATA                         TIPO           │
            │  15 de outubro...             HACKATHON      │
            │                                              │
            │  LOCAL                        ORGANIZAÇÃO    │
            │  Auditório Principal          UNITEL         │
            │                                              │
            │                              ┌───────────┐   │
            │                              │           │   │
            │                              │    QR     │   │
            │                              │           │   │
            │                              └───────────┘   │
            │                              APRESENTE...    │
            │                                              │
            ├──────────────────────────────────────────────┤
            │ Convite pessoal · Digital ou impresso        │
            └──────────────────────────────────────────────┘`,
  })
  @ApiProduces('application/pdf')
  @ApiResponse({
    status: 200,
    description: 'PDF com todos os convites gerado com sucesso.',
    content: {
      'application/pdf': {
        schema: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Evento não encontrado.',
  })
  @ApiResponse({
    status: 409,
    description:
      'O evento ainda não tem participantes, pelo que não há convites para gerar.',
  })
  @ApiParam({
    name: 'eventId',
    example: 'cm9wYW5pY2F0aW9uLWV2ZW50LWFwcA==',
    description: 'ID do evento gerido.',
    required: true,
  })
  async generateAllInvitations(
    @Param('eventId') eventId: string,
    @Res() response: Response,
  ): Promise<void> {
    const pdf = await this.inviteBulkPdfService.generate(eventId);

    response.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="convites-${eventId}.pdf"`,
      'Content-Length': pdf.length.toString(),
      'Cache-Control': 'no-store',
    });

    response.end(pdf);
  }
}
