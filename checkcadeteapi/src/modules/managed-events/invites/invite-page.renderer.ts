import * as QRCode from 'qrcode';
import {
  PDF_COLORS,
  PDF_FOOTER_SPACE,
  PDF_MARGIN,
  drawPdfHairline,
  drawPdfHeader,
  drawPdfLabel,
  drawPdfQrCode,
  mm,
} from '@/common/pdf/pdf-brand';

export interface InviteEvent {
  name: string;
  type: string;
  location: string;
  date: Date;
  organizer: string;
}

export interface InviteParticipant {
  name: string;
  institution: string | null;
  role: string | null;
  category: string;
  qrToken: string;
}

/** Conteúdo do QR lido no check-in (formato inalterado). */
export const invitePayload = (qrToken: string) =>
  JSON.stringify({
    v: 1,
    type: 'MANAGED_EVENT_PARTICIPANT',
    token: qrToken,
  });

export const inviteQrBuffer = (qrToken: string) =>
  QRCode.toBuffer(invitePayload(qrToken), {
    type: 'png',
    width: 500,
    margin: 2,
    errorCorrectionLevel: 'H',
  });

/** "sexta-feira, 13 de novembro de 2026 às 09:00" na hora de Luanda. */
export const formatInviteDate = (date: Date) =>
  new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Africa/Luanda',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date);

/**
 * Desenha uma página de convite (A4) na página actual do documento.
 *
 * Ordem de leitura: para quem é → para que evento → quando e onde → o QR
 * Code a apresentar, no fundo da página, onde se dobra/recorta com facilidade.
 * Partilhado pelo convite individual e pelo PDF com todos os convites.
 */
export const drawInvitePage = (
  doc: PDFKit.PDFDocument,
  event: InviteEvent,
  participant: InviteParticipant,
  qrBuffer: Buffer,
) => {
  const W = doc.page.width;
  const H = doc.page.height;
  const left = PDF_MARGIN;
  const width = W - PDF_MARGIN * 2;

  let y = drawPdfHeader(doc, {
    title: 'Convite oficial',
    subtitle: `Organização: ${event.organizer}`,
  });

  /* --- Destinatário ------------------------------------------------------ */
  y += mm(8);
  doc
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor(PDF_COLORS.turquoiseText)
    .text('ESTE CONVITE É DESTINADO A', left, y, {
      lineBreak: false,
      characterSpacing: 0.8,
    });
  y += mm(6);

  doc.font('Helvetica-Bold').fontSize(24).fillColor(PDF_COLORS.ink);
  doc.text(participant.name, left, y, {
    width,
    height: mm(22),
    ellipsis: true,
  });
  y +=
    Math.min(doc.heightOfString(participant.name, { width }), mm(22)) + mm(1.5);

  const affiliation = [participant.institution, participant.role]
    .filter((value): value is string => !!value && value.trim() !== '')
    .join('  ·  ');
  if (affiliation) {
    doc.font('Helvetica').fontSize(11).fillColor(PDF_COLORS.muted);
    doc.text(affiliation, left, y, { width, height: mm(10), ellipsis: true });
    y += Math.min(doc.heightOfString(affiliation, { width }), mm(10));
  }

  /* --- Evento ------------------------------------------------------------ */
  y += mm(8);
  drawPdfHairline(doc, left, y, left + width, y);
  y += mm(8);
  drawPdfLabel(doc, 'Para participar em', left, y);
  y += mm(5.5);

  doc.font('Helvetica-Bold').fontSize(20).fillColor(PDF_COLORS.ink);
  doc.text(event.name, left, y, { width, height: mm(26), ellipsis: true });
  y += Math.min(doc.heightOfString(event.name, { width }), mm(26)) + mm(2.5);
  doc.rect(left, y, mm(16), mm(1.2)).fill(PDF_COLORS.turquoise);
  y += mm(9);

  /* --- Detalhes (grelha 2 × 2) ------------------------------------------- */
  const gap = mm(6);
  const cellW = (width - gap) / 2;
  const cellH = mm(17);
  const cells: Array<[string, string]> = [
    ['Data e hora', formatInviteDate(event.date)],
    ['Local', event.location],
    ['Tipo de evento', event.type],
    ['Participa como', participant.category],
  ];
  cells.forEach(([label, value], index) => {
    const cx = left + (index % 2) * (cellW + gap);
    const cy = y + Math.floor(index / 2) * (cellH + mm(4));
    doc.rect(cx, cy, mm(1), cellH).fill(PDF_COLORS.turquoise);
    drawPdfLabel(doc, label, cx + mm(4), cy + mm(1));
    doc.font('Helvetica-Bold').fontSize(11).fillColor(PDF_COLORS.ink);
    doc.text(value || '—', cx + mm(4), cy + mm(5.5), {
      width: cellW - mm(5),
      height: mm(11),
      ellipsis: true,
    });
  });

  /* --- QR Code ----------------------------------------------------------- */
  const panelH = mm(66);
  const panelY = H - PDF_FOOTER_SPACE - mm(6) - panelH;
  doc
    .roundedRect(left, panelY, width, panelH, mm(2))
    .lineWidth(mm(0.3))
    .strokeColor(PDF_COLORS.hairline)
    .stroke();
  doc
    .rect(left, panelY + mm(8), mm(1), panelH - mm(16))
    .fill(PDF_COLORS.turquoise);

  const qrSize = mm(50);
  const qrX = left + width - mm(8) - qrSize;
  const qrY = panelY + (panelH - qrSize) / 2;
  drawPdfQrCode(doc, qrBuffer, qrX, qrY, qrSize);

  const textX = left + mm(9);
  const textW = qrX - mm(10) - textX;
  doc.font('Helvetica-Bold').fontSize(14).fillColor(PDF_COLORS.ink);
  doc.text('Apresente este QR Code', textX, panelY + mm(12), { width: textW });
  doc.font('Helvetica').fontSize(10).fillColor(PDF_COLORS.text);
  doc.text(
    'à entrada do evento para fazer o check-in.',
    textX,
    panelY + mm(20),
    {
      width: textW,
    },
  );
  doc.font('Helvetica').fontSize(8.5).fillColor(PDF_COLORS.muted);
  doc.text(
    'Pode mostrar o convite no telemóvel ou impresso. O código é lido uma vez por participante.',
    textX,
    panelY + mm(30),
    { width: textW, lineGap: 1.5 },
  );
  doc
    .font('Helvetica-Bold')
    .fontSize(7.5)
    .fillColor(PDF_COLORS.turquoiseText)
    .text(
      'CONVITE PESSOAL E INTRANSMISSÍVEL',
      textX,
      panelY + panelH - mm(14),
      {
        width: textW,
        lineBreak: false,
        characterSpacing: 0.6,
      },
    );
};
