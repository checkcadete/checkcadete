import { generateQrCodeDataUrl } from "@/lib/qrcode";
import { fetchWorkstations } from "./client";
import type { WsWorkstation } from "./types";
import {
  drawPdfHeader,
  drawPdfQrCode,
  loadPdfBrand,
  PDF_COLORS,
  savePdf,
} from "@/lib/reports/pdf-kit";

/** A API devolve qrUrl: null quando não tem o endereço da app dos cadetes configurado */
export const QR_URL_MISSING_MESSAGE =
  "A API não tem o endereço da app dos cadetes. Configure APP_FRONTEND_URL na API para gerar etiquetas QR.";

export type QrPdfLayout = "standard12" | "compact18";

export interface GenerateQrPdfOptions {
  clusterId?: string;
  clusterName?: string;
  layout?: QrPdfLayout;
  onProgress?: (current: number, total: number, host: string) => void;
}

/**
 * Fetches all workstations across all pages to ensure no workstation is left behind.
 */
export async function fetchAllWorkstationsForExport(clusterId?: string): Promise<WsWorkstation[]> {
  const all: WsWorkstation[] = [];
  let page = 1;
  const perPage = 100;
  let totalPages = 1;

  while (page <= totalPages) {
    const res = await fetchWorkstations({
      clusterId: clusterId && clusterId !== "ALL" ? clusterId : undefined,
      page,
      perPage,
    });
    all.push(...res.data);
    totalPages = res.pagination?.totalPages || 1;
    if (page >= totalPages || res.data.length === 0) break;
    page++;
  }

  // Postos desactivados (RETIRED) não levam etiqueta; ordenar por cluster, fila, lugar e host
  return all
    .filter((ws) => ws.active !== false)
    .sort((a, b) => {
      const clusterA = a.cluster?.name || "";
      const clusterB = b.cluster?.name || "";
      if (clusterA !== clusterB) return clusterA.localeCompare(clusterB);
      if ((a.row ?? 0) !== (b.row ?? 0)) return (a.row ?? 0) - (b.row ?? 0);
      if ((a.seat ?? 0) !== (b.seat ?? 0)) return (a.seat ?? 0) - (b.seat ?? 0);
      return a.host.localeCompare(b.host);
    });
}

/**
 * Generates and triggers download of a rationalized, printable A4 PDF sheet containing
 * all workstation QR codes with cutting guides, hostnames, and cluster locations.
 */
