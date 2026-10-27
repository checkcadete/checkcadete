import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import { PrismaService } from '@/modules/database/prisma.service';
import * as path from 'path'; // Importa o módulo 'path' do Node.js para manipulação de caminhos de ficheiros
import * as fs from 'fs';

@Injectable()
export class InviteBulkPdfService {
    constructor(private readonly prisma: PrismaService) { }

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

        const doc = new PDFDocument({
            size: 'A4',
            margin: 0,
            autoFirstPage: false,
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

        doc.end();

        return finished;
    }

    private async addInvitationPage(
        doc: PDFKit.PDFDocument,
        event: {
            name: string;
            type: string;
            location: string;
            date: Date;
            organizer: string;
        },
        participant: {
            id: string;
            name: string;
            email: string | null;
            institution: string | null;
            role: string | null;
            category: string;
            qrToken: string;
        },
    ): Promise<void> {
        doc.addPage({
            size: 'A4',
            margin: 0,
        });

        const pageWidth = 595.28;
        const pageHeight = 841.89;

        const qrPayload = JSON.stringify({
            v: 1,
            type: 'MANAGED_EVENT_PARTICIPANT',
            token: participant.qrToken,
        });

        const qrBuffer = await QRCode.toBuffer(qrPayload, {
            type: 'png',
            width: 500,
            margin: 2,
            errorCorrectionLevel: 'H',
        });

        /*
         * FUNDO
         */

        doc
            .rect(0, 0, pageWidth, pageHeight)
            .fill('#F7F8FA');

        /*
         * HEADER
         */

        doc
            .rect(0, 0, pageWidth, 100)
            .fill('#111827');

        // detalhe visual
        doc
            .rect(0, 100, pageWidth, 5)
            .fill('#F5C542');

        /*
         * IDENTIDADE DA ESCOLA
         */

        try {
            // Caminho para o ficheiro de imagem (ajusta conforme a tua estrutura de pastas)
            // Use path.resolve para garantir que o caminho seja absoluto
            // cwd() retorna o diretório de trabalho actual do processo Node.js, que é geralmente a raiz do projeto.
            const logoPath = path.resolve(process.cwd(), 'assets/logo_42_luanda_white.png');

            // Diagnóstico rápido no terminal
            if (!fs.existsSync(logoPath)) {
                throw new Error(`O ficheiro não existe no caminho: ${logoPath}`);
            }
            const stats = fs.statSync(logoPath);
            console.log(`Imagem encontrada. Tamanho: ${stats.size} bytes.`);

            // LER COMO BUFFER
            const logoBuffer = fs.readFileSync(logoPath);

            doc.image(logoBuffer, 44, 10, {
                width: 120, // Ajusta a largura do teu logótipo (a altura será proporcional)
            });
        } catch (imageError) {

            console.error('Erro ao carregar a imagem do logótipo:', imageError);

            // Fallback de segurança: Caso a imagem falhe ao carregar, desenha o texto para o PDF não quebrar
            doc
                .font('Helvetica-Bold')
                .fontSize(24)
                .fillColor('#FFFFFF')
                .text(
                    '42 LUANDA',
                    48,
                    38,
                );
        }

        doc
            .font('Helvetica')
            .fontSize(10)
            .fillColor('#D1D5DB')
            .text(
                'ESCOLA · COMUNIDADE · INOVAÇÃO',
                49,
                69,
            );

        /*
         * ORGANIZAÇÃO
         */

        doc
            .font('Helvetica-Bold')
            .fontSize(11)
            .fillColor('#F5C542')
            .text(
                'ORGANIZAÇÃO',
                385,
                38,
                {
                    width: 160,
                    align: 'right',
                },
            );

        doc
            .font('Helvetica-Bold')
            .fontSize(18)
            .fillColor('#FFFFFF')
            .text(
                event.organizer,
                330,
                58,
                {
                    width: 215,
                    align: 'right',
                },
            );

        /*
         * TÍTULO
         */

        doc
            .font('Helvetica')
            .fontSize(11)
            .fillColor('#6B7280')
            .text(
                'CONVITE OFICIAL',
                48,
                190,
            );

        doc
            .font('Helvetica-Bold')
            .fontSize(30)
            .fillColor('#111827')
            .text(
                event.name,
                48,
                218,
                {
                    width: 500,
                },
            );

        /*
         * LINHA DECORATIVA
         */

        doc
            .rect(48, 300, 55, 5)
            .fill('#F5C542');

        /*
         * PARTICIPANTE
         */

        doc
            .font('Helvetica')
            .fontSize(10)
            .fillColor('#6B7280')
            .text(
                'ESTE CONVITE É DESTINADO A',
                48,
                340,
            );

        doc
            .font('Helvetica-Bold')
            .fontSize(22)
            .fillColor('#111827')
            .text(
                participant.name,
                48,
                360,
            );

        if (participant.institution) {

            doc
                .font('Helvetica')
                .fontSize(10)
                .fillColor('#6B7280')
                .text(
                    "INSTITUIÇÃO:",
                    48,
                    392,
                );

            doc
                .font('Helvetica')
                .fontSize(10)
                .fillColor('#111827')
                .text(
                    participant.institution,
                    150,
                    392,
                );
        }

        if (participant.role) {

            doc
                .font('Helvetica')
                .fontSize(10)
                .fillColor('#6B7280')
                .text(
                    "FUNÇÃO/CARGO:",
                    48,
                    412,
                );

            doc
                .font('Helvetica')
                .fontSize(10)
                .fillColor('#111827')
                .text(
                    participant.role,
                    150,
                    412,
                );
        }

        /*
         * INFORMAÇÕES DO EVENTO
         */

        const infoY = 455;

        this.drawInfo(
            doc,
            'DATA',
            this.formatDate(event.date),
            48,
            infoY,
        );

        this.drawInfo(
            doc,
            'LOCAL',
            event.location,
            48,
            infoY + 62,
        );

        this.drawInfo(
            doc,
            'TIPO',
            event.type,
            310,
            infoY,
        );

        this.drawInfo(
            doc,
            'ORGANIZAÇÃO',
            event.organizer,
            310,
            infoY + 62,
        );

        /*
         * QR CODE
         */

        const qrX = 410;
        const qrY = 625;
        const qrSize = 125;

        doc
            .roundedRect(
                qrX - 15,
                qrY - 15,
                qrSize + 30,
                qrSize + 30,
                12,
            )
            .fill('#FFFFFF');

        doc.image(
            qrBuffer,
            qrX,
            qrY,
            {
                width: qrSize,
                height: qrSize,
            },
        );

        doc
            .font('Helvetica-Bold')
            .fontSize(9)
            .fillColor('#111827')
            .text(
                'APRESENTE ESTE QR CODE',
                qrX - 15,
                qrY + qrSize + 25,
                {
                    width: qrSize + 30,
                    align: 'center',
                },
            );

        doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#6B7280')
            .text(
                'para realizar o check-in',
                qrX - 15,
                qrY + qrSize + 40,
                {
                    width: qrSize + 30,
                    align: 'center',
                },
            );

        /*
         * RODAPÉ
         */

        doc
            .rect(0, 790, pageWidth, 51)
            .fill('#111827');

        doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#D1D5DB')
            .text(
                'Convite pessoal · Apresente este documento em formato digital ou impresso.',
                48,
                811,
            );
    }

    private drawInfo(
        doc: PDFKit.PDFDocument,
        label: string,
        value: string,
        x: number,
        y: number,
    ) {
        doc
            .font('Helvetica-Bold')
            .fontSize(8)
            .fillColor('#9CA3AF')
            .text(label, x, y);

        doc
            .font('Helvetica-Bold')
            .fontSize(12)
            .fillColor('#111827')
            .text(value, x, y + 16, {
                width: 220,
            });
    }

    private formatDate(date: Date) {
        return new Intl.DateTimeFormat(
            'pt-AO',
            {
                dateStyle: 'full',
                timeStyle: 'short',
            },
        ).format(date);
    }
}