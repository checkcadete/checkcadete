import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { InvitePdfService } from '../invite-pdf.service';
import { SendInviteDto } from '../dto/send-invite.dto';

@Injectable()
export class InviteEmailService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly invitePdfService: InvitePdfService,
    ) { }

    async send(
        eventId: string,
        participantId: string,
        dto: SendInviteDto,
    ) {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    id: participantId,
                    managedEventId: eventId,
                },
                include: {
                    managedEvent: true,
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'Participante não encontrado neste evento.',
            );
        }

        if (!participant.email) {
            throw new ConflictException(
                'O participante não possui um endereço de email.',
            );
        }

        const pdf =
            await this.invitePdfService.generate(
                eventId,
                participantId,
            );

        /*
         * Aqui entra o teu provider de email.
         *
         * Exemplo:
         *
         * await this.emailService.send(...)
         */

        await this.prisma.managedEventParticipant.update({
            where: {
                id: participant.id,
            },
            data: {
                emailInviteSentAt: new Date(),
            },
        });

        return {
            message: 'Convite enviado por email com sucesso.',
            participant: {
                id: participant.id,
                name: participant.name,
                email: participant.email,
            },
            sentAt: new Date(),
        };
    }
}