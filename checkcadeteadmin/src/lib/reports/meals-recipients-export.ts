import { jsPDF } from "jspdf";
import { downloadCsv, toCsv } from "./csv";
import { downloadBlob, loadPdfLogo } from "./pdf-kit";
import type {
  MealsRecipientsReport,
  MealsReceptionsResponse,
  MealsRecipientSituation,
} from "./types";
import type { MealType } from "@/lib/meals/types";

export const MEALS_RECIPIENT_TYPE_LABELS: Record<MealType, { pdf: string; csv: string }> = {
  BREAKFAST: { pdf: "Peq. almoço", csv: "Pequeno almoço" },
  MORNING_SNACK: { pdf: "Lanche manhã", csv: "Lanche da manhã" },
  LUNCH: { pdf: "Almoço", csv: "Almoço" },
  AFTERNOON_SNACK: { pdf: "Lanche tarde", csv: "Lanche da tarde" },
  DINNER: { pdf: "Jantar", csv: "Jantar" },
};

export const SITUATION_LABELS: Record<string, string> = {
  ACTIVE: "Ativo",
  INACTIVE: "Inativo",
  NOT_IN_CURSUS: "Fora do cursus",
  STAFF: "Staff",
};

export function formatSituation(situation: MealsRecipientSituation): string {
  if (!situation) return "—";
  return SITUATION_LABELS[situation] || situation;
}

export function formatLuandaDateTime(isoString?: string | null): string {
  if (!isoString) return "";
  try {
    return new Intl.DateTimeFormat("pt-AO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Luanda",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatLuandaDate(isoStringOrDate?: string | null): string {
  if (!isoStringOrDate) return "";
  try {
    // Se for no formato YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoStringOrDate)) {
      const [year, month, day] = isoStringOrDate.split("-");
      return `${day}/${month}/${year}`;
    }
    return new Intl.DateTimeFormat("pt-AO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Africa/Luanda",
    }).format(new Date(isoStringOrDate));
  } catch {
    return isoStringOrDate;
  }
}

/**
 * Rótulo de um mês (YYYY-MM). O período pode ir até 366 dias, por isso o mesmo
 * mês pode aparecer em dois anos: passe `withYear` quando os meses do
 * relatório atravessam anos, para as colunas não ficarem repetidas.
 */
export function formatMonthLabel(
  yearMonth: string,
  { withYear = false, short = false }: { withYear?: boolean; short?: boolean } = {},
): string {
  const [year, month] = yearMonth.split("-").map(Number);
  if (!year || !month) return yearMonth;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString("pt-AO", {
    month: short ? "short" : "long",
    ...(withYear ? { year: short ? "2-digit" : "numeric" } : {}),
  });
}

/** Os meses do relatório atravessam mais de um ano? */
export function monthsSpanYears(months: string[]): boolean {
  return new Set(months.map((m) => m.slice(0, 4))).size > 1;
}

/**
 * Data YYYY-MM-DD no fuso de Luanda. O backend devolve o período em UTC
 * (`toISOString`), por isso o início 00:00+01:00 chega como 23:00Z do dia
 * anterior: cortar a string ISO dava o dia errado no nome do ficheiro.
 */
function luandaIsoDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10).replace(/[^0-9-]/g, "");
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Luanda",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function sanitizeFilePart(str: string): string {
  return luandaIsoDate(str);
}

/** Parte do nome do ficheiro com o cursus filtrado; sem filtro são todos. */
function cursusFilePart(cursusId: number | null): string {
  return cursusId ? `cursus${cursusId}` : "todos-cursus";
}

/**
 * Gera e transfere o CSV de resumo por estudante (uma linha por estudante).
 */
export function exportMealsRecipientsSummaryCsv(report: MealsRecipientsReport): void {
  const fromPart = sanitizeFilePart(report.period.from);
  const toPart = sanitizeFilePart(report.period.to);
  const filename = `refeicoes_${cursusFilePart(report.filters.cursusId)}_${fromPart}_${toPart}.csv`;

  // Colunas de tipo
  const mealTypeHeaders = report.mealTypes.map(
    (type) => MEALS_RECIPIENT_TYPE_LABELS[type]?.csv || type,
  );

  // Colunas de mês
  const withYear = monthsSpanYears(report.months);
  const monthHeaders = report.months.map((m) => formatMonthLabel(m, { withYear }));

  const headers = [
    "Nº",
    "Intra ID",
    "Login",
    "Nome completo",
    "Email",
    "Nível",
    "Situação",
    ...mealTypeHeaders,
    ...monthHeaders,
    "Total",
    "Primeira refeição",
    "Última refeição",
  ];

  const rows = report.students.map((student) => {
    const mealCounts = report.mealTypes.map((type) => student.byType[type] ?? 0);
    const monthCounts = report.months.map((m) => student.byMonth[m] ?? 0);

    return [
      student.position,
      student.intraId,
      student.login,
      student.displayName,
      student.email,
      // Vírgula decimal, como nos restantes CSV do backoffice
      student.level != null ? student.level.toFixed(2).replace(".", ",") : "",
      formatSituation(student.situation),
      ...mealCounts,
      ...monthCounts,
      student.total,
      formatLuandaDateTime(student.firstReceivedAt),
      formatLuandaDateTime(student.lastReceivedAt),
    ];
  });

  const csvContent = toCsv(headers, rows);
  downloadCsv(filename, csvContent);
}