export async function generateWorkstationsQrPdf({
  clusterId,
  clusterName = "Todos os Clusters",
  layout = "standard12",
  onProgress,
}: GenerateQrPdfOptions = {}): Promise<{ total: number; pages: number }> {
  // 1. Fetch workstations
  const workstations = await fetchAllWorkstationsForExport(clusterId);
  const total = workstations.length;
  if (total === 0) {
    throw new Error("Nenhum posto activo encontrado para gerar etiquetas.");
  }

  // 2. O URL de cada etiqueta vem da API (APP_FRONTEND_URL + token); não se adivinha aqui,
  //    para nunca imprimir etiquetas que apontam para o endereço errado
  if (workstations.some((ws) => !ws.qrUrl)) {
    throw new Error(QR_URL_MISSING_MESSAGE);
  }

  const qrImages: Array<{ ws: WsWorkstation; qrDataUrl: string }> = [];

  // Generate in chunks of 5 to avoid browser freezing
  const chunkSize = 5;
  for (let i = 0; i < workstations.length; i += chunkSize) {
    const chunk = workstations.slice(i, i + chunkSize);
    const results = await Promise.all(
      chunk.map(async (ws, chunkIdx) => {
        const qrDataUrl = await generateQrCodeDataUrl(ws.qrUrl as string, {
          size: 320,
          logoScale: 0.22,
        });
        onProgress?.(i + chunkIdx + 1, total, ws.host);
        return { ws, qrDataUrl };
      }),
    );
    qrImages.push(...results);
  }

  // 3. Setup jsPDF (A4 Portrait: 210mm x 297mm)
  const { jsPDF } = await import("jspdf");
  const brand = await loadPdfBrand();
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const PAGE_WIDTH = 210;

  // Layout parameters (cabe entre o cabeçalho compacto e o rodapé da marca)
  let COLS = 3;
  let ROWS = 4;
  let CARD_W = 58;
  let CARD_H = 63;
  let QR_SIZE = 34;
  let GAP_X = 6;
  let GAP_Y = 4;

  if (layout === "compact18") {
    COLS = 3;
    ROWS = 6;
    CARD_W = 58;
    CARD_H = 42;
    QR_SIZE = 23;
    GAP_X = 6;
    GAP_Y = 2.5;
  }

  const itemsPerPage = COLS * ROWS;
  const totalPages = Math.ceil(total / itemsPerPage);
  const START_X = (PAGE_WIDTH - (COLS * CARD_W + (COLS - 1) * GAP_X)) / 2;
  const subtitle = `${clusterName} · ${total} posto(s)`;
  let START_Y = 17;

  // Logótipos pequenos de cada etiqueta (proporções dos ficheiros em /public/pdf)
  const drawCardBrand = (cardX: number, cardY: number, logoH: number) => {
    doc.addImage(
      brand.logo42,
      "PNG",
      cardX + 3.5,
      cardY + 2.6,
      logoH * (631 / 245),
      logoH,
      "logo42",
    );
    if (brand.logoCheckCadete) {
      const ccH = logoH * 0.62;
      const ccW = ccH * (720 / 99);
      doc.addImage(
        brand.logoCheckCadete,
        "PNG",
        cardX + CARD_W - 3.5 - ccW,
        cardY + 2.6 + (logoH - ccH) / 2,
        ccW,
        ccH,
        "logoCheckCadete",
      );
    }
  };

  for (let i = 0; i < qrImages.length; i++) {
    const indexOnPage = i % itemsPerPage;

    if (i > 0 && indexOnPage === 0) doc.addPage();
    if (indexOnPage === 0) {
      START_Y =
        drawPdfHeader(doc, brand, "Etiquetas QR dos postos", subtitle, {
          compact: true,
          watermark: false,
        }) + 1;
    }

    const col = indexOnPage % COLS;
    const row = Math.floor(indexOnPage / COLS);
    const cardX = START_X + col * (CARD_W + GAP_X);
    const cardY = START_Y + row * (CARD_H + GAP_Y);

    const { ws, qrDataUrl } = qrImages[i];

    // Linha de corte tracejada
    doc.setDrawColor(203, 198, 218);
    doc.setLineWidth(0.25);
    doc.setLineDashPattern([2, 1.5], 0);
    doc.roundedRect(cardX, cardY, CARD_W, CARD_H, 2, 2, "S");
    doc.setLineDashPattern([], 0);

    const cName = ws.cluster?.name || "Cluster";

    if (layout === "standard12") {
      drawCardBrand(cardX, cardY, 3.6);
      doc.setDrawColor(...PDF_COLORS.hairline);
      doc.setLineWidth(0.2);
      doc.line(cardX + 3.5, cardY + 8, cardX + CARD_W - 3.5, cardY + 8);

      drawPdfQrCode(doc, qrDataUrl, cardX + (CARD_W - QR_SIZE) / 2, cardY + 10.5, QR_SIZE);

      doc.setFont("courier", "bold");
      doc.setFontSize(12.5);
      doc.setTextColor(...PDF_COLORS.ink);
      doc.text(ws.host.toUpperCase(), cardX + CARD_W / 2, cardY + 50.5, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.8);
      doc.setTextColor(...PDF_COLORS.muted);
      const posDetails =
        ws.row != null && ws.seat != null ? ` · Fila ${ws.row}, Lugar ${ws.seat}` : "";
      doc.text(`${cName}${posDetails}`, cardX + CARD_W / 2, cardY + 55, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.5);
      doc.setTextColor(...PDF_COLORS.turquoiseText);
      doc.text("Leia com a câmara da app CheckCadete", cardX + CARD_W / 2, cardY + 59.5, {
        align: "center",
      });
    } else {
      drawCardBrand(cardX, cardY, 3);
      drawPdfQrCode(doc, qrDataUrl, cardX + (CARD_W - QR_SIZE) / 2, cardY + 8, QR_SIZE);

      doc.setFont("courier", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...PDF_COLORS.ink);
      doc.text(ws.host.toUpperCase(), cardX + CARD_W / 2, cardY + 35.5, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(6);
      doc.setTextColor(...PDF_COLORS.muted);
      const posText =
        ws.row != null && ws.seat != null ? `${cName} · Fila ${ws.row} · Lugar ${ws.seat}` : cName;
      doc.text(posText, cardX + CARD_W / 2, cardY + 39.3, { align: "center" });
    }
  }

  // 4. Save and trigger download
  const safeClusterSlug = clusterName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const fileName = `etiquetas-qr-postos-${safeClusterSlug}.pdf`;
  savePdf(doc, brand, fileName);

  return { total, pages: totalPages };
}
