// ---------------------------------------------------------------------------
// Identidade visual dos PDFs do backoffice (42 Luanda · CheckCadete).
//
// Todos os documentos partilham a mesma cara:
//   - faixa fina roxo/turquesa no topo (as cores do logótipo CheckCadete);
//   - cabeçalho com o logótipo 42 Luanda, título e subtítulo;
//   - marca d'água vectorial com os chevrons da 42 (os mesmos do painel);
//   - rodapé "Documento gerado pelo CheckCadete", data de emissão e página.
//
// O fundo é branco e as cores ficam nos traços e nos textos, para gastar
// pouca tinta na impressão. As medidas vêm do tamanho da página, por isso
// o mesmo kit serve A4 vertical, A4 horizontal e A5.
//
// Fluxo de um documento:
//   const brand = await loadPdfBrand();
//   const redrawHeader = () => drawPdfHeader(pdf, brand, título, subtítulo);
//   let y = redrawHeader();            // também em cada página nova
//   ...conteúdo...
//   savePdf(pdf, brand, "ficheiro.pdf"); // escreve os rodapés e descarrega
//
// A app dos cadetes tem uma cópia deste ficheiro (checkcadeteapp/src/lib/pdfBrand.ts)
// e a API a versão PDFKit (checkcadeteapi/src/common/pdf/pdf-brand.ts). Mudanças de
// design devem ser feitas nos três, para os documentos continuarem iguais.
// ---------------------------------------------------------------------------

import type { jsPDF } from "jspdf";

export const PDF_PAGE_WIDTH = 210;
export const PDF_PAGE_HEIGHT = 297;
export const PDF_MARGIN = 15;
export const PDF_TABLE_WIDTH = PDF_PAGE_WIDTH - PDF_MARGIN * 2;

/** Altura reservada ao rodapé: o conteúdo nunca desce abaixo de `pageHeight - isto`. */
export const PDF_FOOTER_SPACE = 17;

type Rgb = [number, number, number];

/** Paleta da 42 Luanda (src/assets/styles/colors.css). */
export const PDF_COLORS = {
  /** #1B0B3F — títulos e valores. */
  ink: [27, 11, 63] as Rgb,
  /** #3B1590 */
  purple: [59, 21, 144] as Rgb,
  /** #5B21C4 — chevron da marca d'água e linhas de destaque. */
  violet: [91, 33, 196] as Rgb,
  /** #14E8C4 — acentos (barras, marcadores). Não usar em texto: imprime claro de mais. */
  turquoise: [20, 232, 196] as Rgb,
  /** #067A66 — turquesa legível para texto sobre branco. */
  turquoiseText: [6, 122, 102] as Rgb,
  text: [45, 42, 58] as Rgb,
  muted: [110, 106, 128] as Rgb,
  hairline: [226, 222, 236] as Rgb,
  /** Lavanda muito clara para cabeçalhos de tabela (quase não gasta tinta). */
  tint: [244, 240, 252] as Rgb,
  zebra: [251, 250, 254] as Rgb,
  white: [255, 255, 255] as Rgb,
};

/** Logótipos já convertidos em data URL para o jsPDF. */
export interface PdfBrand {
  logo42: string;
  /** null se não carregar: o rodapé escreve o nome em texto. */
  logoCheckCadete: string | null;
}

// Logótipos aparados (sem margens brancas) próprios para os PDFs.
const LOGO_42_SRC = "/pdf/42-luanda-logo.png";
const LOGO_42_RATIO = 631 / 245;
const LOGO_CHECKCADETE_SRC = "/pdf/checkcadete-logo.png";
const LOGO_CHECKCADETE_RATIO = 720 / 99;

const fill = (pdf: jsPDF, c: Rgb) => pdf.setFillColor(c[0], c[1], c[2]);
const stroke = (pdf: jsPDF, c: Rgb) => pdf.setDrawColor(c[0], c[1], c[2]);
const ink = (pdf: jsPDF, c: Rgb) => pdf.setTextColor(c[0], c[1], c[2]);

