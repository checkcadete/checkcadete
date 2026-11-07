import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '@/modules/database/prisma.service';
import { drawPdfFooters } from '@/common/pdf/pdf-brand';
import {
  drawInvitePage,
  inviteQrBuffer,
  type InviteEvent,
  type InviteParticipant,
} from './invite-page.renderer';

@Injectable()
export class InviteBulkPdfService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(eventId: string): Promise<Buffer> {
    const event = await this.prisma.managedEvent.findUnique({
      where: { id: eventId },
      include: {
        participants: {
          orderBy: {
            name: 'asc',
          },
          select: {
            id: true,
            name: true,
            email: true,
            institution: true,
            role: true,
            category: true,
            qrToken: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException('Evento não encontrado.');
    }

    // Sem participantes o PDFKit geraria um documento sem páginas (inválido).
    if (event.participants.length === 0) {
      throw new ConflictException(
        'O evento ainda não tem participantes, pelo que não há convites para gerar.',
      );
    }

    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      autoFirstPage: false,
      bufferPages: true,
      info: {
        Title: `Convites - ${event.name}`,
        Author: '42 Luanda',
        Subject: 'Convites de participação',
        Creator: 'CheckCadete',
      },
    });

    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => {
      chunks.push(chunk);
    });

    const finished = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });

      doc.on('error', reject);
    });

    for (const participant of event.participants) {
      await this.addInvitationPage(doc, event, participant);
    }

    drawPdfFooters(doc, { pageNumbers: false });
    doc.end();

    return finished;
  }

  private async addInvitationPage(
    doc: PDFKit.PDFDocument,
    event: InviteEvent,
    participant: InviteParticipant,
  ): Promise<void> {
    const qrBuffer = await inviteQrBuffer(participant.qrToken);
    doc.addPage({ size: 'A4', margin: 0 });
    drawInvitePage(doc, event, participant, qrBuffer);
  }
}
