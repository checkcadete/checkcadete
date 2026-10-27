import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import * as QRCode from 'qrcode';

@Injectable()
export class QrCredentialService {
    constructor(private readonly prisma: PrismaService) { }

    async generateParticipantQr(
        eventId: string,
        participantId: string,
    ): Promise<Buffer> {
        const participant =
            await this.prisma.managedEventParticipant.findFirst({
                where: {
                    id: participantId,
                    managedEventId: eventId,
                },
                select: {
                    qrToken: true,
                },
            });

        if (!participant) {
            throw new NotFoundException(
                'Participante não encontrado neste evento.',
            );
        }

        const payload = JSON.stringify({
            v: 1,
            type: 'MANAGED_EVENT_PARTICIPANT',
            token: participant.qrToken,
        });

        return QRCode.toBuffer(payload, {
            type: 'png',
            width: 500,
            margin: 2,
            errorCorrectionLevel: 'M',
        });
    }
}