const pageWidth = (pdf: jsPDF) => pdf.internal.pageSize.getWidth();
const pageHeight = (pdf: jsPDF) => pdf.internal.pageSize.getHeight();
/** Largura útil da página actual (entre margens). */
export const pdfContentWidth = (pdf: jsPDF) => pageWidth(pdf) - PDF_MARGIN * 2;
/** Último y onde o conteúdo pode ir antes do rodapé. */
export const pdfContentBottom = (pdf: jsPDF) => pageHeight(pdf) - PDF_FOOTER_SPACE;

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

const loadImageAsDataUrl = (src: string) =>
  new Promise<string>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d")?.drawImage(image, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => reject(new Error(`Não foi possível carregar ${src}.`));
    image.src = src;
  });

let brandPromise: Promise<PdfBrand> | null = null;

/** Carrega (uma vez por sessão) os logótipos usados em todos os PDFs. */
export const loadPdfBrand = (): Promise<PdfBrand> => {
  if (!brandPromise) {
    brandPromise = Promise.all([
      loadImageAsDataUrl(LOGO_42_SRC),
      loadImageAsDataUrl(LOGO_CHECKCADETE_SRC).catch(() => null),
    ])
      .then(([logo42, logoCheckCadete]) => ({ logo42, logoCheckCadete }))
      .catch((error) => {
        brandPromise = null;
        console.error(error);
        throw new Error("Não foi possível carregar o logótipo 42 Luanda.");
      });
  }
  return brandPromise;
};

