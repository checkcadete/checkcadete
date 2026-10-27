import { jsPDF, GState } from "jspdf";
import logoCheckCadete from "@/assets/images/CheckCadete-logotipo-short-white.png";

export interface CadetPdfData {
  displayName: string;
  login: string;
  role: string;
  intraId: number | string;
  profileImgData?: string | null;
  qrDataUrl: string;
}

type Rgb = [number, number, number];

// Paleta da marca (src/assets/styles/globals.css)
const COLORS = {
  purple: [91, 15, 224] as Rgb, // #5b0fe0
  purpleDeep: [27, 11, 63] as Rgb, // #1B0B3F
  purpleMid: [59, 21, 144] as Rgb, // #3B1590
  turquoise: [40, 230, 214] as Rgb, // #28e6d6
  lavender: [185, 174, 240] as Rgb, // #b9aef0
  ink: [10, 10, 20] as Rgb, // #0a0a14
  paper: [248, 247, 252] as Rgb,
  gray: [120, 116, 140] as Rgb,
  white: [255, 255, 255] as Rgb,
};

// Imagens importadas: no Next chegam como StaticImageData; noutros bundlers como string
const assetUrl = (asset: string | { src: string }) =>
  typeof asset === "string" ? asset : asset.src;

/**
 * Carrega uma imagem dos assets como data URL (PNG), para o jsPDF a poder embutir
 */
const loadAssetImage = (src: string): Promise<string | null> => {
  if (src.startsWith("data:")) return Promise.resolve(src);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
};

/**
 * Gera o PDF do Cartão Digital do Cadete com a identidade visual da 42 Luanda / CheckCadete:
 * roxo #5b0fe0, roxo profundo, turquesa, faixa diagonal "42", chevrons e canto cortado.
 */
