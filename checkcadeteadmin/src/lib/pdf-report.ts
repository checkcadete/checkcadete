import type { jsPDF } from "jspdf";

// Helpers partilhados para gerar PDFs de relatório no backoffice: cabeçalho
// com o logótipo da 42 Luanda, cartões de estatística, títulos de secção e
// tabelas com paginação automática.

export const PDF_PAGE_WIDTH = 210;
export const PDF_PAGE_HEIGHT = 297;
export const PDF_MARGIN = 15;
export const PDF_TABLE_WIDTH = PDF_PAGE_WIDTH - PDF_MARGIN * 2;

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

export function drawPdfHeader(pdf: jsPDF, logo: string, title: string, subtitle: string): number {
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
}

export function drawPdfSectionTitle(pdf: jsPDF, y: number, text: string): number {
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text(text, PDF_MARGIN, y);
  pdf.setDrawColor(20, 232, 196);
  pdf.setLineWidth(0.6);
  pdf.line(PDF_MARGIN, y + 2, PDF_MARGIN + 30, y + 2);
  return y + 9;
}

export function drawPdfStatBoxes(
  pdf: jsPDF,
  y: number,
  stats: { label: string; value: string }[],
): number {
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
}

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