/** Data e hora de emissão, sempre na hora de Luanda. */
export const formatPdfIssuedAt = (date = new Date()) =>
  date.toLocaleString("pt-PT", {
    timeZone: "Africa/Luanda",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Corta o texto ao que cabe na largura dada, com reticências.
 *
 * As linhas da tabela têm altura fixa: deixar o `jsPDF` quebrar uma célula
 * longa em duas linhas escrevia a segunda por cima da linha seguinte. Mais
 * vale truncar — quem precisa do valor inteiro exporta o CSV.
 */
export const clipToWidth = (pdf: jsPDF, text: string, maxWidth: number): string => {
  if (maxWidth <= 0) return "";
  if (pdf.getTextWidth(text) <= maxWidth) return text;
  const reticencias = "...";
  let baixo = 0;
  let cima = text.length;
  while (baixo < cima) {
    const meio = Math.ceil((baixo + cima) / 2);
    if (pdf.getTextWidth(text.slice(0, meio) + reticencias) <= maxWidth) baixo = meio;
    else cima = meio - 1;
  }
  return baixo > 0 ? text.slice(0, baixo).trimEnd() + reticencias : "";
};

const withOpacity = (pdf: jsPDF, opacity: number, paint: () => void) => {
  // GState é um construtor no runtime do jsPDF; os tipos só o declaram como método.
  const GState = (pdf as unknown as { GState?: new (p: Record<string, number>) => unknown }).GState;
  if (!GState) return paint();
  pdf.saveGraphicsState();
  pdf.setGState(new GState({ opacity, "stroke-opacity": opacity }));
  paint();
  pdf.restoreGraphicsState();
};

/**
 * Marca d'água: os dois chevrons da 42 (turquesa e roxo) do painel, em
 * vector — nítidos a qualquer tamanho e sem pesar no ficheiro. Ficam no
 * canto inferior direito, a sangrar para fora da página, quase transparentes.
 * Desenha-se antes do conteúdo, que fica sempre por cima.
 */
export const drawPdfWatermark = (pdf: jsPDF) => {
  const W = pageWidth(pdf);
  const H = pageHeight(pdf);
  const size = Math.min(W, H) * 0.62;
  const s = size / 400; // as coordenadas são as do SVG do painel (viewBox 400)
  const x0 = W - size * 0.74;
  const y0 = H - size * 0.86;
  const chevron = (offset: number, color: Rgb) => {
    stroke(pdf, color);
    pdf.setLineWidth(26 * s);
    pdf.setLineJoin("miter");
    pdf.setLineCap("butt");
    pdf.lines(
      [
        [160 * s, 160 * s],
        [-160 * s, 160 * s],
      ],
      x0 + (40 + offset) * s,
      y0 + 40 * s,
      [1, 1],
      "S",
      false,
    );
  };
  withOpacity(pdf, 0.07, () => {
    chevron(0, PDF_COLORS.turquoise);
    chevron(120, PDF_COLORS.violet);
  });
  pdf.setLineJoin("miter");
  pdf.setLineWidth(0.2);
};

/** Faixa fina no topo da página, nas duas cores do logótipo CheckCadete. */
const drawTopBand = (pdf: jsPDF) => {
  const W = pageWidth(pdf);
  fill(pdf, PDF_COLORS.ink);
  pdf.rect(0, 0, W * 0.7, 1.6, "F");
  fill(pdf, PDF_COLORS.turquoise);
  pdf.rect(W * 0.7, 0, W * 0.3, 1.6, "F");
};

export interface PdfHeaderOptions {
  /** Cabeçalho baixo (folhas de etiquetas, onde cada milímetro conta). */
  compact?: boolean;
  /** Sem marca d'água (etiquetas para recortar). */
  watermark?: boolean;
}

/**
 * Prepara a página actual: marca d'água, faixa, logótipo, título e subtítulo.
 * Chamar no início de cada página. Devolve o y onde o conteúdo começa.
 */
export const drawPdfHeader = (
  pdf: jsPDF,
  brand: PdfBrand,
  title: string,
  subtitle: string,
  options: PdfHeaderOptions = {},
): number => {
  const W = pageWidth(pdf);
  const right = W - PDF_MARGIN;
  if (options.watermark !== false) drawPdfWatermark(pdf);
  drawTopBand(pdf);

  if (options.compact) {
    const logoH = 6;
    const logoW = logoH * LOGO_42_RATIO;
    pdf.addImage(brand.logo42, "PNG", PDF_MARGIN, 4.5, logoW, logoH, "logo42");
    const textX = PDF_MARGIN + logoW + 4;
    stroke(pdf, PDF_COLORS.hairline);
    pdf.setLineWidth(0.3);
    pdf.line(textX - 2, 4.5, textX - 2, 4.5 + logoH);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.5);
    ink(pdf, PDF_COLORS.ink);
    const titleText = clipToWidth(pdf, title.toUpperCase(), (right - textX) * 0.6);
    pdf.text(titleText, textX, 9.2);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    ink(pdf, PDF_COLORS.muted);
    pdf.text(clipToWidth(pdf, subtitle, (right - textX) * 0.38), right, 9.2, { align: "right" });
    stroke(pdf, PDF_COLORS.hairline);
    pdf.setLineWidth(0.3);
    pdf.line(PDF_MARGIN, 12.5, right, 12.5);
    stroke(pdf, PDF_COLORS.turquoise);
    pdf.setLineWidth(0.8);
    pdf.line(PDF_MARGIN, 12.5, PDF_MARGIN + 20, 12.5);
    pdf.setLineWidth(0.2);
    return 16;
  }

  const logoH = 11;
  const logoW = logoH * LOGO_42_RATIO;
  const logoY = 9;
  pdf.addImage(brand.logo42, "PNG", PDF_MARGIN, logoY, logoW, logoH, "logo42");

  const textX = PDF_MARGIN + logoW + 7;
  stroke(pdf, PDF_COLORS.hairline);
  pdf.setLineWidth(0.3);
  pdf.line(textX - 3.5, logoY, textX - 3.5, logoY + logoH);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12.5);
  ink(pdf, PDF_COLORS.ink);
  pdf.text(clipToWidth(pdf, title.toUpperCase(), right - textX), textX, logoY + 4.6);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  ink(pdf, PDF_COLORS.muted);
  pdf.text(clipToWidth(pdf, subtitle, right - textX), textX, logoY + 10);

  const ruleY = 26;
  stroke(pdf, PDF_COLORS.hairline);
  pdf.setLineWidth(0.3);
  pdf.line(PDF_MARGIN, ruleY, right, ruleY);
  stroke(pdf, PDF_COLORS.turquoise);
  pdf.setLineWidth(0.9);
  pdf.line(PDF_MARGIN, ruleY, PDF_MARGIN + 24, ruleY);
  pdf.setLineWidth(0.2);
  return 35;
};

/**
 * Rodapé de todas as páginas: autoria CheckCadete, emissão e "Página x de y".
 * Corre no fim, quando já se sabe o número total de páginas.
 */