/**
 * Gera e transfere o CSV de detalhe (uma linha por refeição recebida).
 */
export function exportMealsReceptionsDetailCsv(data: MealsReceptionsResponse): void {
  const fromPart = sanitizeFilePart(data.period.from);
  const toPart = sanitizeFilePart(data.period.to);
  const filename = `refeicoes_${cursusFilePart(data.filters.cursusId)}_${fromPart}_${toPart}_detalhe.csv`;

  const headers = [
    "Data",
    "Hora",
    "Refeição",
    "Prato",
    "Hora recebida",
    "Intra ID",
    "Login",
    "Nome completo",
  ];

  const rows = data.receptions.map((rec) => [
    formatLuandaDate(rec.servedDate),
    rec.servedTime,
    MEALS_RECIPIENT_TYPE_LABELS[rec.mealType]?.csv || rec.mealType,
    rec.mealName,
    rec.receivedTime,
    rec.intraId,
    rec.login,
    rec.displayName,
  ]);

  const csvContent = toCsv(headers, rows);
  downloadCsv(filename, csvContent);
}

/**
 * Gera e transfere o PDF do relatório de refeições recebidas (A4 Horizontal).
 */
export async function exportMealsRecipientsPdf(report: MealsRecipientsReport): Promise<void> {
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const PAGE_WIDTH = 297;
  const PAGE_HEIGHT = 210;
  const MARGIN = 12;
  const USABLE_WIDTH = PAGE_WIDTH - MARGIN * 2; // 273mm

  let logoDataUrl: string | null = null;
  try {
    logoDataUrl = await loadPdfLogo();
  } catch {
    logoDataUrl = null;
  }

  const fromPart = sanitizeFilePart(report.period.from);
  const toPart = sanitizeFilePart(report.period.to);
  const cursusId = report.filters.cursusId;
  const filename = `refeicoes_${cursusFilePart(cursusId)}_${fromPart}_${toPart}.pdf`;

  const redrawHeader = (): number => {
    pdf.setFillColor(250, 250, 250);
    pdf.rect(0, 0, PAGE_WIDTH, 26, "F");
    pdf.setDrawColor(210, 210, 210);
    pdf.line(0, 26, PAGE_WIDTH, 26);

    if (logoDataUrl) {
      pdf.addImage(logoDataUrl, "PNG", MARGIN, 5, 26, 12);
    } else {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.setTextColor(20, 232, 196);
      pdf.text("42 LUANDA", MARGIN, 15);
    }

    pdf.setTextColor(30, 30, 30);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text("RELATÓRIO DE REFEIÇÕES RECEBIDAS", PAGE_WIDTH - MARGIN, 11, { align: "right" });

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.setTextColor(80, 80, 80);
    const subtitle = `${cursusId ? `Estudantes do cursus ${cursusId}` : "Estudantes de todos os cursus"}  •  Período: ${formatLuandaDate(fromPart)} até ${formatLuandaDate(toPart)}`;
    pdf.text(subtitle, PAGE_WIDTH - MARGIN, 17, { align: "right" });

    return 34;
  };

  let cursorY = redrawHeader();

  // Summary Stat Cards
  const stats = [
    { label: "Estudantes", value: String(report.totals.students) },
    { label: "Refeições Servidas", value: String(report.totals.mealsServed) },
    { label: "Preparadas", value: String(report.totals.quantity) },
    { label: "Total Recebidas", value: String(report.totals.receptions) },
    { label: "Sobraram", value: String(report.totals.remaining) },
  ];

  // Adicionar meses
  const withYear = monthsSpanYears(report.months);
  report.months.forEach((m) => {
    const monthRec = report.totals.byMonth[m] ?? 0;
    stats.push({ label: formatMonthLabel(m, { withYear }), value: String(monthRec) });
  });

  const gap = 3;
  const boxHeight = 15;
  const boxWidth = (USABLE_WIDTH - gap * (stats.length - 1)) / stats.length;

  stats.forEach((stat, index) => {
    const x = MARGIN + index * (boxWidth + gap);
    pdf.setFillColor(252, 252, 252);
    pdf.roundedRect(x, cursorY, boxWidth, boxHeight, 1, 1, "F");
    pdf.setDrawColor(215, 215, 215);
    pdf.roundedRect(x, cursorY, boxWidth, boxHeight, 1, 1, "S");

    pdf.setTextColor(30, 30, 30);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10.5);
    pdf.text(stat.value, x + boxWidth / 2, cursorY + 7, { align: "center", maxWidth: boxWidth - 2 });

    pdf.setTextColor(85, 85, 85);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6);
    pdf.text(stat.label, x + boxWidth / 2, cursorY + 12, { align: "center", maxWidth: boxWidth - 2 });
  });

  cursorY += boxHeight + 6;

  // Table Columns
  // Nº · Login · Nome completo · Email · Situação · [Meal types] · [Months] · Total
  const typeHeaders = report.mealTypes.map((t) => MEALS_RECIPIENT_TYPE_LABELS[t]?.pdf || t);
  const monthCols = report.months.map((m) => formatMonthLabel(m, { withYear, short: true }));

  const baseHeaders = ["Nº", "Login", "Nome completo", "Email", "Situação"];
  const endHeaders = ["Total"];
  const allHeaders = [...baseHeaders, ...typeHeaders, ...monthCols, ...endHeaders];

  // Column widths proportional to available width (273mm total)
  // Nº: 10, Login: 24, Nome: 55, Email: 50, Situação: 24, Total: 16
  // Remaining width distributed across types and months
  const fixedBaseWidths = [9, 20, 52, 48, 22]; // sum = 151
  const totalColWidth = 14;
  const remainingWidth = USABLE_WIDTH - 151 - totalColWidth; // ~108mm
  const variableColsCount = typeHeaders.length + monthCols.length;
  // Sem mínimo fixo: com 5 tipos e 13 meses um mínimo de 10mm empurrava a
  // tabela para fora da página. Os cabeçalhos estreitos são cortados por clip().
  const varColWidth = remainingWidth / (variableColsCount || 1);

  const colWidths = [
    ...fixedBaseWidths,
    ...typeHeaders.map(() => varColWidth),
    ...monthCols.map(() => varColWidth),
    totalColWidth,
  ];

  const rowHeight = 6.2;
  const headerHeight = 7.5;

  const clip = (text: string, maxWidth: number): string => {
    if (maxWidth <= 0) return "";
    if (pdf.getTextWidth(text) <= maxWidth) return text;
    let b = 0;
    let c = text.length;
    while (b < c) {
      const m = Math.ceil((b + c) / 2);
      if (pdf.getTextWidth(text.slice(0, m) + "...") <= maxWidth) b = m;
      else c = m - 1;
    }
    return b > 0 ? text.slice(0, b).trimEnd() + "..." : "";
  };

  const drawTableHeader = () => {
    pdf.setFillColor(236, 236, 236);
    pdf.rect(MARGIN, cursorY, USABLE_WIDTH, headerHeight, "F");
    pdf.setDrawColor(200, 200, 200);
    pdf.line(MARGIN, cursorY + headerHeight, MARGIN + USABLE_WIDTH, cursorY + headerHeight);

    pdf.setTextColor(40, 40, 40);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.5);

    let x = MARGIN;
    allHeaders.forEach((h, idx) => {
      pdf.text(clip(h, colWidths[idx] - 2), x + 1.5, cursorY + 5);
      x += colWidths[idx];
    });

    cursorY += headerHeight;
  };

  drawTableHeader();

  report.students.forEach((student, rowIndex) => {
    if (cursorY + rowHeight > PAGE_HEIGHT - MARGIN - 8) {
      pdf.addPage();
      cursorY = redrawHeader();
      drawTableHeader();
    }

    if (rowIndex % 2 === 1) {
      pdf.setFillColor(250, 250, 250);
      pdf.rect(MARGIN, cursorY, USABLE_WIDTH, rowHeight, "F");
    }

    pdf.setDrawColor(230, 230, 230);
    pdf.line(MARGIN, cursorY + rowHeight, MARGIN + USABLE_WIDTH, cursorY + rowHeight);

    const typeValues = report.mealTypes.map((t) => String(student.byType[t] ?? 0));
    const monthValues = report.months.map((m) => String(student.byMonth[m] ?? 0));

    const rowCells = [
      String(student.position),
      student.login,
      student.displayName,
      student.email,
      formatSituation(student.situation),
      ...typeValues,
      ...monthValues,
      String(student.total),
    ];

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.setTextColor(60, 60, 60);

    let x = MARGIN;
    rowCells.forEach((cell, idx) => {
      const isTotal = idx === rowCells.length - 1;
      if (isTotal) {
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(20, 20, 20);
      } else {
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(60, 60, 60);
      }
      pdf.text(clip(cell, colWidths[idx] - 2), x + 1.5, cursorY + 4.2);
      x += colWidths[idx];
    });

    cursorY += rowHeight;
  });

  // Footer on each page
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    pdf.setPage(p);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.setTextColor(120, 120, 120);
    pdf.text(
      `42 Luanda  •  CheckCadete  •  Gerado em ${formatLuandaDateTime(report.generatedAt)}`,
      MARGIN,
      PAGE_HEIGHT - 6,
    );
    pdf.text(`Página ${p} de ${totalPages}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 6, {
      align: "right",
    });
  }

  downloadBlob(pdf.output("blob"), filename);
}
