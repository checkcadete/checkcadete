// ---------------------------------------------------------------------------
// Identidade visual dos PDFs gerados pela API (42 Luanda · CheckCadete).
//
// É a mesma linguagem dos PDFs do painel de administração
// (checkcadeteadmin/src/lib/reports/pdf-kit.ts): faixa fina roxo/turquesa,
// logótipo 42 Luanda no cabeçalho, chevrons da 42 como marca d'água e rodapé
// "Documento gerado pelo CheckCadete" com a data de emissão e a página.
//
// Fundo branco: as cores ficam nos traços e textos, para poupar tinta.
//
// Uso:
//   const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true });
//   const y = drawPdfHeader(doc, { title, subtitle });  // em cada página
//   ...
//   drawPdfFooters(doc);                                 // antes de doc.end()
// ---------------------------------------------------------------------------

import * as fs from 'fs';
import * as path from 'path';
import { Logger } from '@nestjs/common';

/** Milímetros → pontos (as medidas do design estão em mm, o PDFKit usa pt). */
export const mm = (value: number) => (value * 72) / 25.4;

export const PDF_MARGIN = mm(15);
/** Espaço reservado ao rodapé no fundo de cada página. */
export const PDF_FOOTER_SPACE = mm(17);

/** Paleta da 42 Luanda (a mesma do painel). */
export const PDF_COLORS = {
  ink: '#1B0B3F',
  purple: '#3B1590',
  violet: '#5B21C4',
  /** Acentos (barras, marcadores). Não usar em texto: imprime claro de mais. */
  turquoise: '#14E8C4',
  /** Turquesa legível para texto sobre branco. */
  turquoiseText: '#067A66',
  text: '#2D2A3A',
  muted: '#6E6A80',
  hairline: '#E2DEEC',
  tint: '#F4F0FC',
  cutLine: '#CBC6DA',
} as const;

const LOGO_42_RATIO = 631 / 245;
const LOGO_CHECKCADETE_RATIO = 720 / 99;

interface BrandAssets {
  logo42: Buffer | null;
  logoCheckCadete: Buffer | null;
}

const logger = new Logger('PdfBrand');
let cachedAssets: BrandAssets | null = null;

const readAsset = (file: string): Buffer | null => {
  // As imagens ficam em assets/pdf (copiadas para a imagem Docker de produção).
  const assetPath = path.resolve(process.cwd(), 'assets/pdf', file);
  try {
    return fs.readFileSync(assetPath);
  } catch (error) {
    logger.error(`Logótipo do PDF não encontrado em ${assetPath}`, error);
    return null;
  }
};

/** Logótipos dos PDFs, lidos do disco uma única vez. */
export const loadBrandAssets = (): BrandAssets => {
  if (!cachedAssets) {
    cachedAssets = {
      logo42: readAsset('42-luanda-logo.png'),
      logoCheckCadete: readAsset('checkcadete-logo.png'),
    };
  }
  return cachedAssets;
};

/** Data e hora na hora de Luanda (ex.: "07/11/2026, 14:32"). */
export const formatLuandaDateTime = (date: Date) =>
  new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'Africa/Luanda',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

/**
 * Corta o texto ao que cabe na largura, com reticências. Usa a fonte e o
 * tamanho que estiverem activos no documento.
 */
export const clipToWidth = (
  doc: PDFKit.PDFDocument,
  text: string,
  maxWidth: number,
): string => {
  if (maxWidth <= 0) return '';
  if (doc.widthOfString(text) <= maxWidth) return text;
  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (doc.widthOfString(text.slice(0, mid) + '...') <= maxWidth) low = mid;
    else high = mid - 1;
  }
  return low > 0 ? text.slice(0, low).trimEnd() + '...' : '';
};

/** Texto numa só linha, sem o PDFKit abrir páginas nem mover o cursor. */
export const textLine = (
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  options: { width?: number; align?: 'left' | 'center' | 'right' } = {},
) => {
  const width = options.width;
  const value = width ? clipToWidth(doc, text, width) : text;
  doc.text(value, x, y, {
    width,
    align: options.align ?? 'left',
    lineBreak: false,
  });
};