export const finalizePdf = (pdf: jsPDF, brand: PdfBrand, issuedAt = new Date()) => {
  const pages = pdf.getNumberOfPages();
  const issued = formatPdfIssuedAt(issuedAt);
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    const W = pageWidth(pdf);
    const H = pageHeight(pdf);
    const right = W - PDF_MARGIN;
    const lineY = H - 12;
    const baseY = H - 6.8;

    stroke(pdf, PDF_COLORS.hairline);
    pdf.setLineWidth(0.3);
    pdf.line(PDF_MARGIN, lineY, right, lineY);

    let textX = PDF_MARGIN;
    if (brand.logoCheckCadete) {
      const logoH = 3.4;
      const logoW = logoH * LOGO_CHECKCADETE_RATIO;
      pdf.addImage(
        brand.logoCheckCadete,
        "PNG",
        PDF_MARGIN,
        baseY - logoH + 0.55,
        logoW,
        logoH,
        "logoCheckCadete",
      );
      textX += logoW + 3;
    } else {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.5);
      ink(pdf, PDF_COLORS.violet);
      pdf.text("Check", textX, baseY);
      const checkW = pdf.getTextWidth("Check");
      ink(pdf, PDF_COLORS.turquoiseText);
      pdf.text("Cadete", textX + checkW, baseY);
      textX += checkW + pdf.getTextWidth("Cadete") + 3;
    }

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    ink(pdf, PDF_COLORS.ink);
    const pageLabel = `Página ${page} de ${pages}`;
    pdf.text(pageLabel, right, baseY, { align: "right" });
    const pageLabelW = pdf.getTextWidth(pageLabel);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    ink(pdf, PDF_COLORS.muted);
    // Em páginas estreitas (A5) usa-se a versão curta, sem cortar a data.
    const available = right - pageLabelW - 4 - textX;
    const footerText =
      [
        `Documento gerado pelo CheckCadete  ·  42 Luanda  ·  Emitido em ${issued}`,
        `Gerado pelo CheckCadete  ·  ${issued}`,
      ].find((candidate) => pdf.getTextWidth(candidate) <= available) ?? issued;
    pdf.text(clipToWidth(pdf, footerText, available), textX, baseY);
  }
  pdf.setLineWidth(0.2);
};

/** Escreve os rodapés e descarrega o PDF. */
export const savePdf = (pdf: jsPDF, brand: PdfBrand, filename: string) => {
  finalizePdf(pdf, brand);
  pdf.save(filename);
};

/** Marcador de secção: quadrado turquesa, título e filete até à margem. */
export const drawPdfSectionTitle = (pdf: jsPDF, y: number, text: string): number => {
  const right = pageWidth(pdf) - PDF_MARGIN;
  fill(pdf, PDF_COLORS.turquoise);
  pdf.rect(PDF_MARGIN, y - 2.9, 2.6, 2.6, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10.5);
  ink(pdf, PDF_COLORS.ink);
  const label = clipToWidth(pdf, text, right - PDF_MARGIN - 20);
  pdf.text(label, PDF_MARGIN + 5, y);
  const textEnd = PDF_MARGIN + 5 + pdf.getTextWidth(label) + 3;
  if (textEnd < right) {
    stroke(pdf, PDF_COLORS.hairline);
    pdf.setLineWidth(0.3);
    pdf.line(textEnd, y - 1.3, right, y - 1.3);
    pdf.setLineWidth(0.2);
  }
  return y + 7;
};

