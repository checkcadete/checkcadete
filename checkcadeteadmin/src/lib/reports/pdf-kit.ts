// ---------------------------------------------------------------------------
// Primitivas de desenho dos PDFs do backoffice.
//
// Mesma linguagem visual dos restantes exports: cabeçalho claro com o
// logótipo, cartões de estatística e tabelas com cabeçalho cinzento. Estão
// aqui em módulo próprio para que relatórios novos não tenham de voltar a
// copiá-las de dentro de uma página.
// ---------------------------------------------------------------------------

import type { jsPDF } from "jspdf";

export const PDF_PAGE_WIDTH = 210;
export const PDF_PAGE_HEIGHT = 297;
export const PDF_MARGIN = 15;
export const PDF_TABLE_WIDTH = PDF_PAGE_WIDTH - PDF_MARGIN * 2;

/** Verde 42 usado nos sublinhados de secção. */
const ACCENT: [number, number, number] = [20, 232, 196];

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

export const loadPdfLogo = () =>
  new Promise<string>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d")?.drawImage(image, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => reject(new Error("Não foi possível carregar o logótipo 42 Luanda."));
    image.src = "/42logo.png";
  });

export const drawPdfHeader = (
  pdf: jsPDF,
  logo: string,
  title: string,
  subtitle: string,
): number => {
  pdf.setFillColor(250, 250, 250);
  pdf.rect(0, 0, PDF_PAGE_WIDTH, 32, "F");
  pdf.setDrawColor(190, 190, 190);
  pdf.line(0, 32, PDF_PAGE_WIDTH, 32);
  pdf.addImage(logo, "PNG", PDF_MARGIN, 8, 33, 15.1);
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text(title.toUpperCase(), PDF_PAGE_WIDTH - PDF_MARGIN, 15, { align: "right" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(85, 85, 85);
  pdf.text(
    `${subtitle}  •  Emitido em ${new Date().toLocaleString("pt-BR")}`,
    PDF_PAGE_WIDTH - PDF_MARGIN,
    21,
    { align: "right" },
  );
  return 44;
};

export const drawPdfSectionTitle = (pdf: jsPDF, y: number, text: string): number => {
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text(text, PDF_MARGIN, y);
  pdf.setDrawColor(...ACCENT);
  pdf.setLineWidth(0.6);
  pdf.line(PDF_MARGIN, y + 2, PDF_MARGIN + 30, y + 2);
  return y + 9;
};

export const drawPdfStatBoxes = (
  pdf: jsPDF,
  y: number,
  stats: { label: string; value: string }[],
): number => {
  const gap = 4;
  const boxHeight = 18;
  const boxWidth = (PDF_TABLE_WIDTH - gap * (stats.length - 1)) / stats.length;
  stats.forEach((stat, index) => {
    const x = PDF_MARGIN + index * (boxWidth + gap);
    pdf.setFillColor(250, 250, 250);
    pdf.roundedRect(x, y, boxWidth, boxHeight, 1.5, 1.5, "F");
    pdf.setDrawColor(210, 210, 210);
    pdf.roundedRect(x, y, boxWidth, boxHeight, 1.5, 1.5, "S");
    pdf.setTextColor(35, 35, 35);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text(stat.value, x + boxWidth / 2, y + 9, { align: "center", maxWidth: boxWidth - 4 });
    pdf.setTextColor(85, 85, 85);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.text(stat.label, x + boxWidth / 2, y + 14.5, { align: "center", maxWidth: boxWidth - 4 });
  });
  return y + boxHeight + 8;
};

export const drawPdfBulletList = (
  pdf: jsPDF,
  y: number,
  title: string,
  lines: string[],
): number => {
  if (lines.length === 0) return y;
  let cursorY = y;
  if (title) {
    pdf.setTextColor(35, 35, 35);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text(title, PDF_MARGIN, cursorY);
    cursorY += 6;
  }
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(85, 85, 85);
  lines.forEach((line) => {
    const wrapped = pdf.splitTextToSize(`•  ${line}`, PDF_TABLE_WIDTH - 2);
    pdf.text(wrapped, PDF_MARGIN, cursorY);
    cursorY += wrapped.length * 5;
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
  let cursorY = y;
  const tituloQuebrado = pdf.splitTextToSize(title, PDF_TABLE_WIDTH - 2);
  const corpoQuebrado = pdf.splitTextToSize(body, PDF_TABLE_WIDTH - 2);
  const altura = tituloQuebrado.length * 5 + corpoQuebrado.length * 4.5 + 5;

  if (cursorY + altura > PDF_PAGE_HEIGHT - PDF_MARGIN) {
    pdf.addPage();
    cursorY = redrawHeader();
  }

  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text(tituloQuebrado, PDF_MARGIN, cursorY);
  cursorY += tituloQuebrado.length * 5;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(85, 85, 85);
  pdf.text(corpoQuebrado, PDF_MARGIN, cursorY);
  cursorY += corpoQuebrado.length * 4.5;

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
  let cursorY = y;
  const rowHeight = 7;
  const labelWidth = 62;
  const valueWidth = 16;
  const trackWidth = PDF_TABLE_WIDTH - labelWidth - valueWidth;

  rows.forEach((row) => {
    if (cursorY + rowHeight > PDF_PAGE_HEIGHT - PDF_MARGIN) {
      pdf.addPage();
      cursorY = redrawHeader();
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.setTextColor(60, 60, 60);
    pdf.text(row.label, PDF_MARGIN, cursorY + 4, { maxWidth: labelWidth - 3 });

    pdf.setFillColor(235, 235, 235);
    pdf.rect(PDF_MARGIN + labelWidth, cursorY + 1, trackWidth, 4, "F");

    const ratio = maxValue > 0 ? Math.max(0, Math.min(1, row.value / maxValue)) : 0;
    if (ratio > 0) {
      pdf.setFillColor(...ACCENT);
      pdf.rect(PDF_MARGIN + labelWidth, cursorY + 1, trackWidth * ratio, 4, "F");
    }

    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(35, 35, 35);
    pdf.text(row.display, PDF_MARGIN + PDF_TABLE_WIDTH, cursorY + 4, { align: "right" });
    cursorY += rowHeight;
  });

  return cursorY + 5;
};

/**
 * Corta o texto ao que cabe na largura dada, com reticências.
 *
 * As linhas da tabela têm altura fixa: deixar o `jsPDF` quebrar uma célula
 * longa em duas linhas escrevia a segunda por cima da linha seguinte. Mais
 * vale truncar — quem precisa do valor inteiro exporta o CSV.
 */
const clipToWidth = (pdf: jsPDF, text: string, maxWidth: number): string => {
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

export const drawPdfTable = (
  pdf: jsPDF,
  startY: number,
  headers: string[],
  colWidths: number[],
  rows: string[][],
  redrawHeader: () => number,
): number => {
  let y = startY;
  const rowHeight = 8;
  const headerHeight = 9;

  const drawHeaderRow = () => {
    pdf.setFillColor(232, 232, 232);
    pdf.rect(PDF_MARGIN, y, PDF_TABLE_WIDTH, headerHeight, "F");
    pdf.setTextColor(35, 35, 35);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    let x = PDF_MARGIN;
    headers.forEach((header, index) => {
      pdf.text(clipToWidth(pdf, header, colWidths[index] - 3), x + 2, y + 6);
      x += colWidths[index];
    });
    y += headerHeight;
  };

  drawHeaderRow();

  rows.forEach((row, rowIndex) => {
    if (y + rowHeight > PDF_PAGE_HEIGHT - PDF_MARGIN) {
      pdf.addPage();
      y = redrawHeader();
      drawHeaderRow();
    }
    if (rowIndex % 2 === 1) {
      pdf.setFillColor(248, 248, 248);
      pdf.rect(PDF_MARGIN, y, PDF_TABLE_WIDTH, rowHeight, "F");
    }
    pdf.setTextColor(60, 60, 60);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    let x = PDF_MARGIN;
    row.forEach((cell, cellIndex) => {
      pdf.text(clipToWidth(pdf, cell, colWidths[cellIndex] - 3), x + 2, y + 5.5);
      x += colWidths[cellIndex];
    });
    pdf.setDrawColor(225, 225, 225);
    pdf.line(PDF_MARGIN, y + rowHeight, PDF_MARGIN + PDF_TABLE_WIDTH, y + rowHeight);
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
): number => (y + needed > PDF_PAGE_HEIGHT - PDF_MARGIN ? (pdf.addPage(), redrawHeader()) : y);
