import { jsPDF } from "jspdf";
import {
  PDF_COLORS,
  PDF_MARGIN,
  drawPdfHeader,
  drawPdfQrCode,
  drawPdfSeal,
  loadPdfBrand,
  savePdf,
} from "@/lib/pdfBrand";

export interface CadetPdfData {
  displayName: string;
  login: string;
  role: string;
  intraId: number | string;
  profileImgData?: string | null;
  qrDataUrl: string;
}

type Rgb = [number, number, number];

/**
 * Gera o PDF do Cartão Digital do Cadete (A5) com a identidade dos documentos
 * 42 Luanda · CheckCadete: cabeçalho com o logótipo, marca d'água com os
 * chevrons da 42 e rodapé "gerado pelo CheckCadete". Fundo branco: o cartão
 * é só um contorno roxo com o canto cortado, para gastar pouca tinta.
 */
export async function generateCadetCardPdf(data: CadetPdfData) {
  const pdf = new jsPDF({ format: "a5", orientation: "portrait", unit: "mm" });
  const W = pdf.internal.pageSize.getWidth(); // 148 mm
  const brand = await loadPdfBrand();

  const fill = (c: Rgb) => pdf.setFillColor(c[0], c[1], c[2]);
  const draw = (c: Rgb) => pdf.setDrawColor(c[0], c[1], c[2]);
  const text = (c: Rgb) => pdf.setTextColor(c[0], c[1], c[2]);

  const top = drawPdfHeader(pdf, brand, "Cartão digital do cadete", "Pessoal e intransmissível");

  // ── Medidas do cartão ─────────────────────────────────────────────
  const cardX = PDF_MARGIN;
  const cardY = top + 2;
  const cardW = W - PDF_MARGIN * 2; // 118 mm
  const corner = 8;
  const contentX = cardX + 8;
  const avatarSize = 20;
  const hasAvatar = !!data.profileImgData;
  const nameMaxW = cardW - 16 - (hasAvatar ? avatarSize + 6 : 0);

  // Nome: até 2 linhas, reduzindo o tamanho se for preciso
  const displayName = (data.displayName || data.login).toUpperCase();
  pdf.setFont("helvetica", "bold");
  let nameSize = 15;
  let nameLines: string[] = [];
  for (; nameSize >= 10; nameSize -= 1) {
    pdf.setFontSize(nameSize);
    nameLines = pdf.splitTextToSize(displayName, nameMaxW);
    if (nameLines.length <= 2) break;
  }
  nameLines = nameLines.slice(0, 2);
  const nameLineH = nameSize * 0.42 * 1.15;

  const tagY = cardY + 9;
  const nameY = tagY + 7;
  const loginY = nameY + (nameLines.length - 1) * nameLineH + 6;

  const qrSize = 62;
  const qrY = Math.max(loginY + 12, cardY + 40);
  const sealY = qrY + qrSize + 9;
  const idY = sealY + 6;
  const cardH = idY + 7 - cardY;

  // ── Cartão: contorno roxo com o canto superior direito cortado ────
  draw(PDF_COLORS.violet);
  pdf.setLineWidth(0.5);
  pdf.lines(
    [
      [cardW - corner, 0],
      [corner, corner],
      [0, cardH - corner],
      [-cardW, 0],
      [0, -cardH],
    ],
    cardX,
    cardY,
    [1, 1],
    "S",
    true,
  );
  // Barra turquesa à esquerda e canto cortado em turquesa
  fill(PDF_COLORS.turquoise);
  pdf.rect(cardX, cardY, 1.4, cardH, "F");
  pdf.triangle(cardX + cardW - corner + 2, cardY, cardX + cardW, cardY, cardX + cardW, cardY + corner - 2, "F");

  // ── Perfil ────────────────────────────────────────────────────────
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  text(PDF_COLORS.turquoiseText);
  pdf.setCharSpace(0.4);
  pdf.text("CADETE  ·  42 LUANDA", contentX, tagY);
  pdf.setCharSpace(0);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(nameSize);
  text(PDF_COLORS.ink);
  pdf.text(nameLines, contentX, nameY, { lineHeightFactor: 1.15 });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  text(PDF_COLORS.muted);
  const roleText = data.role === "STUDENT" ? "Cadete" : data.role;
  pdf.text(`@${data.login}  ·  ${roleText}`, contentX, loginY);

  if (hasAvatar) {
    const avatarX = cardX + cardW - 8 - avatarSize;
    const avatarY = cardY + 7;
    draw(PDF_COLORS.turquoise);
    pdf.setLineWidth(0.6);
    pdf.rect(avatarX - 0.8, avatarY - 0.8, avatarSize + 1.6, avatarSize + 1.6, "S");
    pdf.addImage(data.profileImgData!, "JPEG", avatarX, avatarY, avatarSize, avatarSize);
  }

  draw(PDF_COLORS.hairline);
  pdf.setLineWidth(0.3);
  pdf.line(contentX, qrY - 7, cardX + cardW - 8, qrY - 7);

  // ── QR Code ───────────────────────────────────────────────────────
  const centerX = cardX + cardW / 2;
  drawPdfQrCode(pdf, data.qrDataUrl, centerX - qrSize / 2, qrY, qrSize);
  drawPdfSeal(pdf, "VÁLIDO PARA REFEIÇÕES E EVENTOS", centerX, sealY, qrSize + 22);

  pdf.setFont("courier", "bold");
  pdf.setFontSize(8);
  text(PDF_COLORS.muted);
  pdf.text(`INTRA ID: ${data.intraId}`, centerX, idY, { align: "center" });

  // ── Instruções ────────────────────────────────────────────────────
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  text(PDF_COLORS.text);
  pdf.text(
    "Apresenta este código na recepção das refeições e no check-in dos eventos.",
    W / 2,
    cardY + cardH + 7,
    { align: "center", maxWidth: cardW },
  );

  savePdf(pdf, brand, `cartao-digital-${data.login}.pdf`);
}