/** Cartões de números: fundo branco, contorno fino e barra turquesa à esquerda. */
export const drawPdfStatBoxes = (
  pdf: jsPDF,
  y: number,
  stats: { label: string; value: string }[],
): number => {
  if (stats.length === 0) return y;
  const width = pdfContentWidth(pdf);
  const gap = stats.length > 6 ? 2.5 : 4;
  const boxHeight = 17;
  const boxWidth = (width - gap * (stats.length - 1)) / stats.length;
  const compact = boxWidth < 26;
  stats.forEach((stat, index) => {
    const x = PDF_MARGIN + index * (boxWidth + gap);
    stroke(pdf, PDF_COLORS.hairline);
    pdf.setLineWidth(0.3);
    pdf.rect(x, y, boxWidth, boxHeight, "S");
    fill(pdf, PDF_COLORS.turquoise);
    pdf.rect(x, y, 1.1, boxHeight, "F");

    const textX = x + (compact ? 3 : 4.5);
    const textW = boxWidth - (compact ? 4.5 : 7);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(compact ? 10.5 : 13);
    ink(pdf, PDF_COLORS.ink);
    pdf.text(clipToWidth(pdf, stat.value, textW), textX, y + 8.2);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(compact ? 5.6 : 6.3);
    ink(pdf, PDF_COLORS.muted);
    const label = pdf.splitTextToSize(stat.label.toUpperCase(), textW).slice(0, 2);
    pdf.text(label, textX, y + 12.3, { lineHeightFactor: 1.15 });
  });
  pdf.setLineWidth(0.2);
  return y + boxHeight + 8;
};

export const drawPdfBulletList = (
  pdf: jsPDF,
  y: number,
  title: string,
  lines: string[],
): number => {
  if (lines.length === 0) return y;
  const width = pdfContentWidth(pdf);
  let cursorY = y;
  if (title) {
    ink(pdf, PDF_COLORS.ink);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text(title, PDF_MARGIN, cursorY);
    cursorY += 5.5;
  }
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  lines.forEach((line) => {
    const wrapped = pdf.splitTextToSize(line, width - 5);
    fill(pdf, PDF_COLORS.turquoise);
    pdf.rect(PDF_MARGIN + 0.4, cursorY - 2.1, 1.5, 1.5, "F");
    ink(pdf, PDF_COLORS.text);
    pdf.text(wrapped, PDF_MARGIN + 4.5, cursorY, { lineHeightFactor: 1.35 });
    cursorY += wrapped.length * 4.2 + 1.2;
  });
  return cursorY + 4;
};

/**
 * Bloco de parágrafo com título a negrito — usado nas recomendações, onde o
 * texto é longo de mais para um bullet de uma linha.
 */
export const drawPdfParagraph = (
  pdf: jsPDF,
  y: number,
  title: string,
  body: string,
  redrawHeader: () => number,
): number => {
  const width = pdfContentWidth(pdf) - 5;
  let cursorY = y;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  const tituloQuebrado = pdf.splitTextToSize(title, width);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  const corpoQuebrado = pdf.splitTextToSize(body, width);
  const altura = tituloQuebrado.length * 4.6 + corpoQuebrado.length * 4.2 + 5;

  if (cursorY + altura > pdfContentBottom(pdf)) {
    pdf.addPage();
    cursorY = redrawHeader();
  }

  fill(pdf, PDF_COLORS.turquoise);
  pdf.rect(PDF_MARGIN, cursorY - 3.2, 0.9, altura - 3.5, "F");

  ink(pdf, PDF_COLORS.ink);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text(tituloQuebrado, PDF_MARGIN + 4, cursorY);
  cursorY += tituloQuebrado.length * 4.6;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  ink(pdf, PDF_COLORS.text);
  pdf.text(corpoQuebrado, PDF_MARGIN + 4, cursorY, { lineHeightFactor: 1.35 });
  cursorY += corpoQuebrado.length * 4.2;

  return cursorY + 5;
};

/**
 * Barras horizontais para comparar valores — mais legível do que uma tabela
 * quando o que interessa é a ordem de grandeza (médias por critério, procura
 * por área).
 */