/**
 * Marca d'água: os dois chevrons da 42 (turquesa e roxo), em vector, no
 * canto inferior direito, quase transparentes. Desenha-se antes do conteúdo.
 */
export const drawPdfWatermark = (doc: PDFKit.PDFDocument) => {
  const W = doc.page.width;
  const H = doc.page.height;
  const size = Math.min(W, H) * 0.62;
  const s = size / 400; // coordenadas do SVG do painel (viewBox 400)
  const x0 = W - size * 0.74;
  const y0 = H - size * 0.86;

  const chevron = (offset: number, color: string) => {
    doc
      .moveTo(x0 + (40 + offset) * s, y0 + 40 * s)
      .lineTo(x0 + (200 + offset) * s, y0 + 200 * s)
      .lineTo(x0 + (40 + offset) * s, y0 + 360 * s)
      .lineWidth(26 * s)
      .lineJoin('miter')
      .lineCap('butt')
      .strokeColor(color)
      .stroke();
  };

  doc.save();
  doc.strokeOpacity(0.07);
  chevron(0, PDF_COLORS.turquoise);
  chevron(120, PDF_COLORS.violet);
  doc.restore();
};

/** Faixa fina no topo, nas duas cores do logótipo CheckCadete. */
const drawTopBand = (doc: PDFKit.PDFDocument) => {
  const W = doc.page.width;
  doc.rect(0, 0, W * 0.7, mm(1.6)).fill(PDF_COLORS.ink);
  doc.rect(W * 0.7, 0, W * 0.3, mm(1.6)).fill(PDF_COLORS.turquoise);
};

const hairline = (
  doc: PDFKit.PDFDocument,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string = PDF_COLORS.hairline,
  width = mm(0.3),
) => {
  doc
    .moveTo(x1, y1)
    .lineTo(x2, y2)
    .lineWidth(width)
    .strokeColor(color)
    .stroke();
};

export interface PdfHeaderOptions {
  title: string;
  subtitle: string;
  /** Sem marca d'água (folhas para recortar). */
  watermark?: boolean;
}

/**
 * Prepara a página actual: marca d'água, faixa, logótipo, título e subtítulo.
 * Devolve o y (pt) onde o conteúdo começa.
 */
export const drawPdfHeader = (
  doc: PDFKit.PDFDocument,
  options: PdfHeaderOptions,
): number => {
  const { logo42 } = loadBrandAssets();
  const right = doc.page.width - PDF_MARGIN;
  if (options.watermark !== false) drawPdfWatermark(doc);
  drawTopBand(doc);

  const logoH = mm(11);
  const logoW = logoH * LOGO_42_RATIO;
  const logoY = mm(9);
  if (logo42) {
    doc.image(logo42, PDF_MARGIN, logoY, { width: logoW, height: logoH });
  } else {
    doc.font('Helvetica-Bold').fontSize(16).fillColor(PDF_COLORS.ink);
    textLine(doc, '42 LUANDA', PDF_MARGIN, logoY + mm(2));
  }

  const textX = PDF_MARGIN + logoW + mm(7);
  hairline(doc, textX - mm(3.5), logoY, textX - mm(3.5), logoY + logoH);

  doc.font('Helvetica-Bold').fontSize(12.5).fillColor(PDF_COLORS.ink);
  textLine(doc, options.title.toUpperCase(), textX, logoY + mm(0.6), {
    width: right - textX,
  });
  doc.font('Helvetica').fontSize(8.5).fillColor(PDF_COLORS.muted);
  textLine(doc, options.subtitle, textX, logoY + mm(7), {
    width: right - textX,
  });

  const ruleY = mm(26);
  hairline(doc, PDF_MARGIN, ruleY, right, ruleY);
  hairline(
    doc,
    PDF_MARGIN,
    ruleY,
    PDF_MARGIN + mm(24),
    ruleY,
    PDF_COLORS.turquoise,
    mm(0.9),
  );
  return mm(35);
};

/**
 * Rodapé de todas as páginas: logótipo CheckCadete, autoria, data de emissão
 * e "Página x de y". O documento tem de ser criado com `bufferPages: true`.
 */
