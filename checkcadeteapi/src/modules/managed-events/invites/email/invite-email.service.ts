import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { InvitePdfService } from '../invite-pdf.service';
import { SendInviteDto } from '../dto/send-invite.dto';
import { INVITE_MAILER, type InviteMailer } from './invite-mailer';

export const INVITE_EMAIL_NOT_CONFIGURED_MESSAGE =
  'O envio de convites por email ainda não está configurado.';

@Injectable()
export class InviteEmailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitePdfService: InvitePdfService,
    @Inject(INVITE_MAILER)
    private readonly mailer: InviteMailer,
  ) {}

  async send(eventId: string, participantId: string, dto: SendInviteDto) {
    // Sem fornecedor de email não se envia nada — e, sobretudo,
    // não se marca o convite como enviado.
    if (!this.mailer.isConfigured()) {
      throw new ServiceUnavailableException(
        INVITE_EMAIL_NOT_CONFIGURED_MESSAGE,
      );
    }

    const participant = await this.prisma.managedEventParticipant.findFirst({
      where: {
        id: participantId,
        managedEventId: eventId,
      },
      include: {
        managedEvent: true,
      },
    });

    if (!participant) {
      throw new NotFoundException('Participante não encontrado neste evento.');
    }

    if (!participant.email) {
      throw new ConflictException(
        'O participante não possui um endereço de email.',
      );
    }

    const pdf = await this.invitePdfService.generate(eventId, participantId);

    await this.mailer.send({
      to: participant.email,
      recipientName: participant.name,
      eventName: participant.managedEvent.name,
      message: dto.message,
      attachment: {
        filename: `convite-${participant.id}.pdf`,
        content: pdf,
        contentType: 'application/pdf',
      },
    });

    // Só depois de o fornecedor confirmar o envio.
    const sentAt = new Date();

    await this.prisma.managedEventParticipant.update({
      where: {
        id: participant.id,
      },
      data: {
        emailInviteSentAt: sentAt,
      },
    });

    return {
      message: 'Convite enviado por email com sucesso.',
      participant: {
        id: participant.id,
        name: participant.name,
        email: participant.email,
      },
      sentAt,
    };
  }
}
