import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../database/prisma.service';
import { drawPdfFooters } from '@/common/pdf/pdf-brand';
import { drawInvitePage, inviteQrBuffer } from './invite-page.renderer';

@Injectable()
export class InvitePdfService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(eventId: string, participantId: string): Promise<Buffer> {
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

    const event = participant.managedEvent;
    const qrBuffer = await inviteQrBuffer(participant.qrToken);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        bufferPages: true,
        info: {
          Title: `Convite - ${event.name}`,
          Author: '42 Luanda',
          Subject: 'Convite de participação',
          Creator: 'CheckCadete',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      drawInvitePage(doc, event, participant, qrBuffer);
      drawPdfFooters(doc, { pageNumbers: false });
      doc.end();
    });
  }
}