export const drawPdfFooters = (
  doc: PDFKit.PDFDocument,
  options: {
    issuedAt?: Date;
    /** false nos convites: cada página é um documento pessoal. */
    pageNumbers?: boolean;
  } = {},
) => {
  const { logoCheckCadete } = loadBrandAssets();
  const issuedAt = options.issuedAt ?? new Date();
  const issued = formatLuandaDateTime(issuedAt);
  const range = doc.bufferedPageRange();
  const total = range.count;

  for (let index = range.start; index < range.start + total; index++) {
    doc.switchToPage(index);
    const W = doc.page.width;
    const H = doc.page.height;
    const right = W - PDF_MARGIN;
    const lineY = H - mm(12);
    const textY = H - mm(9.2);

    hairline(doc, PDF_MARGIN, lineY, right, lineY);

    let textX = PDF_MARGIN;
    if (logoCheckCadete) {
      const logoH = mm(3.4);
      const logoW = logoH * LOGO_CHECKCADETE_RATIO;
      doc.image(logoCheckCadete, PDF_MARGIN, H - mm(10.2), {
        width: logoW,
        height: logoH,
      });
      textX += logoW + mm(3);
    } else {
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(PDF_COLORS.violet);
      textLine(doc, 'CheckCadete', textX, textY);
      textX += doc.widthOfString('CheckCadete') + mm(3);
    }

    const pageLabel =
      options.pageNumbers === false
        ? ''
        : `Página ${index - range.start + 1} de ${total}`;
    doc.font('Helvetica-Bold').fontSize(7).fillColor(PDF_COLORS.ink);
    const pageLabelW = doc.widthOfString(pageLabel);
    if (pageLabel) textLine(doc, pageLabel, right - pageLabelW, textY);

    doc.font('Helvetica').fontSize(6.5).fillColor(PDF_COLORS.muted);
    const available = right - pageLabelW - mm(4) - textX;
    const footerText =
      [
        `Documento gerado pelo CheckCadete  ·  42 Luanda  ·  Emitido em ${issued}`,
        `Gerado pelo CheckCadete  ·  ${issued}`,
      ].find((candidate) => doc.widthOfString(candidate) <= available) ??
      issued;
    textLine(doc, footerText, textX, textY + mm(0.4), { width: available });
  }
};

/** QR Code com cantos de "mira" roxos — a mesma moldura do painel e da app. */
export const drawPdfQrCode = (
  doc: PDFKit.PDFDocument,
  qr: Buffer,
  x: number,
  y: number,
  size: number,
) => {
  doc.image(qr, x, y, { width: size, height: size });
  const gap = Math.max(mm(1.2), size * 0.035);
  const arm = Math.max(mm(3), size * 0.11);
  const corners: Array<[number, number, number, number]> = [
    [x - gap, y - gap, 1, 1],
    [x + size + gap, y - gap, -1, 1],
    [x - gap, y + size + gap, 1, -1],
    [x + size + gap, y + size + gap, -1, -1],
  ];
  doc.save();
  doc
    .lineWidth(Math.max(mm(0.4), size * 0.01))
    .lineCap('square')
    .strokeColor(PDF_COLORS.violet);
  for (const [cx, cy, dx, dy] of corners) {
    doc
      .moveTo(cx + arm * dx, cy)
      .lineTo(cx, cy)
      .lineTo(cx, cy + arm * dy)
      .stroke();
  }
  doc.restore();
};

/** Etiqueta pequena em maiúsculas (rótulos de campos). */
export const drawPdfLabel = (
  doc: PDFKit.PDFDocument,
  label: string,
  x: number,
  y: number,
  width?: number,
) => {
  doc
    .font('Helvetica-Bold')
    .fontSize(7)
    .fillColor(PDF_COLORS.muted)
    .text(label.toUpperCase(), x, y, {
      width,
      lineBreak: false,
      characterSpacing: 0.6,
    });
};

/** Linha de corte tracejada à volta de uma etiqueta ou cartão. */
export const drawPdfCutBox = (
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
) => {
  doc.save();
  doc
    .roundedRect(x, y, w, h, mm(2))
    .lineWidth(mm(0.25))
    .dash(mm(2), { space: mm(1.5) })
    .strokeColor(PDF_COLORS.cutLine)
    .stroke();
  doc.undash();
  doc.restore();
};

export { hairline as drawPdfHairline };
