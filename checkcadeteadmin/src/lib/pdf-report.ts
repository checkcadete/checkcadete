import type { jsPDF } from "jspdf";
import { PDF_MARGIN, PDF_PAGE_HEIGHT, PDF_TABLE_WIDTH } from "./reports/pdf-kit";

// Compatibilidade: as primitivas de PDF do backoffice vivem em
// `@/lib/reports/pdf-kit`. Este módulo só as reexporta para as páginas que
// ainda o importam (detalhe de evento e de refeição). Código novo deve
// importar directamente de `@/lib/reports/pdf-kit`.
export {
  PDF_PAGE_WIDTH,
  PDF_PAGE_HEIGHT,
  PDF_MARGIN,
  PDF_TABLE_WIDTH,
  loadPdfLogo,
  drawPdfHeader,
  drawPdfSectionTitle,
  drawPdfStatBoxes,
} from "./reports/pdf-kit";

/**
 * Variante antiga da tabela, mantida só para estas páginas: as células longas
 * quebram linha (`maxWidth`) em vez de serem cortadas com reticências, como
 * faz `drawPdfTable` de `@/lib/reports/pdf-kit`. Ao migrar uma página para o
 * pdf-kit, confirmar que o corte não esconde informação que lá era lida.
 */
export function drawPdfTable(
  pdf: jsPDF,
  startY: number,
  headers: string[],
  colWidths: number[],
  rows: string[][],
  redrawHeader: () => number,
): number {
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
      pdf.text(header, x + 2, y + 6, { maxWidth: colWidths[index] - 3 });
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
      pdf.text(cell, x + 2, y + 5.5, { maxWidth: colWidths[cellIndex] - 3 });
      x += colWidths[cellIndex];
    });
    pdf.setDrawColor(225, 225, 225);
    pdf.line(PDF_MARGIN, y + rowHeight, PDF_MARGIN + PDF_TABLE_WIDTH, y + rowHeight);
    y += rowHeight;
  });

  return y + 8;
}
