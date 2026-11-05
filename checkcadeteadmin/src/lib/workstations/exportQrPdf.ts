import { generateQrCodeDataUrl } from "@/lib/qrcode";
import { fetchWorkstations } from "./client";
import type { WsWorkstation } from "./types";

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
  return all.filter((ws) => ws.active !== false).sort((a, b) => {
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
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const PAGE_WIDTH = 210;
  const PAGE_HEIGHT = 297;

  // Layout parameters
  let COLS = 3;
  let ROWS = 4;
  let CARD_W = 58;
  let CARD_H = 63;
  let QR_SIZE = 34;
  let GAP_X = 6;
  let GAP_Y = 5;
  let START_Y = 14;

  if (layout === "compact18") {
    COLS = 3;
    ROWS = 6;
    CARD_W = 58;
    CARD_H = 42;
    QR_SIZE = 23;
    GAP_X = 6;
    GAP_Y = 3.5;
    START_Y = 13;
  }

  const itemsPerPage = COLS * ROWS;
  const totalPages = Math.ceil(total / itemsPerPage);
  const START_X = (PAGE_WIDTH - (COLS * CARD_W + (COLS - 1) * GAP_X)) / 2;

  let pageNum = 1;

  for (let i = 0; i < qrImages.length; i++) {
    const indexOnPage = i % itemsPerPage;

    // Start a new page if needed
    if (i > 0 && indexOnPage === 0) {
      doc.addPage();
      pageNum++;
    }

    // Draw header on top of every page
    if (indexOnPage === 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(
        `42 LUANDA • CHECKCADETE — FOLHA DE ETIQUETAS (${clusterName.toUpperCase()})`,
        START_X,
        8.5,
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.text(
        `Página ${pageNum} de ${totalPages} • Emitido em ${new Date().toLocaleDateString("pt-PT")}`,
        PAGE_WIDTH - START_X,
        8.5,
        { align: "right" },
      );

      doc.setDrawColor(226, 232, 240); // slate-200
      doc.setLineWidth(0.2);
      doc.line(START_X, 10.5, PAGE_WIDTH - START_X, 10.5);
    }

    const col = indexOnPage % COLS;
    const row = Math.floor(indexOnPage / COLS);
    const cardX = START_X + col * (CARD_W + GAP_X);
    const cardY = START_Y + row * (CARD_H + GAP_Y);

    const { ws, qrDataUrl } = qrImages[i];

    // Card border with subtle dashed cut guides
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.setLineWidth(0.25);
    doc.setLineDashPattern([2, 1.5], 0);
    doc.roundedRect(cardX, cardY, CARD_W, CARD_H, 2, 2, "S");
    doc.setLineDashPattern([], 0); // Reset dash

    if (layout === "standard12") {
      // 1. Sticker Top Header
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(27, 11, 63); // 42 deep purple
      doc.text("42 LUANDA", cardX + 3.5, cardY + 5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6);
      doc.setTextColor(100, 116, 139);
      doc.text("CHECKCADETE", cardX + CARD_W - 3.5, cardY + 5, { align: "right" });

      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.2);
      doc.line(cardX + 3.5, cardY + 6.8, cardX + CARD_W - 3.5, cardY + 6.8);

      // 2. QR Code Image centered
      const qrX = cardX + (CARD_W - QR_SIZE) / 2;
      const qrY = cardY + 8.5;
      doc.addImage(qrDataUrl, "PNG", qrX, qrY, QR_SIZE, QR_SIZE);

      // 3. Workstation Host in bold uppercase monospace
      doc.setFont("courier", "bold");
      doc.setFontSize(12.5);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(ws.host.toUpperCase(), cardX + CARD_W / 2, cardY + 47.5, { align: "center" });

      // 4. Cluster & Location Info
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105); // slate-600

      const cName = ws.cluster?.name || "Cluster";
      const posDetails =
        ws.row != null && ws.seat != null ? ` • Fila ${ws.row}, Lugar ${ws.seat}` : "";
      const locString = `${cName}${posDetails}`;
      doc.text(locString, cardX + CARD_W / 2, cardY + 52.5, { align: "center" });

      // 5. Instruction Footer
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.5);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text("Aponte a câmara do CheckCadete App", cardX + CARD_W / 2, cardY + 57.5, {
        align: "center",
      });
    } else {
      // Compact 18 layout
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(27, 11, 63);
      doc.text("42 LUANDA", cardX + 3, cardY + 4.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.5);
      doc.setTextColor(100, 116, 139);
      doc.text(ws.cluster?.name || "Cluster", cardX + CARD_W - 3, cardY + 4.5, { align: "right" });

      // QR Image centered
      const qrX = cardX + (CARD_W - QR_SIZE) / 2;
      const qrY = cardY + 6.5;
      doc.addImage(qrDataUrl, "PNG", qrX, qrY, QR_SIZE, QR_SIZE);

      // Hostname
      doc.setFont("courier", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(ws.host.toUpperCase(), cardX + CARD_W / 2, cardY + 33.5, { align: "center" });

      // Position
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6);
      doc.setTextColor(71, 85, 105);
      const posText =
        ws.row != null && ws.seat != null ? `Fila ${ws.row} • Lugar ${ws.seat}` : "CheckCadete";
      doc.text(posText, cardX + CARD_W / 2, cardY + 38, { align: "center" });
    }
  }

  // 4. Save and trigger download
  const safeClusterSlug = clusterName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const fileName = `etiquetas-qr-postos-${safeClusterSlug}.pdf`;
  doc.save(fileName);

  return { total, pages: totalPages };
}
