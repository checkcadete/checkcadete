import { jsPDF } from "jspdf";
import { downloadCsv, toCsv } from "./csv";
import {
  downloadBlob,
  drawPdfHeader,
  drawPdfStatBoxes,
  drawPdfTable,
  finalizePdf,
  loadPdfBrand,
  pdfContentWidth,
} from "./pdf-kit";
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
  const brand = await loadPdfBrand();
  const usableWidth = pdfContentWidth(pdf); // 267mm

  const fromPart = sanitizeFilePart(report.period.from);
  const toPart = sanitizeFilePart(report.period.to);
  const cursusId = report.filters.cursusId;
  const filename = `refeicoes_${cursusFilePart(cursusId)}_${fromPart}_${toPart}.pdf`;

  const subtitle = `${cursusId ? `Estudantes do cursus ${cursusId}` : "Estudantes de todos os cursus"}  ·  Período: ${formatLuandaDate(fromPart)} até ${formatLuandaDate(toPart)}`;
  const redrawHeader = () =>
    drawPdfHeader(pdf, brand, "Relatório de refeições recebidas", subtitle);

  let cursorY = redrawHeader();

  // Cartões de resumo: totais e um por mês
  const stats = [
    { label: "Estudantes", value: String(report.totals.students) },
    { label: "Refeições servidas", value: String(report.totals.mealsServed) },
    { label: "Preparadas", value: String(report.totals.quantity) },
    { label: "Total recebidas", value: String(report.totals.receptions) },
    { label: "Sobraram", value: String(report.totals.remaining) },
  ];
  const withYear = monthsSpanYears(report.months);
  report.months.forEach((m) => {
    stats.push({
      label: formatMonthLabel(m, { withYear }),
      value: String(report.totals.byMonth[m] ?? 0),
    });
  });
  cursorY = drawPdfStatBoxes(pdf, cursorY, stats);

  // Nº · Login · Nome completo · Email · Situação · [Tipos] · [Meses] · Total
  const typeHeaders = report.mealTypes.map((t) => MEALS_RECIPIENT_TYPE_LABELS[t]?.pdf || t);
  const monthCols = report.months.map((m) => formatMonthLabel(m, { withYear, short: true }));
  const headers = [
    "Nº",
    "Login",
    "Nome completo",
    "Email",
    "Situação",
    ...typeHeaders,
    ...monthCols,
    "Total",
  ];

  const fixedBaseWidths = [9, 20, 52, 48, 22];
  const totalColWidth = 14;
  const fixedSum = fixedBaseWidths.reduce((a, b) => a + b, 0);
  // Sem mínimo fixo: com 5 tipos e 13 meses um mínimo de 10mm empurrava a
  // tabela para fora da página. Os cabeçalhos estreitos são cortados.
  const variableColsCount = typeHeaders.length + monthCols.length;
  const varColWidth = (usableWidth - fixedSum - totalColWidth) / (variableColsCount || 1);
  const colWidths = [
    ...fixedBaseWidths,
    ...typeHeaders.map(() => varColWidth),
    ...monthCols.map(() => varColWidth),
    totalColWidth,
  ];

  drawPdfTable(
    pdf,
    cursorY,
    headers,
    colWidths,
    report.students.map((student) => [
      String(student.position),
      student.login,
      student.displayName,
      student.email,
      formatSituation(student.situation),
      ...report.mealTypes.map((t) => String(student.byType[t] ?? 0)),
      ...report.months.map((m) => String(student.byMonth[m] ?? 0)),
      String(student.total),
    ]),
    redrawHeader,
    { fontSize: 6.5, rowHeight: 6.2, boldColumns: [headers.length - 1] },
  );

  const generatedAt = report.generatedAt ? new Date(report.generatedAt) : new Date();
  finalizePdf(pdf, brand, Number.isNaN(generatedAt.getTime()) ? new Date() : generatedAt);
  downloadBlob(pdf.output("blob"), filename);
}