export async function generateCadetCardPdf(data: CadetPdfData) {
  const pdf = new jsPDF({ format: "a5", orientation: "portrait", unit: "mm" });
  const W = pdf.internal.pageSize.getWidth(); // 148 mm
  const H = pdf.internal.pageSize.getHeight(); // 210 mm

  const logoData = await loadAssetImage(assetUrl(logoCheckCadete)).catch(() => null);

  const fill = (c: Rgb) => pdf.setFillColor(c[0], c[1], c[2]);
  const draw = (c: Rgb) => pdf.setDrawColor(c[0], c[1], c[2]);
  const text = (c: Rgb) => pdf.setTextColor(c[0], c[1], c[2]);
  const withOpacity = (opacity: number, paint: () => void) => {
    pdf.setGState(new GState({ opacity }));
    paint();
    pdf.setGState(new GState({ opacity: 1 }));
  };

  // Faixa diagonal "42" (turquesa / branco), equivalente ao .bg-42-stripe
  const drawStripe = (x: number, y: number, w: number, h: number) => {
    pdf.saveGraphicsState();
    pdf.rect(x, y, w, h, null);
    pdf.clip();
    pdf.discardPath();
    for (let offset = -h; offset < w + h; offset += 6) {
      fill(COLORS.turquoise);
      pdf.triangle(x + offset, y + h, x + offset + h, y, x + offset + h + 3, y, "F");
      pdf.triangle(x + offset, y + h, x + offset + h + 3, y, x + offset + 3, y + h, "F");
      fill(COLORS.white);
      pdf.triangle(x + offset + 3, y + h, x + offset + h + 3, y, x + offset + h + 4.2, y, "F");
      pdf.triangle(x + offset + 3, y + h, x + offset + h + 4.2, y, x + offset + 4.2, y + h, "F");
    }
    pdf.restoreGraphicsState();
  };

  const drawImageFitHeight = (img: string, x: number, y: number, h: number) => {
    const { width, height } = pdf.getImageProperties(img);
    const w = (width / height) * h;
    pdf.addImage(img, "PNG", x, y, w, h);
    return w;
  };

  // ── 1. Fundo da página ─────────────────────────────────────────────
  fill(COLORS.paper);
  pdf.rect(0, 0, W, H, "F");

  // ── 2. Cabeçalho roxo com faixa 42, chevrons e logótipo ────────────
  const headerH = 34;
  fill(COLORS.purple);
  pdf.rect(0, 0, W, headerH, "F");

  // Diagonal mais escura (como no HeroBanner)
  withOpacity(0.5, () => {
    fill([75, 15, 191]); // #4b0fbf
    pdf.triangle(W * 0.42, headerH, W * 0.58, 0, W * 0.74, 0, "F");
    pdf.triangle(W * 0.42, headerH, W * 0.74, 0, W * 0.58, headerH, "F");
  });

  // Chevrons em marca d'água
  withOpacity(0.08, () => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(46);
    text(COLORS.white);
    pdf.text("›  ›  ›  ›  ›  ›  ›", W / 2, 30, { align: "center" });
  });

  drawStripe(0, 0, W, 2);

  // Barra lateral turquesa
  fill(COLORS.turquoise);
  pdf.rect(0, 2, 1.6, headerH - 2, "F");

  if (logoData) {
    drawImageFitHeight(logoData, 12, 9.5, 9);
  } else {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    text(COLORS.white);
    pdf.text("CHECK", 12, 17);
    text(COLORS.turquoise);
    pdf.text("CADETE", 12 + pdf.getTextWidth("CHECK"), 17);
  }

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  text(COLORS.white);
  pdf.text("CARTÃO DIGITAL", W - 12, 14.5, { align: "right" });

  pdf.setFont("courier", "bold");
  pdf.setFontSize(7.5);
  text(COLORS.turquoise);
  pdf.text("42 LUANDA • CHECKCADETE", W - 12, 20, { align: "right" });

  pdf.setFont("courier", "normal");
  pdf.setFontSize(7);
  text(COLORS.lavender);
  pdf.text("> Peer-to-Peer Learning", 12, 27);

  // ── 3. Layout do cartão (calculado antes de desenhar) ──────────────
  const cardX = 12;
  const cardY = headerH + 7;
  const cardW = W - 24; // 124 mm
  const corner = 9;
  const contentX = cardX + 10;
  const avatarSize = 18;
  const hasAvatar = !!data.profileImgData;
  const nameMaxW = cardW - 20 - (hasAvatar ? avatarSize + 6 : 0);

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

  const tagY = cardY + 13;
  const nameY = tagY + 7;
  const loginY = nameY + (nameLines.length - 1) * nameLineH + 6;

  const qrSize = 64;
  const qrBoxW = 84;
  const qrBoxH = qrSize + 24;
  const qrBoxX = cardX + (cardW - qrBoxW) / 2;
  const qrBoxY = Math.max(loginY + 8, cardY + 36);

  const footerY = qrBoxY + qrBoxH + 12;
  const cardH = footerY + 7 - cardY;

  // ── 4. Cartão (roxo profundo, canto superior direito cortado) ──────

  const cardPath = (style: "F" | "S") =>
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
      style,
      true,
    );

  // Sombra
  withOpacity(0.12, () => {
    fill(COLORS.purpleDeep);
    pdf.lines(
      [
        [cardW - corner, 0],
        [corner, corner],
        [0, cardH - corner],
        [-cardW, 0],
        [0, -cardH],
      ],
      cardX + 1.2,
      cardY + 1.6,
      [1, 1],
      "F",
      true,
    );
  });

  fill(COLORS.purpleDeep);
  cardPath("F");

  // Faixa 42 no topo do cartão e barra turquesa à esquerda
  drawStripe(cardX, cardY, cardW - corner, 1.8);
  fill(COLORS.turquoise);
  pdf.rect(cardX, cardY, 1.6, cardH, "F");

  // ── 5. Perfil ──────────────────────────────────────────────────────
  pdf.setFont("courier", "bold");
  pdf.setFontSize(7);
  text(COLORS.turquoise);
  pdf.text("ESCOLA 42 • LUANDA", contentX, tagY);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(nameSize);
  text(COLORS.white);
  pdf.text(nameLines, contentX, nameY, { lineHeightFactor: 1.15 });

  pdf.setFont("courier", "normal");
  pdf.setFontSize(9);
  text(COLORS.lavender);
  const roleText = data.role === "STUDENT" ? "Cadete" : data.role;
  pdf.text(`@${data.login}  •  ${roleText}`, contentX, loginY);

  if (hasAvatar) {
    const avatarX = cardX + cardW - 10 - avatarSize;
    const avatarY = cardY + 9;
    draw(COLORS.turquoise);
    pdf.setLineWidth(0.6);
    pdf.rect(avatarX - 0.8, avatarY - 0.8, avatarSize + 1.6, avatarSize + 1.6, "S");
    pdf.addImage(data.profileImgData!, "JPEG", avatarX, avatarY, avatarSize, avatarSize);
  }

  // ── 6. QR Code ─────────────────────────────────────────────────────

  fill(COLORS.white);
  pdf.roundedRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH, 1.5, 1.5, "F");
  draw(COLORS.turquoise);
  pdf.setLineWidth(0.8);
  pdf.roundedRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH, 1.5, 1.5, "S");

  const qrX = qrBoxX + (qrBoxW - qrSize) / 2;
  const qrY = qrBoxY + 6;
  pdf.addImage(data.qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize);

  // Cantos de "mira" à volta do QR
  draw(COLORS.purple);
  pdf.setLineWidth(0.9);
  const m = 2.5;
  const l = 6;
  const corners: Array<[number, number, number, number]> = [
    [qrX - m, qrY - m, 1, 1],
    [qrX + qrSize + m, qrY - m, -1, 1],
    [qrX - m, qrY + qrSize + m, 1, -1],
    [qrX + qrSize + m, qrY + qrSize + m, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    pdf.line(cx, cy, cx + l * dx, cy);
    pdf.line(cx, cy, cx, cy + l * dy);
  }

  const badgeY = qrY + qrSize + 5;
  fill(COLORS.purpleDeep);
  pdf.rect(qrBoxX + 8, badgeY, qrBoxW - 16, 6.5, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(6.8);
  text(COLORS.turquoise);
  pdf.text("VÁLIDO PARA REFEIÇÕES E EVENTOS", qrBoxX + qrBoxW / 2, badgeY + 4.4, {
    align: "center",
  });

  pdf.setFont("courier", "bold");
  pdf.setFontSize(7.5);
  text(COLORS.gray);
  pdf.text(`INTRA ID: ${data.intraId}`, qrBoxX + qrBoxW / 2, qrBoxY + qrBoxH - 3.5, {
    align: "center",
  });

  // ── 7. Rodapé do cartão ────────────────────────────────────────────
  draw(COLORS.purpleMid);
  pdf.setLineWidth(0.3);
  pdf.line(contentX, footerY - 5, cardX + cardW - 10, footerY - 5);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  text(COLORS.white);
  pdf.text("42", contentX, footerY);
  text(COLORS.turquoise);
  pdf.text("LUANDA", contentX + pdf.getTextWidth("42 "), footerY);

  pdf.setFont("courier", "normal");
  pdf.setFontSize(6.5);
  text(COLORS.lavender);
  pdf.text("PESSOAL E INTRANSMISSÍVEL", cardX + cardW - 10, footerY, { align: "right" });

  // ── 8. Rodapé do documento ─────────────────────────────────────────
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  text(COLORS.gray);
  pdf.text(
    "Apresenta este código na recepção das refeições e no check-in dos eventos.",
    W / 2,
    H - 11,
    { align: "center" },
  );
  pdf.setFontSize(6.5);
  pdf.text(
    `Emitido em ${new Date().toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" })}`,
    W / 2,
    H - 6.5,
    { align: "center" },
  );

  fill(COLORS.purple);
  pdf.rect(0, H - 2, W, 2, "F");

  pdf.save(`cartao-digital-${data.login}.pdf`);
}