export const drawPdfBars = (
  pdf: jsPDF,
  y: number,
  rows: { label: string; value: number; display: string }[],
  maxValue: number,
  redrawHeader: () => number,
): number => {
  const width = pdfContentWidth(pdf);
  let cursorY = y;
  const rowHeight = 7;
  const labelWidth = 62;
  const valueWidth = 16;
  const trackWidth = width - labelWidth - valueWidth;

  rows.forEach((row) => {
    if (cursorY + rowHeight > pdfContentBottom(pdf)) {
      pdf.addPage();
      cursorY = redrawHeader();
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    ink(pdf, PDF_COLORS.text);
    pdf.text(clipToWidth(pdf, row.label, labelWidth - 3), PDF_MARGIN, cursorY + 4);

    fill(pdf, PDF_COLORS.tint);
    pdf.rect(PDF_MARGIN + labelWidth, cursorY + 1.5, trackWidth, 3.2, "F");

    const ratio = maxValue > 0 ? Math.max(0, Math.min(1, row.value / maxValue)) : 0;
    if (ratio > 0) {
      fill(pdf, PDF_COLORS.turquoise);
      pdf.rect(PDF_MARGIN + labelWidth, cursorY + 1.5, trackWidth * ratio, 3.2, "F");
    }

    pdf.setFont("helvetica", "bold");
    ink(pdf, PDF_COLORS.ink);
    pdf.text(row.display, PDF_MARGIN + width, cursorY + 4, { align: "right" });
    cursorY += rowHeight;
  });

  return cursorY + 5;
};

const drawTableHeaderRow = (
  pdf: jsPDF,
  y: number,
  headers: string[],
  colWidths: number[],
  fontSize = 7,
): number => {
  const width = pdfContentWidth(pdf);
  const headerHeight = 8.5;
  fill(pdf, PDF_COLORS.tint);
  pdf.rect(PDF_MARGIN, y, width, headerHeight, "F");
  stroke(pdf, PDF_COLORS.violet);
  pdf.setLineWidth(0.35);
  pdf.line(PDF_MARGIN, y + headerHeight, PDF_MARGIN + width, y + headerHeight);
  pdf.setLineWidth(0.2);
  ink(pdf, PDF_COLORS.ink);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(fontSize);
  let x = PDF_MARGIN;
  headers.forEach((header, index) => {
    pdf.text(clipToWidth(pdf, header.toUpperCase(), colWidths[index] - 3), x + 2, y + 5.6);
    x += colWidths[index];
  });
  return y + headerHeight;
};

export interface PdfTableOptions {
  /** Tamanho da letra das células (padrão 7.5). */
  fontSize?: number;
  /** Altura de cada linha (padrão 7.5). */
  rowHeight?: number;
  /** Índices das colunas a negrito (ex.: totais). */
  boldColumns?: number[];
}

/**
 * Tabela de linhas com altura fixa: células longas são cortadas com
 * reticências. Boa para listas longas (nomes, logins, números).
 */
export const drawPdfTable = (
  pdf: jsPDF,
  startY: number,
  headers: string[],
  colWidths: number[],
  rows: string[][],
  redrawHeader: () => number,
  options: PdfTableOptions = {},
): number => {
  const width = pdfContentWidth(pdf);
  const fontSize = options.fontSize ?? 7.5;
  const rowHeight = options.rowHeight ?? 7.5;
  const bold = new Set(options.boldColumns ?? []);
  let y = drawTableHeaderRow(pdf, startY, headers, colWidths, Math.min(7, fontSize));

  rows.forEach((row, rowIndex) => {
    if (y + rowHeight > pdfContentBottom(pdf)) {
      pdf.addPage();
      y = drawTableHeaderRow(pdf, redrawHeader(), headers, colWidths, Math.min(7, fontSize));
    }
    if (rowIndex % 2 === 1) {
      fill(pdf, PDF_COLORS.zebra);
      pdf.rect(PDF_MARGIN, y, width, rowHeight, "F");
    }
    pdf.setFontSize(fontSize);
    let x = PDF_MARGIN;
    row.forEach((cell, cellIndex) => {
      pdf.setFont("helvetica", bold.has(cellIndex) ? "bold" : "normal");
      ink(pdf, bold.has(cellIndex) ? PDF_COLORS.ink : PDF_COLORS.text);
      pdf.text(
        clipToWidth(pdf, cell, colWidths[cellIndex] - 3),
        x + 2,
        y + rowHeight / 2 + fontSize * 0.13,
      );
      x += colWidths[cellIndex];
    });
    stroke(pdf, PDF_COLORS.hairline);
    pdf.setLineWidth(0.2);
    pdf.line(PDF_MARGIN, y + rowHeight, PDF_MARGIN + width, y + rowHeight);
    y += rowHeight;
  });

  return y + 8;
};

/**
 * Tabela em que cada linha cresce para mostrar o texto todo (comentários,
 * nomes de eventos longos). Nada é cortado.
 */
export const drawPdfWrapTable = (
  pdf: jsPDF,
  startY: number,
  headers: string[],
  colWidths: number[],
  rows: string[][],
  redrawHeader: () => number,
): number => {
  const width = pdfContentWidth(pdf);
  const cellPadding = 2;
  const lineHeight = 3.4;
  let y = drawTableHeaderRow(pdf, startY, headers, colWidths);

  rows.forEach((row, rowIndex) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    const cellLines: string[][] = row.map((cell, cellIndex) =>
      pdf.splitTextToSize(String(cell), colWidths[cellIndex] - cellPadding * 2),
    );
    const rowHeight = Math.max(
      7.5,
      Math.max(...cellLines.map((lines) => lines.length)) * lineHeight + 3.6,
    );

    if (y + rowHeight > pdfContentBottom(pdf)) {
      pdf.addPage();
      y = drawTableHeaderRow(pdf, redrawHeader(), headers, colWidths);
    }
    if (rowIndex % 2 === 1) {
      fill(pdf, PDF_COLORS.zebra);
      pdf.rect(PDF_MARGIN, y, width, rowHeight, "F");
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    ink(pdf, PDF_COLORS.text);
    let x = PDF_MARGIN;
    cellLines.forEach((lines, cellIndex) => {
      pdf.text(lines, x + cellPadding, y + 4.8, { lineHeightFactor: 1.27 });
      x += colWidths[cellIndex];
    });
    stroke(pdf, PDF_COLORS.hairline);
    pdf.setLineWidth(0.2);
    pdf.line(PDF_MARGIN, y + rowHeight, PDF_MARGIN + width, y + rowHeight);
    y += rowHeight;
  });

  return y + 8;
};

/** Garante espaço para o bloco seguinte, abrindo página nova se preciso. */
export const ensureSpace = (
  pdf: jsPDF,
  y: number,
  needed: number,
  redrawHeader: () => number,
): number => (y + needed > pdfContentBottom(pdf) ? (pdf.addPage(), redrawHeader()) : y);

/**
 * QR Code com cantos de "mira" roxos à volta — a mesma moldura em todos os
 * documentos com QR (cartões, etiquetas, convites).
 */
export const drawPdfQrCode = (
  pdf: jsPDF,
  qrDataUrl: string,
  x: number,
  y: number,
  size: number,
) => {
  pdf.addImage(qrDataUrl, "PNG", x, y, size, size);
  const gap = Math.max(1.2, size * 0.035);
  const arm = Math.max(3, size * 0.11);
  stroke(pdf, PDF_COLORS.violet);
  pdf.setLineWidth(Math.max(0.4, size * 0.01));
  pdf.setLineCap("square");
  const corners: Array<[number, number, number, number]> = [
    [x - gap, y - gap, 1, 1],
    [x + size + gap, y - gap, -1, 1],
    [x - gap, y + size + gap, 1, -1],
    [x + size + gap, y + size + gap, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    pdf.line(cx, cy, cx + arm * dx, cy);
    pdf.line(cx, cy, cx, cy + arm * dy);
  }
  pdf.setLineCap("butt");
  pdf.setLineWidth(0.2);
};

/** Selo de texto entre dois filetes turquesa (ex.: "VÁLIDO PARA REFEIÇÕES E EVENTOS"). */
export const drawPdfSeal = (
  pdf: jsPDF,
  text: string,
  centerX: number,
  y: number,
  width: number,
) => {
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  ink(pdf, PDF_COLORS.turquoiseText);
  pdf.setCharSpace(0.4);
  const textW = pdf.getTextWidth(text) + text.length * 0.4;
  pdf.text(text, centerX - textW / 2, y);
  pdf.setCharSpace(0);
  const side = (width - textW) / 2 - 3;
  if (side > 2) {
    stroke(pdf, PDF_COLORS.turquoise);
    pdf.setLineWidth(0.5);
    pdf.line(centerX - width / 2, y - 1.2, centerX - width / 2 + side, y - 1.2);
    pdf.line(centerX + width / 2 - side, y - 1.2, centerX + width / 2, y - 1.2);
    pdf.setLineWidth(0.2);
  }
};
