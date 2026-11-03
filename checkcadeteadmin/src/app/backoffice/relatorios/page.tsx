"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge, BadgeVariant } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import { Avatar } from "@/components/ui/Avatar";
import { Grid, Col } from "@/components/layout/Grid";
import { toReportRange, type ReportPeriod as ReportPeriodValue } from "@/lib/reports/events-report";
import {
  fetchAllEventAttendees,
  fetchEventsReport,
  fetchMealsRatings,
  fetchMealsReport,
  fetchMealsTimeline,
  formatTimelineDate,
  suggestTimelineGroupBy,
} from "@/lib/reports/client";
import type {
  EventAttendee,
  EventsReport,
  MealsRatings,
  MealsReport,
  MealsReportFilters,
  MealsTimeline,
  TimelineGroupBy,
} from "@/lib/reports/types";
import { MEAL_TYPE_LABELS, type MealType } from "@/lib/meals/types";
import { fetchCourses } from "@/lib/courses/client";
import { downloadCsv, toCsv } from "@/lib/reports/csv";
import type { Course } from "@/lib/courses/types";
import type { jsPDF } from "jspdf";
import { MealsRecipientsSection } from "@/components/reports/MealsRecipientsSection";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ReportCategory = "events" | "meals";
type EventsTab = "dashboard" | "participation" | "attendance";
type MealsTab = "overview" | "byType" | "detailed" | "trends" | "ratings" | "recipients";
type ReportPeriod = ReportPeriodValue;

type ReportAttendee = {
  name: string;
  checkinTime?: string;
  checkoutTime?: string;
};

/** Lista nominal de um evento, carregada só quando se abre o evento. */
type AttendeesState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      present: ReportAttendee[];
      checkinOnly: ReportAttendee[];
      absent: ReportAttendee[];
    };

const formatCheckTime = (value: string | null): string | undefined =>
  value
    ? new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : undefined;

const toReportAttendee = (attendee: EventAttendee): ReportAttendee => ({
  name: attendee.displayName,
  checkinTime: formatCheckTime(attendee.checkedInAt),
  checkoutTime: formatCheckTime(attendee.checkedOutAt),
});

const MEAL_TYPE_OPTIONS = [
  { value: "", label: "Todos os tipos" },
  ...(Object.entries(MEAL_TYPE_LABELS) as [MealType, string][]).map(([value, label]) => ({
    value,
    label,
  })),
];

const GROUP_BY_OPTIONS: { value: TimelineGroupBy; label: string }[] = [
  { value: "day", label: "Dia" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
  { value: "meal", label: "Refeição" },
];

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const CATEGORY_OPTIONS = [
  { value: "events", label: "Participação em Eventos" },
  { value: "meals", label: "Consumo de Refeições" },
];

const PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: "today", label: "Hoje" },
  { value: "yesterday", label: "Ontem" },
  { value: "last7days", label: "Últimos 7 dias" },
  { value: "last30days", label: "Últimos 30 dias" },
  { value: "thisWeek", label: "Esta semana" },
  { value: "lastWeek", label: "Semana passada" },
  { value: "thisMonth", label: "Este mês" },
  { value: "lastMonth", label: "Mês passado" },
  { value: "thisQuarter", label: "Este trimestre" },
  { value: "lastQuarter", label: "Trimestre passado" },
  { value: "thisSemester", label: "Este semestre" },
  { value: "thisYear", label: "Este ano" },
];

const getOccupancyStatus = (rate: number): { label: string; variant: BadgeVariant } => {
  if (rate >= 100) return { label: "Lotado/Sobrelotado", variant: "error" };
  if (rate >= 75) return { label: "Boa Ocupação", variant: "success" };
  if (rate >= 50) return { label: "Ocupação Moderada", variant: "warning" };
  return { label: "Baixa Ocupação", variant: "outline" };
};

type OccupancyPoint = {
  id: string;
  name: string;
  shortName: string;
  date: string;
  participants: number;
  capacity: number;
  rate: number;
};

function AttendeeListSection({
  title,
  icon,
  badgeVariant,
  statusLabel,
  attendees,
  isExpanded,
  onToggle,
  emptyLabel,
  renderMeta,
  avatarClassName,
}: {
  title: string;
  icon: string;
  badgeVariant: BadgeVariant;
  statusLabel: string;
  attendees: ReportAttendee[];
  isExpanded: boolean;
  onToggle: () => void;
  emptyLabel: string;
  renderMeta: (attendee: ReportAttendee) => string;
  avatarClassName: string;
}) {
  const [search, setSearch] = useState("");
  const filteredAttendees = search.trim()
    ? attendees.filter((a) => a.name.toLowerCase().includes(search.trim().toLowerCase()))
    : attendees;
  const visible = isExpanded ? filteredAttendees : filteredAttendees.slice(0, 5);
  const remaining = filteredAttendees.length - visible.length;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Icon name={icon} size="sm" className="text-brand-turquoise" />
        <span className="text-text-primary text-sm font-black uppercase">{title}</span>
        <Badge variant="secondary" size="sm" showPrefix={false}>
          {attendees.length}
        </Badge>
        {attendees.length > 0 && (
          <div className="relative ml-auto w-full sm:w-52">
            <Icon
              name="Search"
              size="xs"
              className="text-text-muted pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por nome..."
              className="bg-secondary/20 border-border/50 text-text-primary w-full rounded-md border py-1.5 pr-2 pl-7 text-xs focus:border-brand-turquoise focus:outline-none"
            />
          </div>
        )}
      </div>

      {attendees.length === 0 ? (
        <div className="text-text-muted flex items-center justify-center gap-2 py-6 text-sm">
          <Icon name="Inbox" size="sm" />
          {emptyLabel}
        </div>
      ) : filteredAttendees.length === 0 ? (
        <div className="text-text-muted flex items-center justify-center gap-2 py-6 text-sm">
          <Icon name="SearchX" size="sm" />
          Nenhum resultado para &quot;{search}&quot;
        </div>
      ) : (
        <div className="divide-border/50 divide-y">
          {visible.map((attendee, idx) => (
            <div key={idx} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar fallback={attendee.name} size="sm" className={avatarClassName} />
                <div className="min-w-0">
                  <p className="text-text-primary text-sm font-bold break-words">{attendee.name}</p>
                  <p className="text-text-secondary text-xs">{renderMeta(attendee)}</p>
                </div>
              </div>
              <Badge variant={badgeVariant} size="sm" showPrefix={false}>
                {statusLabel}
              </Badge>
            </div>
          ))}
        </div>
      )}

      {remaining > 0 && (
        <button
          onClick={onToggle}
          className="text-text-secondary mt-3 flex w-full items-center justify-center gap-1 text-xs font-bold uppercase transition-colors hover:text-brand-turquoise"
        >
          <Icon name="ChevronDown" size="xs" /> Mostrar mais {remaining} usuários
        </button>
      )}
      {isExpanded && attendees.length > 5 && (
        <button
          onClick={onToggle}
          className="text-text-secondary mt-3 flex w-full items-center justify-center gap-1 text-xs font-bold uppercase transition-colors hover:text-brand-turquoise"
        >
          <Icon name="ChevronUp" size="xs" /> Mostrar menos
        </button>
      )}
    </div>
  );
}

function EventChartTooltip({
  active,
  payload,
  metric,
}: {
  active?: boolean;
  payload?: Array<{ payload: OccupancyPoint }>;
  metric: "participants" | "rate";
}) {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: "#1B0B3F",
        border: "1px solid #3E1C7E",
        padding: 12,
        color: "white",
        maxWidth: 260,
      }}
    >
      <div style={{ fontWeight: 900, fontSize: 13 }}>{data.name}</div>
      <div style={{ fontSize: 11, color: "#9186B3", marginTop: 2 }}>{data.date}</div>
      <div style={{ fontSize: 12, color: "#E2D9F3", marginTop: 6 }}>
        Participantes: <strong style={{ color: "#14E8C4" }}>{data.participants}</strong>
      </div>
      <div style={{ fontSize: 12, color: "#E2D9F3" }}>
        Capacidade: <strong>{data.capacity}</strong>
      </div>
      <div style={{ fontSize: 12, color: "#E2D9F3" }}>
        Taxa:{" "}
        <strong style={{ color: metric === "rate" ? "#F59E0B" : "#5B21C4" }}>{data.rate}%</strong>
      </div>
    </div>
  );
}

const MEAL_TYPE_COLORS: Record<string, string> = {
  [MEAL_TYPE_LABELS.BREAKFAST]: "#14E8C4",
  [MEAL_TYPE_LABELS.MORNING_SNACK]: "#A78BFA",
  [MEAL_TYPE_LABELS.LUNCH]: "#3B82F6",
  [MEAL_TYPE_LABELS.AFTERNOON_SNACK]: "#EC4899",
  [MEAL_TYPE_LABELS.DINNER]: "#F59E0B",
};

const getMealTypeColor = (type: string) => MEAL_TYPE_COLORS[type] ?? "#5B21C4";

const getConsumptionStatus = (rate: number): { label: string; variant: BadgeVariant } => {
  if (rate >= 100) return { label: "Excelente", variant: "success" };
  if (rate >= 70) return { label: "Bom", variant: "info" };
  if (rate >= 40) return { label: "Moderado", variant: "warning" };
  return { label: "Baixo", variant: "error" };
};

// ---------------------------------------------------------------------------
// Geração do PDF de "Exportar Relatório" — layout partilhado por Eventos e
// Refeições, seguindo a mesma linguagem visual dos outros exports em PDF do
// backoffice (cabeçalho claro com o logótipo 42 Luanda, cartões de estatística
// e tabelas com cabeçalho cinzento).
// ---------------------------------------------------------------------------

const PDF_PAGE_WIDTH = 210;
const PDF_PAGE_HEIGHT = 297;
const PDF_MARGIN = 15;
const PDF_TABLE_WIDTH = PDF_PAGE_WIDTH - PDF_MARGIN * 2;

const loadPdfLogo = () =>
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

const drawPdfHeader = (pdf: jsPDF, logo: string, title: string, periodLabel: string): number => {
  pdf.setFillColor(27, 11, 63);
  pdf.rect(0, 0, PDF_PAGE_WIDTH, 4, "F");
  pdf.setFillColor(250, 250, 250);
  pdf.rect(0, 4, PDF_PAGE_WIDTH, 30, "F");
  pdf.setDrawColor(190, 190, 190);
  pdf.line(0, 34, PDF_PAGE_WIDTH, 34);
  pdf.addImage(logo, "PNG", PDF_MARGIN, 10, 36, 16.4);
  pdf.setFillColor(20, 232, 196);
  pdf.rect(PDF_PAGE_WIDTH - PDF_MARGIN - 1.5, 10, 1.5, 16, "F");
  pdf.setTextColor(27, 11, 63);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text(title, PDF_PAGE_WIDTH - PDF_MARGIN - 4, 16, { align: "right" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(85, 85, 85);
  pdf.text(
    `Período: ${periodLabel}  •  Emitido em ${new Date().toLocaleString("pt-BR")}`,
    PDF_PAGE_WIDTH - PDF_MARGIN - 4,
    23,
    { align: "right" },
  );
  return 46;
};

const drawPdfSectionTitle = (pdf: jsPDF, y: number, text: string): number => {
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text(text, PDF_MARGIN, y);
  pdf.setDrawColor(20, 232, 196);
  pdf.setLineWidth(0.6);
  pdf.line(PDF_MARGIN, y + 2, PDF_MARGIN + 30, y + 2);
  return y + 9;
};

const drawPdfStatBoxes = (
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
    pdf.setFillColor(20, 232, 196);
    pdf.roundedRect(x, y, boxWidth, 2, 1.5, 1.5, "F");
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

const drawPdfBulletList = (pdf: jsPDF, y: number, title: string, lines: string[]): number => {
  if (lines.length === 0) return y;
  let cursorY = y;
  pdf.setTextColor(35, 35, 35);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text(title, PDF_MARGIN, cursorY);
  cursorY += 6;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(85, 85, 85);
  lines.forEach((line) => {
    const wrapped = pdf.splitTextToSize(`•  ${line}`, PDF_TABLE_WIDTH - 2);
    pdf.text(wrapped, PDF_MARGIN + 2, cursorY);
    cursorY += wrapped.length * 5;
  });
  return cursorY + 4;
};

const drawPdfTable = (
  pdf: jsPDF,
  startY: number,
  headers: string[],
  colWidths: number[],
  rows: string[][],
  redrawHeader: () => number,
): number => {
  let y = startY;
  const headerHeight = 10;
  const cellPadding = 2;
  const lineHeight = 3.4;

  const drawHeaderRow = () => {
    pdf.setFillColor(27, 11, 63);
    pdf.rect(PDF_MARGIN, y, PDF_TABLE_WIDTH, headerHeight, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    let x = PDF_MARGIN;
    headers.forEach((header, index) => {
      pdf.text(header, x + cellPadding, y + 6.5, { maxWidth: colWidths[index] - cellPadding * 2 });
      x += colWidths[index];
    });
    y += headerHeight;
  };

  drawHeaderRow();

  rows.forEach((row, rowIndex) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    const cellLines = row.map((cell, cellIndex) =>
      pdf.splitTextToSize(String(cell), colWidths[cellIndex] - cellPadding * 2),
    );
    const rowHeight = Math.max(
      8,
      Math.max(...cellLines.map((lines) => lines.length)) * lineHeight + 3.5,
    );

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
    let x = PDF_MARGIN;
    cellLines.forEach((lines, cellIndex) => {
      pdf.text(lines, x + cellPadding, y + 5, { maxWidth: colWidths[cellIndex] - cellPadding * 2 });
      x += colWidths[cellIndex];
    });
    pdf.setDrawColor(225, 225, 225);
    pdf.line(PDF_MARGIN, y + rowHeight, PDF_MARGIN + PDF_TABLE_WIDTH, y + rowHeight);
    y += rowHeight;
  });

  return y + 8;
};

const drawPdfFooters = (pdf: jsPDF) => {
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setDrawColor(210, 210, 210);
    pdf.line(PDF_MARGIN, PDF_PAGE_HEIGHT - 11, PDF_PAGE_WIDTH - PDF_MARGIN, PDF_PAGE_HEIGHT - 11);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(110, 110, 110);
    pdf.text("42 Luanda • CheckCadete Admin", PDF_MARGIN, PDF_PAGE_HEIGHT - 6);
    pdf.text(`Página ${page} de ${pages}`, PDF_PAGE_WIDTH - PDF_MARGIN, PDF_PAGE_HEIGHT - 6, {
      align: "right",
    });
  }
};

const ensurePdfSpace = (
  pdf: jsPDF,
  y: number,
  needed: number,
  redrawHeader: () => number,
): number => {
  if (y + needed <= PDF_PAGE_HEIGHT - PDF_MARGIN) return y;
  pdf.addPage();
  return redrawHeader();
};

type MealPoint = {
  id: string;
  name: string;
  type: string;
  quantity: number;
  subscriptions: number;
  remaining: number;
  avgRating: number;
  ratingCount: number;
  rate: number;
  dateLabel: string;
};

type TrendPoint = {
  key: string;
  label: string;
  /** Nome e tipo da refeição — só no agrupamento por refeição. */
  title?: string;
  meals: number;
  quantity: number;
  received: number;
  remaining: number;
  adherenceRate: number;
};

function MealTrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: TrendPoint }>;
}) {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: "#1B0B3F",
        border: "1px solid #3E1C7E",
        padding: 12,
        color: "white",
        maxWidth: 260,
      }}
    >
      <div style={{ fontWeight: 900, fontSize: 13 }}>{data.title ?? data.label}</div>
      <div style={{ fontSize: 11, color: "#9186B3", marginTop: 2 }}>
        {data.title ? data.label : `${data.meals} refeição(ões)`}
      </div>
      <div style={{ fontSize: 12, color: "#E2D9F3", marginTop: 6 }}>
        Levantadas: <strong style={{ color: "#14E8C4" }}>{data.received}</strong> de {data.quantity}
      </div>
      <div style={{ fontSize: 12, color: "#E2D9F3" }}>
        Sobras: <strong style={{ color: "#F59E0B" }}>{data.remaining}</strong>
      </div>
      <div style={{ fontSize: 12, color: "#E2D9F3" }}>
        Adesão: <strong>{data.adherenceRate}%</strong>
      </div>
    </div>
  );
}

function MealTypePieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { type: string; subscriptions: number; percentage: number } }>;
}) {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: "#1B0B3F",
        border: "1px solid #3E1C7E",
        padding: 10,
        color: "white",
      }}
    >
      <div style={{ fontWeight: 900, fontSize: 13 }}>{data.type}</div>
      <div style={{ fontSize: 12, color: "#E2D9F3" }}>
        {data.subscriptions} inscrições ({data.percentage}%)
      </div>
    </div>
  );
}

function RatingDistributionTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { label: string; count: number; percentage: number } }>;
}) {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: "#1B0B3F",
        border: "1px solid #3E1C7E",
        padding: 10,
        color: "white",
      }}
    >
      <div style={{ fontWeight: 900, fontSize: 13 }}>{data.label}</div>
      <div style={{ fontSize: 12, color: "#E2D9F3" }}>
        {data.count} avaliação(ões) ({data.percentage}%)
      </div>
    </div>
  );
}

export default function RelatoriosPage() {
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | "">("");
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<EventsTab>("dashboard");

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGenerated, setIsGenerated] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [period, setPeriod] = useState<ReportPeriod>("last30days");

  const [expandedEvents, setExpandedEvents] = useState<Record<string, boolean>>({});
  const [now] = useState(() => Date.now());

  const [eventsReport, setEventsReport] = useState<EventsReport | null>(null);
  const [mealsData, setMealsData] = useState<MealsReport | null>(null);
  const [mealsTimeline, setMealsTimeline] = useState<MealsTimeline | null>(null);
  const [mealsRatings, setMealsRatings] = useState<MealsRatings | null>(null);

  // Filtros do relatório de refeições.
  const [mealTypeFilter, setMealTypeFilter] = useState<MealType | "">("");
  const [cursusFilter, setCursusFilter] = useState<string>("");
  const [courses, setCourses] = useState<Course[]>([]);

  useEffect(() => {
    if (selectedCategory !== "meals" || courses.length > 0) return;
    let cancelled = false;
    fetchCourses()
      .then((list) => {
        if (!cancelled) setCourses(list);
      })
      // Sem cursos, o filtro fica só com "Todos os cursos".
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selectedCategory, courses.length]);

  const courseOptions = useMemo(
    () => [
      { value: "", label: "Todos os cursos" },
      ...courses.map((course) => ({ value: String(course.id), label: course.name })),
    ],
    [courses],
  );

  const mealFilters = useMemo<MealsReportFilters>(
    () => ({
      type: mealTypeFilter || undefined,
      cursusId: cursusFilter ? Number(cursusFilter) : undefined,
    }),
    [mealTypeFilter, cursusFilter],
  );

  const reportEvents = useMemo(() => eventsReport?.events ?? [], [eventsReport]);

  const attendanceSummary = useMemo(() => {
    const totals = eventsReport?.totals;
    return {
      events: totals?.events ?? 0,
      registered: totals?.registered ?? 0,
      present: totals?.present ?? 0,
      checkinOnly: totals?.checkinOnly ?? 0,
      absent: totals?.absent ?? 0,
      avgRate: totals?.attendanceRate ?? 0,
    };
  }, [eventsReport]);

  const occupancyData = useMemo<OccupancyPoint[]>(
    () =>
      reportEvents.map((e) => ({
        id: String(e.id),
        name: e.name,
        shortName: e.name.length > 16 ? `${e.name.slice(0, 16)}…` : e.name,
        date: new Date(e.beginAt).toLocaleDateString("pt-BR"),
        participants: e.subscribers,
        capacity: e.capacity,
        rate: e.occupancyRate,
      })),
    [reportEvents],
  );

  const occupancyBuckets = eventsReport?.occupancyBuckets ?? {
    full: 0,
    good: 0,
    moderate: 0,
    low: 0,
  };

  const executiveSummary = useMemo(() => {
    const totals = eventsReport?.totals;
    const totalEvents = totals?.events ?? 0;
    const avgOccupancyRate = totals?.averageOccupancyRate ?? 0;
    const avgRating = totals?.averageRating ?? 0;
    const fullEvents = eventsReport?.occupancyBuckets.full ?? 0;

    const capacityById = new Map(reportEvents.map((e) => [e.id, e.capacity]));
    const toHighlight = (e: EventsReport["topEvents"][number]) => ({
      id: String(e.id),
      name: e.name,
      participants: e.participants,
      rate: e.occupancyRate,
      capacity: capacityById.get(e.id) ?? 0,
    });

    // As regras dos alertas são de apresentação — os números vêm do servidor.
    const insights: { icon: string; tone: "warning" | "success" | "info"; message: string }[] = [];
    if (totalEvents === 0) {
      insights.push({
        icon: "Info",
        tone: "info",
        message: "Nenhum evento concluído no período selecionado.",
      });
    } else {
      if (avgOccupancyRate < 50) {
        insights.push({
          icon: "AlertTriangle",
          tone: "warning",
          message: "Taxa de ocupação média está abaixo de 50%",
        });
      }
      if (fullEvents > 0) {
        insights.push({
          icon: "AlertTriangle",
          tone: "warning",
          message: `${fullEvents} evento(s) lotado(s) — considere aumentar a capacidade`,
        });
      }
      if (avgRating >= 4.5) {
        insights.push({
          icon: "Sparkles",
          tone: "success",
          message: `Avaliação média excelente (${avgRating.toFixed(1)})`,
        });
      }
      if (insights.length === 0) {
        insights.push({
          icon: "CheckCircle2",
          tone: "success",
          message: "Nenhum alerta para o período selecionado.",
        });
      }
    }

    return {
      totalEvents,
      totalParticipants: totals?.participants ?? 0,
      avgOccupancyRate,
      avgRating,
      topEvents: (eventsReport?.topEvents ?? []).map(toHighlight),
      attentionEvents: (eventsReport?.attentionEvents ?? []).map(toHighlight),
      insights,
    };
  }, [eventsReport, reportEvents]);

  const toggleExpandedEvent = (eventId: string) => {
    setExpandedEvents((prev) => ({ ...prev, [eventId]: !prev[eventId] }));
  };

  // Listas nominais por evento (GET /reports/events/:id/attendees), pedidas
  // só quando o evento é aberto no Relatório de Presença.
  const [attendeesByEvent, setAttendeesByEvent] = useState<Record<number, AttendeesState>>({});
  const [openEvents, setOpenEvents] = useState<Record<number, boolean>>({});

  const loadAttendees = async (eventId: number) => {
    setAttendeesByEvent((prev) => ({ ...prev, [eventId]: { status: "loading" } }));
    try {
      const attendees = await fetchAllEventAttendees(eventId);
      const pick = (status: EventAttendee["status"]) =>
        attendees.filter((a) => a.status === status).map(toReportAttendee);
      setAttendeesByEvent((prev) => ({
        ...prev,
        [eventId]: {
          status: "ready",
          present: pick("present"),
          checkinOnly: pick("checkinonly"),
          absent: pick("absent"),
        },
      }));
    } catch (error) {
      setAttendeesByEvent((prev) => ({
        ...prev,
        [eventId]: {
          status: "error",
          message: errorMessage(error, "Não foi possível carregar os participantes."),
        },
      }));
    }
  };

  const toggleEventAttendees = (eventId: number) => {
    const willOpen = !openEvents[eventId];
    setOpenEvents((prev) => ({ ...prev, [eventId]: willOpen }));
    const current = attendeesByEvent[eventId];
    if (willOpen && (!current || current.status === "error")) {
      void loadAttendees(eventId);
    }
  };

  const [mealsSubTab, setMealsSubTab] = useState<MealsTab>("overview");

  const mealsReport = useMemo(() => {
    const meals: MealPoint[] = (mealsData?.meals ?? []).map((m) => ({
      id: m.id,
      name: m.name,
      type: MEAL_TYPE_LABELS[m.type] ?? m.type,
      quantity: m.quantity,
      subscriptions: m.received,
      remaining: m.remaining,
      avgRating: m.averageRating,
      ratingCount: m.ratingCount,
      rate: m.adherenceRate,
      dateLabel: new Date(m.createdAt).toLocaleDateString("pt-BR"),
    }));
    const mealsById = new Map(meals.map((m) => [m.id, m]));

    const byType = (mealsData?.byType ?? []).map((t) => ({
      type: MEAL_TYPE_LABELS[t.type] ?? t.type,
      count: t.meals,
      quantity: t.quantity,
      subscriptions: t.received,
      adherenceRate: t.adherenceRate,
      avgRating: t.averageRating,
      ratingCount: t.ratingCount,
      percentage: t.percentage,
    }));

    const highlights = mealsData?.highlights;
    const mostConsumed = highlights?.mostConsumedType
      ? byType.find((t) => t.type === MEAL_TYPE_LABELS[highlights.mostConsumedType!])
      : undefined;

    return {
      totalMeals: mealsData?.totals.meals ?? 0,
      totalSubscriptions: mealsData?.totals.received ?? 0,
      totalQuantity: mealsData?.totals.quantity ?? 0,
      totalRemaining: mealsData?.totals.remaining ?? 0,
      avgConsumptionRate: mealsData?.totals.adherenceRate ?? 0,
      overallAvgRating: mealsData?.totals.averageRating ?? 0,
      unratedMeals: mealsData?.totals.unratedMeals ?? 0,
      top5: (mealsData?.top ?? [])
        .map((t) => mealsById.get(t.id))
        .filter((m): m is MealPoint => m !== undefined),
      byType,
      // O gráfico circular só mostra fatias com levantamentos.
      byTypeChart: byType.filter((t) => t.subscriptions > 0),
      detailed: meals,
      mostConsumedType: mostConsumed
        ? { type: mostConsumed.type, subscriptions: mostConsumed.subscriptions }
        : null,
      topByReceived: highlights?.topByReceived ?? null,
      bestRated: highlights?.bestRated ?? null,
    };
  }, [mealsData]);

  const [timelineGroupBy, setTimelineGroupBy] = useState<TimelineGroupBy>("day");
  const [isTimelineLoading, setIsTimelineLoading] = useState(false);

  const trendData = useMemo<TrendPoint[]>(() => {
    if (!mealsTimeline) return [];
    const { groupBy } = mealsTimeline;
    return mealsTimeline.points.map((p, index) => ({
      key: p.mealId ?? `${p.date}-${index}`,
      label: formatTimelineDate(p.date, groupBy),
      title:
        groupBy === "meal" && p.name
          ? `${p.name}${p.type ? ` · ${MEAL_TYPE_LABELS[p.type]}` : ""}`
          : undefined,
      meals: p.meals,
      quantity: p.quantity,
      received: p.received,
      remaining: p.remaining,
      adherenceRate: p.adherenceRate,
    }));
  }, [mealsTimeline]);

  const changeTimelineGroupBy = async (groupBy: TimelineGroupBy) => {
    setTimelineGroupBy(groupBy);
    setIsTimelineLoading(true);
    try {
      setMealsTimeline(await fetchMealsTimeline(toReportRange(period, now), groupBy, mealFilters));
    } catch (error) {
      setReportError(errorMessage(error, "Não foi possível carregar a tendência de consumo."));
    } finally {
      setIsTimelineLoading(false);
    }
  };

  const ratingDistribution = useMemo(() => {
    const total = mealsRatings?.ratingCount ?? 0;
    return [5, 4, 3, 2, 1].map((rating) => {
      const count = mealsRatings?.distribution.find((d) => d.rating === rating)?.count ?? 0;
      return {
        label: `${rating} estrela${rating > 1 ? "s" : ""}`,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });
  }, [mealsRatings]);

  const [eventSearch, setEventSearch] = useState("");
  const filteredReportEvents = useMemo(() => {
    const term = eventSearch.trim().toLowerCase();
    if (!term) return reportEvents;
    return reportEvents.filter((event) => {
      const dateLabel = new Date(event.beginAt).toLocaleDateString("pt-BR");
      return event.name.toLowerCase().includes(term) || dateLabel.includes(term);
    });
  }, [reportEvents, eventSearch]);

  const handleGenerateReport = async () => {
    if (!selectedCategory) {
      setCategoryError("Selecione o tipo de relatório antes de gerar.");
      return;
    }

    setIsGenerating(true);
    setReportError(null);
    const range = toReportRange(period, now);

    try {
      if (selectedCategory === "meals") {
        const groupBy = suggestTimelineGroupBy(range);
        const [report, timeline, ratings] = await Promise.all([
          fetchMealsReport(range, mealFilters),
          fetchMealsTimeline(range, groupBy, mealFilters),
          fetchMealsRatings(range, 10, mealFilters),
        ]);
        setMealsData(report);
        setMealsTimeline(timeline);
        setMealsRatings(ratings);
        setTimelineGroupBy(groupBy);
      } else {
        setEventsReport(await fetchEventsReport(range));
        setExpandedEvents({});
        setOpenEvents({});
        setAttendeesByEvent({});
      }
    } catch (error) {
      setReportError(
        errorMessage(
          error,
          selectedCategory === "meals"
            ? "Não foi possível carregar o relatório de refeições."
            : "Não foi possível carregar o relatório de eventos.",
        ),
      );
    }

    setIsGenerating(false);
    setIsGenerated(true);
  };

  const handleReset = () => {
    setIsGenerated(false);
    setReportError(null);
    setEventsReport(null);
    setMealsData(null);
    setMealsTimeline(null);
    setMealsRatings(null);
    setOpenEvents({});
    setAttendeesByEvent({});
  };

  const [isPdfExporting, setIsPdfExporting] = useState(false);

  const exportReportPdf = async () => {
    if (!isGenerated) return;
    setIsPdfExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const logo = await loadPdfLogo();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const periodLabel = PERIOD_OPTIONS.find((p) => p.value === period)?.label ?? "";
      const title =
        selectedCategory === "events" ? "RELATÓRIO DE EVENTOS" : "RELATÓRIO DE REFEIÇÕES";
      const redrawHeader = () => drawPdfHeader(pdf, logo, title, periodLabel);

      let y = redrawHeader();

      if (selectedCategory === "events") {
        y = drawPdfSectionTitle(pdf, y, "Dashboard Executivo");
        y = drawPdfStatBoxes(pdf, y, [
          { label: "TOTAL DE EVENTOS", value: String(executiveSummary.totalEvents) },
          { label: "TOTAL DE PARTICIPANTES", value: String(executiveSummary.totalParticipants) },
          { label: "TAXA DE OCUPAÇÃO", value: `${executiveSummary.avgOccupancyRate}%` },
          {
            label: "AVALIAÇÃO MÉDIA",
            value: executiveSummary.avgRating > 0 ? executiveSummary.avgRating.toFixed(1) : "0",
          },
        ]);

        y = drawPdfBulletList(
          pdf,
          y,
          "Alertas e Insights",
          executiveSummary.insights.map((insight) => insight.message),
        );

        y = ensurePdfSpace(pdf, y, 40, redrawHeader);
        y = drawPdfSectionTitle(pdf, y, "Detalhes dos Eventos");
        y = drawPdfTable(
          pdf,
          y,
          ["#", "EVENTO", "DATA", "PARTICIP.", "CAPACIDADE", "TAXA", "STATUS"],
          [8, 57, 20, 22, 24, 16, PDF_TABLE_WIDTH - (8 + 57 + 20 + 22 + 24 + 16)],
          [...occupancyData]
            .sort((a, b) => b.participants - a.participants)
            .map((event, index) => [
              String(index + 1),
              event.name,
              event.date,
              String(event.participants),
              String(event.capacity),
              `${event.rate}%`,
              getOccupancyStatus(event.rate).label,
            ]),
          redrawHeader,
        );

        y = ensurePdfSpace(pdf, y, 40, redrawHeader);
        y = drawPdfSectionTitle(pdf, y, "Resumo de Presença");
        y = drawPdfStatBoxes(pdf, y, [
          { label: "EVENTOS", value: String(attendanceSummary.events) },
          { label: "REGISTADOS", value: String(attendanceSummary.registered) },
          { label: "PRESENTES", value: String(attendanceSummary.present) },
          { label: "CHECK-IN APENAS", value: String(attendanceSummary.checkinOnly) },
          { label: "AUSENTES", value: String(attendanceSummary.absent) },
        ]);

        y = drawPdfSectionTitle(pdf, y, "Presença por Evento");
        y = drawPdfTable(
          pdf,
          y,
          ["EVENTO", "DATA", "REGISTADOS", "PRESENTES", "CHECK-IN", "AUSENTES", "TAXA"],
          [46, 20, 24, 22, 22, 22, PDF_TABLE_WIDTH - (46 + 20 + 24 + 22 + 22 + 22)],
          reportEvents.map((event) => [
            event.name,
            new Date(event.beginAt).toLocaleDateString("pt-BR"),
            String(event.registered),
            String(event.present),
            String(event.checkinOnly),
            String(event.absent),
            `${event.attendanceRate}%`,
          ]),
          redrawHeader,
        );
      } else {
        y = drawPdfSectionTitle(pdf, y, "Estatísticas Gerais");
        y = drawPdfStatBoxes(pdf, y, [
          { label: "TOTAL DE REFEIÇÕES", value: String(mealsReport.totalMeals) },
          { label: "TOTAL DE INSCRIÇÕES", value: String(mealsReport.totalSubscriptions) },
          { label: "TAXA DE CONSUMO MÉDIA", value: `${mealsReport.avgConsumptionRate}%` },
          {
            label: "AVALIAÇÃO MÉDIA",
            value: mealsReport.overallAvgRating > 0 ? mealsReport.overallAvgRating.toFixed(1) : "0",
          },
        ]);

        const highlightLines: string[] = [];
        if (mealsReport.mostConsumedType) {
          highlightLines.push(
            `Categoria mais consumida: ${mealsReport.mostConsumedType.type} (${mealsReport.mostConsumedType.subscriptions} porções)`,
          );
        }
        if (mealsReport.topByReceived) {
          highlightLines.push(
            `Refeição mais levantada: ${mealsReport.topByReceived.name} (${mealsReport.topByReceived.received} porções)`,
          );
        }
        if (mealsReport.bestRated) {
          highlightLines.push(
            `Melhor avaliada: ${mealsReport.bestRated.name} (${mealsReport.bestRated.averageRating.toFixed(1)})`,
          );
        }
        highlightLines.push(
          `Porções preparadas: ${mealsReport.totalQuantity} • Sobras: ${mealsReport.totalRemaining} • Sem avaliação: ${mealsReport.unratedMeals} refeição(ões)`,
        );
        y = drawPdfBulletList(pdf, y, "Destaques", highlightLines);

        y = ensurePdfSpace(pdf, y, 40, redrawHeader);
        y = drawPdfSectionTitle(pdf, y, "Análise por Tipo de Refeição");
        y = drawPdfTable(
          pdf,
          y,
          ["CATEGORIA", "REFEIÇÕES", "PORÇÕES", "INSCRIÇÕES", "ADESÃO", "% DO TOTAL", "AVALIAÇÃO"],
          [40, 22, 22, 24, 20, 24, PDF_TABLE_WIDTH - (40 + 22 + 22 + 24 + 20 + 24)],
          mealsReport.byType.map((t) => [
            t.type,
            String(t.count),
            String(t.quantity),
            String(t.subscriptions),
            `${t.adherenceRate}%`,
            `${t.percentage}%`,
            t.avgRating > 0 ? t.avgRating.toFixed(1) : "-",
          ]),
          redrawHeader,
        );

        y = ensurePdfSpace(pdf, y, 40, redrawHeader);
        y = drawPdfSectionTitle(pdf, y, "Relatório Detalhado por Refeição");
        drawPdfTable(
          pdf,
          y,
          ["REFEIÇÃO", "CATEGORIA", "DATA", "PORÇÕES", "INSCR.", "SOBRAS", "TAXA", "STATUS"],
          [30, 22, 18, 16, 14, 15, 14, PDF_TABLE_WIDTH - (30 + 22 + 18 + 16 + 14 + 15 + 14)],
          mealsReport.detailed.map((meal) => [
            meal.name,
            meal.type,
            meal.dateLabel,
            String(meal.quantity),
            String(meal.subscriptions),
            String(meal.remaining),
            `${meal.rate}%`,
            getConsumptionStatus(meal.rate).label,
          ]),
          redrawHeader,
        );
      }

      drawPdfFooters(pdf);
      pdf.save(
        `relatorio-${selectedCategory === "events" ? "eventos" : "refeicoes"}-${period}.pdf`,
      );
    } finally {
      setIsPdfExporting(false);
    }
  };

  // Decimais com vírgula para o Excel em português
  const csvDecimal = (value: number) => value.toFixed(1).replace(".", ",");

  const exportReportCsv = () => {
    if (!isGenerated) return;
    const formatDateTime = (iso: string) => new Date(iso).toLocaleString("pt-BR");

    if (selectedCategory === "events") {
      const csv = toCsv(
        [
          "Evento",
          "Início",
          "Fim",
          "Local",
          "Capacidade",
          "Inscritos (Intra)",
          "Taxa de ocupação (%)",
          "Estado da ocupação",
          "Registados",
          "Presentes",
          "Só check-in",
          "Ausentes",
          "Taxa de presença (%)",
          "Avaliação média",
          "Nº de avaliações",
        ],
        reportEvents.map((event) => [
          event.name,
          formatDateTime(event.beginAt),
          formatDateTime(event.endAt),
          event.location,
          event.capacity,
          event.subscribers,
          event.occupancyRate,
          getOccupancyStatus(event.occupancyRate).label,
          event.registered,
          event.present,
          event.checkinOnly,
          event.absent,
          event.attendanceRate,
          event.rating.total > 0 ? csvDecimal(event.rating.average) : "",
          event.rating.total,
        ]),
      );
      downloadCsv(`relatorio-eventos-${period}.csv`, csv);
      return;
    }

    const courseNames = new Map(courses.map((course) => [course.id, course.name]));
    const csv = toCsv(
      [
        "Refeição",
        "Tipo",
        "Curso",
        "Data",
        "Porções",
        "Levantadas",
        "Sobras",
        "Taxa de adesão (%)",
        "Estado do consumo",
        "Avaliação média",
        "Nº de avaliações",
      ],
      (mealsData?.meals ?? []).map((meal) => [
        meal.name,
        MEAL_TYPE_LABELS[meal.type] ?? meal.type,
        courseNames.get(meal.cursusId) ?? meal.cursusId,
        formatDateTime(meal.createdAt),
        meal.quantity,
        meal.received,
        meal.remaining,
        meal.adherenceRate,
        getConsumptionStatus(meal.adherenceRate).label,
        meal.ratingCount > 0 ? csvDecimal(meal.averageRating) : "",
        meal.ratingCount,
      ]),
    );
    downloadCsv(`relatorio-refeicoes-${period}.csv`, csv);
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* 42 Luanda Watermark */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-128 w-128 opacity-[0.08] sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
      </svg>

      {/* Hero Banner 42 Luanda */}
      <div
        className="relative overflow-hidden border border-[#3E1C7E] bg-brand-purple p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="absolute top-0 bottom-0 left-0 w-2 bg-brand-turquoise" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Badge variant="brand" icon="FileText">
                Análises
              </Badge>
              <span className="text-xs font-extrabold tracking-widest text-brand-turquoise uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-brand-turquoise">_</span>RELATÓRIOS
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Geração de relatórios analíticos sobre eventos, participação de cadetes e consumo de
              refeições.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Button
              variant="brand"
              iconLeft="Download"
              size="sm"
              disabled={!isGenerated || isPdfExporting}
              isLoading={isPdfExporting}
              onClick={exportReportPdf}
            >
              Exportar Relatório
            </Button>
            <Button
              variant="outline"
              iconLeft="FileSpreadsheet"
              size="sm"
              disabled={!isGenerated}
              onClick={exportReportCsv}
            >
              Exportar CSV
            </Button>
          </div>
        </div>
      </div>

      {/* Control Panel */}
      <Card elevation="md" radius="lg" cutCorner accentBar>
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end">
            <div className="grid w-full gap-2 lg:w-64">
              <label className="text-text-primary text-sm font-black uppercase">
                Tipo de Relatório
              </label>
              <Select
                value={selectedCategory}
                onChange={(value) => {
                  setSelectedCategory(value as ReportCategory);
                  setCategoryError(null);
                  setIsGenerated(false);
                  setReportError(null);
                }}
                options={CATEGORY_OPTIONS}
              />
              {categoryError && (
                <p
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-semibold text-red-500"
                >
                  <Icon name="AlertTriangle" size="xs" className="shrink-0" />
                  {categoryError}
                </p>
              )}
            </div>

            <div className="grid w-full gap-2 lg:w-56">
              <label className="text-text-primary text-sm font-black uppercase">Período</label>
              <Select
                value={period}
                onChange={(value) => {
                  setPeriod(value as ReportPeriod);
                  setIsGenerated(false);
                  setReportError(null);
                }}
                options={PERIOD_OPTIONS}
              />
            </div>

            {selectedCategory === "meals" && (
              <>
                <div className="grid w-full gap-2 lg:w-52">
                  <label className="text-text-primary text-sm font-black uppercase">
                    Tipo de Refeição
                  </label>
                  <Select
                    value={mealTypeFilter}
                    onChange={(value) => {
                      setMealTypeFilter(value as MealType | "");
                      setIsGenerated(false);
                      setReportError(null);
                    }}
                    options={MEAL_TYPE_OPTIONS}
                  />
                </div>
                <div className="grid w-full gap-2 lg:w-52">
                  <label className="text-text-primary text-sm font-black uppercase">Curso</label>
                  <Select
                    value={cursusFilter}
                    onChange={(value) => {
                      setCursusFilter(value);
                      setIsGenerated(false);
                      setReportError(null);
                    }}
                    options={courseOptions}
                  />
                </div>
              </>
            )}

            <div className="flex w-full flex-1 justify-end lg:w-auto">
              <Button
                variant={isGenerated ? "outline" : "brand"}
                iconLeft={isGenerating ? "Loader" : isGenerated ? "RefreshCw" : "BarChart2"}
                onClick={isGenerated ? handleReset : handleGenerateReport}
                disabled={isGenerating}
                className={isGenerating ? "animate-pulse" : ""}
              >
                {isGenerating ? "Gerando..." : isGenerated ? "Limpar" : "Gerar Relatório"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {!selectedCategory && (
        <Card
          elevation="sm"
          radius="lg"
          className="border-border/50 border-2 border-dashed bg-transparent"
        >
          <CardContent className="flex items-center justify-center py-16">
            <div className="w-full max-w-112 space-y-2 text-center">
              <Icon name="BarChart2" size="xl" className="text-text-muted mx-auto" />
              <p className="text-text-primary text-lg font-black uppercase">
                Nenhum tipo de relatório seleccionado
              </p>
              <p className="text-text-secondary text-sm">
                Escolha o tipo de relatório e o período, depois clique em &quot;Gerar
                Relatório&quot;.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Events Reports Sub-Tabs */}
      {selectedCategory === "events" && (
        <>
          <div className="mt-4 flex flex-col items-start justify-between gap-4 border-b border-[#3E1C7E] pb-px sm:flex-row sm:items-end">
            <div className="flex max-w-full items-center gap-2 overflow-x-auto">
              <button
                onClick={() => setActiveTab("dashboard")}
                className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                  activeTab === "dashboard"
                    ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Dashboard Executivo
              </button>
              <button
                onClick={() => setActiveTab("participation")}
                className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                  activeTab === "participation"
                    ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Taxa de Participação
              </button>
              <button
                onClick={() => setActiveTab("attendance")}
                className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                  activeTab === "attendance"
                    ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Relatório de Presença
              </button>
            </div>
          </div>

          {!isGenerated ? (
            <Card
              elevation="sm"
              radius="lg"
              className="border-border/50 border-2 border-dashed bg-transparent"
            >
              <CardContent className="flex items-center justify-center py-16">
                <div className="w-full max-w-112 space-y-4 text-center">
                  <Icon
                    name={isGenerating ? "Loader" : "BarChart2"}
                    size="xl"
                    className={`text-text-muted mx-auto ${isGenerating ? "animate-spin" : ""}`}
                  />
                  <div>
                    <p className="text-text-primary text-lg font-black uppercase">
                      {isGenerating ? "PROCESSANDO DADOS..." : "NENHUM RELATÓRIO GERADO"}
                    </p>
                    <p className="text-text-secondary text-sm">
                      {isGenerating
                        ? "A carregar eventos, presenças e avaliações do período selecionado."
                        : 'Selecione um período e clique em "Gerar Relatório" para visualizar as análises.'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="animate-fade-in space-y-6">
              {reportError && (
                <div className="flex items-start gap-2 border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#B91C1C]">
                  <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
                  <div className="flex-1">{reportError}</div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setReportError(null);
                      void handleGenerateReport();
                    }}
                  >
                    Tentar novamente
                  </Button>
                </div>
              )}
              {activeTab === "dashboard" && (
                <div className="space-y-6">
                  <Grid cols={12} gap="lg">
                    <Col span={12} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="flex items-start justify-between p-5">
                          <div>
                            <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                              Total de Eventos
                            </p>
                            <div className="text-text-primary mt-2 text-3xl font-black">
                              {executiveSummary.totalEvents}
                            </div>
                            <p className="text-text-muted mt-1 text-xs">No período selecionado</p>
                          </div>
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
                            <Icon name="Calendar" size="sm" />
                          </div>
                        </CardContent>
                      </Card>
                    </Col>
                    <Col span={12} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="flex items-start justify-between p-5">
                          <div>
                            <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                              Total de Participantes
                            </p>
                            <div className="text-text-primary mt-2 text-3xl font-black">
                              {executiveSummary.totalParticipants}
                            </div>
                            <p className="text-text-muted mt-1 text-xs">Inscrições no período</p>
                          </div>
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                            <Icon name="Users" size="sm" />
                          </div>
                        </CardContent>
                      </Card>
                    </Col>
                    <Col span={12} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="flex items-start justify-between p-5">
                          <div>
                            <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                              Taxa de Ocupação
                            </p>
                            <div className="text-text-primary mt-2 text-3xl font-black">
                              {executiveSummary.avgOccupancyRate}%
                            </div>
                            <p className="text-text-muted mt-1 text-xs">Média geral</p>
                          </div>
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-purple-vibrant/10 text-brand-purple-vibrant">
                            <Icon name="BarChart2" size="sm" />
                          </div>
                        </CardContent>
                      </Card>
                    </Col>
                    <Col span={12} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="flex items-start justify-between p-5">
                          <div>
                            <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                              Avaliação Média
                            </p>
                            <div className="text-text-primary mt-2 text-3xl font-black">
                              {executiveSummary.avgRating > 0
                                ? executiveSummary.avgRating.toFixed(1)
                                : "0"}
                            </div>
                            <div className="mt-1 flex items-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Icon
                                  key={i}
                                  name="Star"
                                  size="xs"
                                  className={
                                    i < Math.round(executiveSummary.avgRating)
                                      ? "fill-amber-400 text-amber-400"
                                      : "text-text-muted"
                                  }
                                />
                              ))}
                            </div>
                          </div>
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
                            <Icon name="Star" size="sm" />
                          </div>
                        </CardContent>
                      </Card>
                    </Col>
                  </Grid>

                  <div>
                    <h3 className="text-text-primary mb-3 text-sm font-black tracking-wide uppercase">
                      Alertas e Insights
                    </h3>
                    <div className="space-y-2">
                      {executiveSummary.insights.map((insight, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-2 border p-3 text-sm font-bold ${
                            insight.tone === "warning"
                              ? "border-red-500/30 bg-red-500/5 text-red-500"
                              : insight.tone === "success"
                                ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-500"
                                : "border-border/50 bg-secondary/10 text-text-secondary"
                          }`}
                        >
                          <Icon name={insight.icon} size="sm" className="shrink-0" />
                          {insight.message}
                        </div>
                      ))}
                    </div>
                  </div>

                  <Grid cols={12} gap="lg">
                    <Col span={12} mdSpan={6}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2 text-emerald-500">
                            <Icon name="TrendingUp" size="sm" /> Eventos de Destaque
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          {executiveSummary.topEvents.length === 0 ? (
                            <p className="text-text-muted text-sm">
                              Nenhum evento no período selecionado.
                            </p>
                          ) : (
                            executiveSummary.topEvents.map((event, idx) => (
                              <div
                                key={event.id}
                                className="flex items-center justify-between gap-3 border border-emerald-500/20 bg-emerald-500/5 p-3"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="text-text-muted text-xs font-black">
                                    #{idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-text-primary text-sm font-bold break-words">
                                      {event.name}
                                    </p>
                                    <p className="text-text-secondary text-xs">
                                      {event.participants} participantes
                                    </p>
                                  </div>
                                </div>
                                <span className="shrink-0 text-right text-sm font-black text-emerald-500">
                                  {event.rate}% ocupação
                                </span>
                              </div>
                            ))
                          )}
                        </CardContent>
                      </Card>
                    </Col>
                    <Col span={12} mdSpan={6}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2 text-amber-500">
                            <Icon name="AlertTriangle" size="sm" /> Eventos que Precisam de Atenção
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          {executiveSummary.attentionEvents.length === 0 ? (
                            <p className="text-text-muted text-sm">
                              Nenhum evento necessita de atenção.
                            </p>
                          ) : (
                            executiveSummary.attentionEvents.map((event) => (
                              <div
                                key={event.id}
                                className="flex items-center justify-between gap-3 border border-amber-500/20 bg-amber-500/5 p-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-text-primary text-sm font-bold break-words">
                                    {event.name}
                                  </p>
                                  <p className="text-text-secondary text-xs">
                                    {event.participants} participantes
                                  </p>
                                </div>
                                <span className="shrink-0 text-right text-sm font-black text-amber-500">
                                  {event.capacity > 0 ? `${event.rate}%` : "N/A"} ocupação
                                </span>
                              </div>
                            ))
                          )}
                        </CardContent>
                      </Card>
                    </Col>
                  </Grid>
                </div>
              )}

              {activeTab === "participation" && (
                <div className="space-y-6">
                  <Card elevation="md" radius="lg" cutCorner>
                    <CardHeader>
                      <CardTitle>TAXA DE PARTICIPAÇÃO POR EVENTO</CardTitle>
                      <CardDescription>
                        Mostra o número de participantes em cada evento
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 border-t pt-4">
                      {occupancyData.length === 0 ? (
                        <div className="text-text-muted flex h-72 items-center justify-center gap-2">
                          <Icon name="BarChart" size="md" />
                          <span>Nenhum evento no período selecionado.</span>
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart
                            data={occupancyData}
                            barCategoryGap="30%"
                            margin={{ top: 10, right: 10, left: -20, bottom: 10 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#3E1C7E"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="shortName"
                              stroke="#9186B3"
                              fontSize={10}
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis
                              stroke="#9186B3"
                              fontSize={10}
                              tickLine={false}
                              axisLine={false}
                              allowDecimals={false}
                              label={{
                                value: "Participantes",
                                angle: -90,
                                position: "insideLeft",
                                fill: "#9186B3",
                                fontSize: 10,
                              }}
                            />
                            <Tooltip
                              cursor={{ fill: "#5B21C4", opacity: 0.08 }}
                              content={<EventChartTooltip metric="participants" />}
                            />
                            <Bar
                              dataKey="participants"
                              fill="#F59E0B"
                              radius={[4, 4, 0, 0]}
                              activeBar={{ fill: "#14E8C4" }}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  <Card elevation="md" radius="lg" cutCorner>
                    <CardHeader>
                      <CardTitle>TAXA DE OCUPAÇÃO (%)</CardTitle>
                      <CardDescription>
                        Mostra a percentagem de ocupação em relação à capacidade
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 border-t pt-4">
                      {occupancyData.length === 0 ? (
                        <div className="text-text-muted flex h-72 items-center justify-center gap-2">
                          <Icon name="PieChart" size="md" />
                          <span>Nenhum evento no período selecionado.</span>
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart
                            data={occupancyData}
                            barCategoryGap="30%"
                            margin={{ top: 10, right: 10, left: -20, bottom: 10 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#3E1C7E"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="shortName"
                              stroke="#9186B3"
                              fontSize={10}
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis
                              stroke="#9186B3"
                              fontSize={10}
                              tickLine={false}
                              axisLine={false}
                              allowDecimals={false}
                              label={{
                                value: "Taxa (%)",
                                angle: -90,
                                position: "insideLeft",
                                fill: "#9186B3",
                                fontSize: 10,
                              }}
                            />
                            <Tooltip
                              cursor={{ fill: "#5B21C4", opacity: 0.08 }}
                              content={<EventChartTooltip metric="rate" />}
                            />
                            <Bar
                              dataKey="rate"
                              fill="#F59E0B"
                              radius={[4, 4, 0, 0]}
                              activeBar={{ fill: "#14E8C4" }}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  <Card elevation="md" radius="lg" cutCorner>
                    <CardHeader>
                      <CardTitle>DETALHES DOS EVENTOS</CardTitle>
                      <CardDescription>
                        Todos os eventos do período ordenados por participação
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 overflow-x-auto border-t p-0">
                      <table className="w-full min-w-160 text-left text-sm">
                        <thead className="bg-secondary/20 text-text-secondary text-xs font-black tracking-wider uppercase">
                          <tr>
                            <th className="px-4 py-3">#</th>
                            <th className="px-4 py-3">Evento</th>
                            <th className="px-4 py-3">Data</th>
                            <th className="px-4 py-3">Participantes</th>
                            <th className="px-4 py-3">Capacidade</th>
                            <th className="px-4 py-3">Taxa</th>
                            <th className="px-4 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-border/50 divide-y">
                          {occupancyData.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="text-text-muted px-4 py-8 text-center text-sm"
                              >
                                Nenhum evento no período selecionado.
                              </td>
                            </tr>
                          ) : (
                            occupancyData
                              .slice()
                              .sort((a, b) => b.participants - a.participants)
                              .map((event, index) => {
                                const status = getOccupancyStatus(event.rate);
                                return (
                                  <tr key={event.id} className="text-text-secondary">
                                    <td className="text-text-primary px-4 py-3 font-bold">
                                      {index + 1}
                                    </td>
                                    <td className="text-text-primary px-4 py-3 font-bold">
                                      {event.name}
                                    </td>
                                    <td className="px-4 py-3 whitespace-nowrap">{event.date}</td>
                                    <td className="px-4 py-3 font-bold text-brand-turquoise">
                                      {event.participants}
                                    </td>
                                    <td className="px-4 py-3">{event.capacity}</td>
                                    <td className="px-4 py-3 font-bold">{event.rate}%</td>
                                    <td className="px-4 py-3">
                                      <Badge variant={status.variant} size="sm">
                                        {status.label}
                                      </Badge>
                                    </td>
                                  </tr>
                                );
                              })
                          )}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>

                  <Grid cols={12} gap="lg">
                    <Col span={6} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="p-4 text-center">
                          <div className="text-3xl font-black text-red-400">
                            {occupancyBuckets.full}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs">
                            Eventos Lotados/Sobrelotados
                          </p>
                        </CardContent>
                      </Card>
                    </Col>
                    <Col span={6} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="p-4 text-center">
                          <div className="text-3xl font-black text-emerald-400">
                            {occupancyBuckets.good}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs">
                            Eventos com Boa Ocupação (75%+)
                          </p>
                        </CardContent>
                      </Card>
                    </Col>
                    <Col span={6} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="p-4 text-center">
                          <div className="text-3xl font-black text-brand-turquoise">
                            {occupancyBuckets.moderate}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs">
                            Ocupação Moderada (50-74%)
                          </p>
                        </CardContent>
                      </Card>
                    </Col>
                    <Col span={6} mdSpan={3}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardContent className="p-4 text-center">
                          <div className="text-3xl font-black text-amber-400">
                            {occupancyBuckets.low}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs">
                            Eventos com Baixa Participação (&lt;50%)
                          </p>
                        </CardContent>
                      </Card>
                    </Col>
                  </Grid>
                </div>
              )}

              {activeTab === "attendance" && (
                <div className="space-y-6">
                  <Card elevation="md" radius="lg" cutCorner>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Icon name="Users" size="md" className="text-brand-turquoise" />
                        RESUMO DE PRESENÇA
                      </CardTitle>
                      <CardDescription>
                        Análise de check-in/checkout para {attendanceSummary.events} evento(s)
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="border-border/50 border-t pt-6">
                      <div className="grid grid-cols-2 gap-6 text-center sm:grid-cols-5">
                        <div>
                          <div className="text-text-primary text-3xl font-black">
                            {attendanceSummary.events}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs font-bold tracking-wide uppercase">
                            Eventos
                          </p>
                        </div>
                        <div>
                          <div className="text-text-primary text-3xl font-black">
                            {attendanceSummary.registered}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs font-bold tracking-wide uppercase">
                            Registados
                          </p>
                        </div>
                        <div>
                          <div className="text-3xl font-black text-emerald-400">
                            {attendanceSummary.present}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs font-bold tracking-wide uppercase">
                            Presentes
                          </p>
                          <p className="mt-1 flex items-center justify-center gap-1 text-[11px] font-bold text-emerald-400">
                            <Icon name="TrendingUp" size="xs" /> {attendanceSummary.avgRate}% taxa
                            média de presença
                          </p>
                        </div>
                        <div>
                          <div className="text-3xl font-black text-amber-400">
                            {attendanceSummary.checkinOnly}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs font-bold tracking-wide uppercase">
                            Check-in apenas
                          </p>
                        </div>
                        <div>
                          <div className="text-3xl font-black text-red-400">
                            {attendanceSummary.absent}
                          </div>
                          <p className="text-text-secondary mt-1 text-xs font-bold tracking-wide uppercase">
                            Ausentes
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {reportEvents.length > 0 && (
                    <div className="relative w-full sm:w-72">
                      <Icon
                        name="Search"
                        size="xs"
                        className="text-text-muted pointer-events-none absolute top-1/2 left-2 -translate-y-1/2"
                      />
                      <input
                        type="text"
                        value={eventSearch}
                        onChange={(e) => setEventSearch(e.target.value)}
                        placeholder="Pesquisar por nome do evento ou data..."
                        className="bg-secondary/20 border-border/50 text-text-primary w-full rounded-md border py-2 pr-2 pl-7 text-sm focus:border-brand-turquoise focus:outline-none"
                      />
                    </div>
                  )}

                  {reportEvents.length === 0 ? (
                    <Card
                      elevation="sm"
                      radius="lg"
                      className="border-border/50 border-2 border-dashed bg-transparent"
                    >
                      <CardContent className="flex items-center justify-center py-16">
                        <div className="text-text-muted flex items-center gap-2">
                          <Icon name="CalendarX2" size="md" />
                          <span>Nenhum evento concluído no período selecionado.</span>
                        </div>
                      </CardContent>
                    </Card>
                  ) : filteredReportEvents.length === 0 ? (
                    <Card
                      elevation="sm"
                      radius="lg"
                      className="border-border/50 border-2 border-dashed bg-transparent"
                    >
                      <CardContent className="flex items-center justify-center py-16">
                        <div className="text-text-muted flex items-center gap-2">
                          <Icon name="SearchX" size="md" />
                          <span>Nenhum resultado para &quot;{eventSearch}&quot;</span>
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    filteredReportEvents.map((event) => {
                      const rateVariant: BadgeVariant =
                        event.attendanceRate >= 75
                          ? "success"
                          : event.attendanceRate >= 50
                            ? "warning"
                            : "error";

                      return (
                        <Card key={event.id} elevation="md" radius="lg" cutCorner>
                          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <CardTitle className="text-sm sm:text-base">{event.name}</CardTitle>
                              <CardDescription>
                                {new Date(event.beginAt).toLocaleDateString("pt-BR")}
                              </CardDescription>
                            </div>
                            <Badge variant={rateVariant} icon="TrendingUp">
                              {event.attendanceRate}% taxa de presença
                            </Badge>
                          </CardHeader>
                          <CardContent className="border-border/50 space-y-5 border-t pt-5">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <div className="border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                                <div className="flex items-center justify-center gap-1.5 text-xs font-black tracking-wide text-emerald-400 uppercase">
                                  <Icon name="CheckCircle2" size="sm" /> Presentes
                                </div>
                                <div className="mt-2 text-2xl font-black text-emerald-400">
                                  {event.present}
                                </div>
                                <p className="text-text-secondary mt-1 text-[11px]">
                                  Fizeram check-in e check-out
                                </p>
                              </div>
                              <div className="border border-amber-500/30 bg-amber-500/10 p-4 text-center">
                                <div className="flex items-center justify-center gap-1.5 text-xs font-black tracking-wide text-amber-400 uppercase">
                                  <Icon name="Clock" size="sm" /> Check-in apenas
                                </div>
                                <div className="mt-2 text-2xl font-black text-amber-400">
                                  {event.checkinOnly}
                                </div>
                                <p className="text-text-secondary mt-1 text-[11px]">
                                  Sem check-out
                                </p>
                              </div>
                              <div className="border border-red-500/30 bg-red-500/10 p-4 text-center">
                                <div className="flex items-center justify-center gap-1.5 text-xs font-black tracking-wide text-red-400 uppercase">
                                  <Icon name="XCircle" size="sm" /> Ausentes
                                </div>
                                <div className="mt-2 text-2xl font-black text-red-400">
                                  {event.absent}
                                </div>
                                <p className="text-text-secondary mt-1 text-[11px]">Sem check-in</p>
                              </div>
                            </div>

                            {event.registered > 0 && (
                              <div>
                                <div className="bg-secondary/30 flex h-2.5 w-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500"
                                    style={{
                                      width: `${(event.present / event.registered) * 100}%`,
                                    }}
                                  />
                                  <div
                                    className="h-full bg-amber-500"
                                    style={{
                                      width: `${(event.checkinOnly / event.registered) * 100}%`,
                                    }}
                                  />
                                  <div
                                    className="h-full bg-red-500"
                                    style={{
                                      width: `${(event.absent / event.registered) * 100}%`,
                                    }}
                                  />
                                </div>
                                <div className="text-text-secondary mt-2 flex flex-wrap justify-between gap-2 text-[11px] font-bold uppercase">
                                  <span className="text-emerald-400">
                                    Presentes ({event.present})
                                  </span>
                                  <span className="text-amber-400">
                                    Check-in ({event.checkinOnly})
                                  </span>
                                  <span className="text-red-400">Ausentes ({event.absent})</span>
                                </div>
                              </div>
                            )}

                            {(() => {
                              const isOpen = !!openEvents[event.id];
                              const attendees = attendeesByEvent[event.id];
                              return (
                                <>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    iconLeft={isOpen ? "ChevronUp" : "Users"}
                                    onClick={() => toggleEventAttendees(event.id)}
                                    disabled={event.registered === 0}
                                  >
                                    {event.registered === 0
                                      ? "Sem participantes registados"
                                      : isOpen
                                        ? "Esconder participantes"
                                        : `Ver participantes (${event.registered})`}
                                  </Button>

                                  {isOpen && attendees?.status === "loading" && (
                                    <div className="text-text-muted flex items-center justify-center gap-2 py-6 text-sm">
                                      <Icon name="Loader" size="sm" className="animate-spin" />A
                                      carregar participantes...
                                    </div>
                                  )}

                                  {isOpen && attendees?.status === "error" && (
                                    <div className="flex items-center gap-2 border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#B91C1C]">
                                      <Icon name="AlertTriangle" size="sm" className="shrink-0" />
                                      <div className="flex-1">{attendees.message}</div>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => void loadAttendees(event.id)}
                                      >
                                        Tentar novamente
                                      </Button>
                                    </div>
                                  )}

                                  {isOpen && attendees?.status === "ready" && (
                                    <>
                                      <AttendeeListSection
                                        title="Fizeram Check-out"
                                        icon="CheckCircle2"
                                        badgeVariant="success"
                                        statusLabel="Check-out"
                                        attendees={attendees.present}
                                        isExpanded={!!expandedEvents[`${event.id}:present`]}
                                        onToggle={() => toggleExpandedEvent(`${event.id}:present`)}
                                        emptyLabel="Nenhum usuário fez check-out"
                                        avatarClassName="bg-emerald-500/20 text-emerald-400"
                                        renderMeta={(a) =>
                                          `Check-in: ${a.checkinTime ?? "—"} • Check-out: ${a.checkoutTime ?? "—"}`
                                        }
                                      />

                                      <AttendeeListSection
                                        title="Check-in Apenas (sem check-out)"
                                        icon="Clock"
                                        badgeVariant="warning"
                                        statusLabel="Sem check-out"
                                        attendees={attendees.checkinOnly}
                                        isExpanded={!!expandedEvents[`${event.id}:checkinOnly`]}
                                        onToggle={() =>
                                          toggleExpandedEvent(`${event.id}:checkinOnly`)
                                        }
                                        emptyLabel="Nenhum usuário nesta situação"
                                        avatarClassName="bg-amber-500/20 text-amber-400"
                                        renderMeta={(a) => `Check-in: ${a.checkinTime ?? "—"}`}
                                      />

                                      <AttendeeListSection
                                        title="Ausentes"
                                        icon="XCircle"
                                        badgeVariant="error"
                                        statusLabel="Ausente"
                                        attendees={attendees.absent}
                                        isExpanded={!!expandedEvents[`${event.id}:absent`]}
                                        onToggle={() => toggleExpandedEvent(`${event.id}:absent`)}
                                        emptyLabel="Nenhum ausente — todos os registados compareceram"
                                        avatarClassName="bg-red-500/20 text-red-400"
                                        renderMeta={() => "Sem check-in"}
                                      />
                                    </>
                                  )}
                                </>
                              );
                            })()}
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Meals Reports Section */}
      {selectedCategory === "meals" && (
        <div className="mt-8 space-y-6">
          <div>
            <h2 className="text-text-primary text-xl font-black tracking-tight">
              Relatório de Consumo de Refeições
            </h2>
            <p className="text-text-secondary mt-1 text-sm">
              Análise detalhada do consumo e avaliação das refeições
            </p>
          </div>

          {!isGenerated ? (
            <Card
              elevation="sm"
              radius="lg"
              className="border-border/50 border-2 border-dashed bg-transparent"
            >
              <CardContent className="flex items-center justify-center py-16">
                <div className="w-full max-w-112 space-y-4 text-center">
                  <Icon
                    name={isGenerating ? "Loader" : "Coffee"}
                    size="xl"
                    className={`text-text-muted mx-auto ${isGenerating ? "animate-spin" : ""}`}
                  />
                  <div>
                    <p className="text-text-primary text-lg font-black uppercase">
                      {isGenerating
                        ? "PROCESSANDO DADOS DE REFEIÇÕES..."
                        : "NENHUM RELATÓRIO GERADO"}
                    </p>
                    <p className="text-text-secondary text-sm">
                      {isGenerating
                        ? "Processando métricas e avaliações de consumo de refeições."
                        : "Gere um relatório para visualizar análises de consumo e avaliações das refeições."}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="animate-fade-in space-y-6">
              {reportError && (
                <div className="flex items-start gap-2 border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#B91C1C]">
                  <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
                  <div className="flex-1">{reportError}</div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setReportError(null);
                      void handleGenerateReport();
                    }}
                  >
                    Tentar novamente
                  </Button>
                </div>
              )}
              <Grid cols={12} gap="lg">
                <Col span={12} mdSpan={3}>
                  <Card elevation="sm" radius="lg" className="h-full">
                    <CardContent className="flex items-start justify-between p-5">
                      <div>
                        <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                          Total de Refeições
                        </p>
                        <div className="text-text-primary mt-2 text-3xl font-black">
                          {mealsReport.totalMeals}
                        </div>
                        <p className="text-text-muted mt-1 text-xs">No período selecionado</p>
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-purple-vibrant/10 text-brand-purple-vibrant">
                        <Icon name="Coffee" size="sm" />
                      </div>
                    </CardContent>
                  </Card>
                </Col>
                <Col span={12} mdSpan={3}>
                  <Card elevation="sm" radius="lg" className="h-full">
                    <CardContent className="flex items-start justify-between p-5">
                      <div>
                        <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                          Total de Inscrições
                        </p>
                        <div className="text-text-primary mt-2 text-3xl font-black">
                          {mealsReport.totalSubscriptions}
                        </div>
                        <p className="text-text-muted mt-1 text-xs">Usuários inscritos</p>
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                        <Icon name="Users" size="sm" />
                      </div>
                    </CardContent>
                  </Card>
                </Col>
                <Col span={12} mdSpan={3}>
                  <Card elevation="sm" radius="lg" className="h-full">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between">
                        <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                          Taxa de Consumo Média
                        </p>
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-500">
                          <Icon name="TrendingUp" size="sm" />
                        </div>
                      </div>
                      <div className="text-text-primary mt-2 text-3xl font-black">
                        {mealsReport.avgConsumptionRate}%
                      </div>
                      <div className="bg-secondary/30 mt-3 h-2 w-full overflow-hidden rounded-full">
                        <div
                          className="h-full rounded-full bg-blue-500"
                          style={{ width: `${Math.min(100, mealsReport.avgConsumptionRate)}%` }}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </Col>
                <Col span={12} mdSpan={3}>
                  <Card elevation="sm" radius="lg" className="h-full">
                    <CardContent className="flex items-start justify-between p-5">
                      <div>
                        <p className="text-text-secondary text-xs font-bold tracking-wide uppercase">
                          Avaliação Média
                        </p>
                        <div className="mt-2 flex items-center gap-1.5 text-3xl font-black text-amber-500">
                          {mealsReport.overallAvgRating > 0
                            ? mealsReport.overallAvgRating.toFixed(1)
                            : "0"}
                          <Icon name="Star" size="sm" className="fill-amber-400 text-amber-400" />
                        </div>
                        <p className="text-text-muted mt-1 text-xs">De 5 estrelas</p>
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
                        <Icon name="Star" size="sm" />
                      </div>
                    </CardContent>
                  </Card>
                </Col>
              </Grid>

              <div className="flex flex-wrap items-center gap-2 border-b border-[#3E1C7E] pb-px">
                <button
                  onClick={() => setMealsSubTab("overview")}
                  className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
                    mealsSubTab === "overview"
                      ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Visão Geral
                </button>
                <button
                  onClick={() => setMealsSubTab("byType")}
                  className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
                    mealsSubTab === "byType"
                      ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Por Tipo
                </button>
                <button
                  onClick={() => setMealsSubTab("detailed")}
                  className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
                    mealsSubTab === "detailed"
                      ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Detalhado
                </button>
                <button
                  onClick={() => setMealsSubTab("trends")}
                  className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
                    mealsSubTab === "trends"
                      ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Tendências
                </button>
                <button
                  onClick={() => setMealsSubTab("ratings")}
                  className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
                    mealsSubTab === "ratings"
                      ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Avaliações
                </button>
                <button
                  onClick={() => setMealsSubTab("recipients")}
                  className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
                    mealsSubTab === "recipients"
                      ? "text-brand-on-surface border-b-2 border-brand-turquoise"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Refeições Recebidas
                </button>
              </div>

              {mealsSubTab === "overview" && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-text-primary mb-3 text-sm font-black tracking-wide uppercase">
                      Destaques
                    </h3>
                    <Grid cols={12} gap="lg">
                      <Col span={12} mdSpan={4}>
                        <Card
                          elevation="sm"
                          radius="lg"
                          className="h-full border-l-4 border-l-emerald-500"
                        >
                          <CardContent className="p-5">
                            <div className="flex items-center gap-2 text-xs font-black tracking-wide text-emerald-500 uppercase">
                              <Icon name="Flame" size="sm" /> Categoria Mais Consumida
                            </div>
                            {mealsReport.mostConsumedType ? (
                              <>
                                <p className="text-text-primary mt-2 text-sm font-bold">
                                  {mealsReport.mostConsumedType.type}
                                </p>
                                <p className="text-text-secondary mt-1 text-xs">
                                  {mealsReport.mostConsumedType.subscriptions} porções consumidas
                                </p>
                              </>
                            ) : (
                              <p className="text-text-muted mt-2 text-sm">Sem dados</p>
                            )}
                          </CardContent>
                        </Card>
                      </Col>
                      <Col span={12} mdSpan={4}>
                        <Card
                          elevation="sm"
                          radius="lg"
                          className="h-full border-l-4 border-l-blue-500"
                        >
                          <CardContent className="p-5">
                            <div className="flex items-center gap-2 text-xs font-black tracking-wide text-blue-500 uppercase">
                              <Icon name="Users" size="sm" /> Refeição Mais Levantada
                            </div>
                            {mealsReport.topByReceived ? (
                              <>
                                <p className="text-text-primary mt-2 text-sm font-bold">
                                  {mealsReport.topByReceived.name}
                                </p>
                                <p className="text-text-secondary mt-1 text-xs">
                                  {mealsReport.topByReceived.received} inscrições
                                </p>
                              </>
                            ) : (
                              <p className="text-text-muted mt-2 text-sm">Sem dados</p>
                            )}
                          </CardContent>
                        </Card>
                      </Col>
                      <Col span={12} mdSpan={4}>
                        <Card
                          elevation="sm"
                          radius="lg"
                          className="h-full border-l-4 border-l-amber-500"
                        >
                          <CardContent className="p-5">
                            <div className="flex items-center gap-2 text-xs font-black tracking-wide text-amber-500 uppercase">
                              <Icon name="Star" size="sm" /> Melhor Avaliada
                            </div>
                            {mealsReport.bestRated ? (
                              <>
                                <p className="text-text-primary mt-2 text-sm font-bold">
                                  {mealsReport.bestRated.name}
                                </p>
                                <p className="text-text-secondary mt-1 text-xs">
                                  {mealsReport.bestRated.averageRating.toFixed(1)} de 5 estrelas
                                </p>
                              </>
                            ) : (
                              <p className="text-text-muted mt-2 text-sm">Sem avaliações</p>
                            )}
                          </CardContent>
                        </Card>
                      </Col>
                    </Grid>
                  </div>

                  <Grid cols={12} gap="lg">
                    <Col span={12} mdSpan={6}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardHeader>
                          <CardTitle>Top 5 Refeições</CardTitle>
                          <CardDescription>Refeições com maior taxa de consumo</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          {mealsReport.top5.length === 0 ? (
                            <p className="text-text-muted text-sm">Nenhuma refeição no período.</p>
                          ) : (
                            mealsReport.top5.map((meal, idx) => {
                              const status = getConsumptionStatus(meal.rate);
                              return (
                                <div
                                  key={meal.id}
                                  className="border-border/50 flex items-center justify-between gap-3 border p-3"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-text-primary text-sm font-bold break-words">
                                        #{idx + 1} {meal.name}
                                      </span>
                                      <Badge variant="secondary" size="sm" showPrefix={false}>
                                        {meal.type}
                                      </Badge>
                                    </div>
                                    <p className="text-text-secondary mt-1 flex flex-wrap items-center gap-1 text-xs">
                                      {meal.subscriptions} inscrições
                                      <span className="mx-1">•</span>
                                      <Icon name="Star" size="xs" className="text-amber-400" />
                                      {meal.ratingCount > 0 ? meal.avgRating.toFixed(1) : 0}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 flex-col items-end gap-1">
                                    <span className="text-text-primary text-sm font-black">
                                      {meal.rate}%
                                    </span>
                                    <Badge variant={status.variant} size="sm">
                                      {status.label}
                                    </Badge>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </CardContent>
                      </Card>
                    </Col>

                    <Col span={12} mdSpan={6}>
                      <Card elevation="sm" radius="lg" className="h-full">
                        <CardHeader>
                          <CardTitle>Distribuição por Tipo</CardTitle>
                          <CardDescription>Consumo por categoria de refeição</CardDescription>
                        </CardHeader>
                        <CardContent>
                          {mealsReport.byTypeChart.length === 0 ? (
                            <p className="text-text-muted text-sm">Nenhuma refeição no período.</p>
                          ) : (
                            <ResponsiveContainer width="100%" height={260}>
                              <PieChart>
                                <Pie
                                  data={mealsReport.byTypeChart}
                                  dataKey="subscriptions"
                                  nameKey="type"
                                  cx="50%"
                                  cy="50%"
                                  outerRadius={90}
                                  label={({ name, percent }) =>
                                    `${name} (${Math.round((percent ?? 0) * 100)}%)`
                                  }
                                >
                                  {mealsReport.byTypeChart.map((entry) => (
                                    <Cell key={entry.type} fill={getMealTypeColor(entry.type)} />
                                  ))}
                                </Pie>
                                <Tooltip content={<MealTypePieTooltip />} />
                              </PieChart>
                            </ResponsiveContainer>
                          )}
                        </CardContent>
                      </Card>
                    </Col>
                  </Grid>
                </div>
              )}

              {mealsSubTab === "byType" && (
                <Card elevation="md" radius="lg" cutCorner>
                  <CardHeader>
                    <CardTitle>Análise por Tipo de Refeição</CardTitle>
                    <CardDescription>Estatísticas detalhadas por categoria</CardDescription>
                  </CardHeader>
                  <CardContent className="border-border/50 space-y-2 border-t pt-4">
                    {mealsReport.totalMeals === 0 ? (
                      <p className="text-text-muted text-sm">Nenhuma refeição no período.</p>
                    ) : (
                      mealsReport.byType.map((t) => (
                        <div
                          key={t.type}
                          className={`border-border/50 border p-4 ${t.count === 0 ? "opacity-50" : ""}`}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: getMealTypeColor(t.type) }}
                              />
                              <span className="text-text-primary text-sm font-black">{t.type}</span>
                            </div>
                            <div className="text-text-secondary flex flex-wrap gap-x-6 gap-y-1 text-xs">
                              <span>
                                Refeições: <strong className="text-text-primary">{t.count}</strong>
                              </span>
                              <span>
                                Porções: <strong className="text-text-primary">{t.quantity}</strong>
                              </span>
                              <span>
                                Inscrições:{" "}
                                <strong className="text-text-primary">{t.subscriptions}</strong>
                              </span>
                              <span>
                                Adesão:{" "}
                                <strong className="text-text-primary">{t.adherenceRate}%</strong>
                              </span>
                              <span>
                                Do total:{" "}
                                <strong className="text-text-primary">{t.percentage}%</strong>
                              </span>
                            </div>
                            <div className="flex items-center gap-1 text-sm font-black text-amber-500">
                              <Icon name="Star" size="xs" className="fill-amber-400" />
                              {t.ratingCount > 0 ? t.avgRating.toFixed(1) : "—"}
                            </div>
                          </div>
                          {t.count > 0 && (
                            <div className="bg-secondary/30 mt-3 h-2 w-full overflow-hidden rounded-full">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, t.adherenceRate)}%`,
                                  backgroundColor: getMealTypeColor(t.type),
                                }}
                              />
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {mealsSubTab === "detailed" && (
                <Card elevation="md" radius="lg" cutCorner>
                  <CardHeader>
                    <CardTitle>Relatório Detalhado</CardTitle>
                    <CardDescription>Lista completa de todas as refeições</CardDescription>
                  </CardHeader>
                  <CardContent className="border-border/50 space-y-3 border-t pt-4">
                    {mealsReport.detailed.length === 0 ? (
                      <p className="text-text-muted text-sm">Nenhuma refeição no período.</p>
                    ) : (
                      mealsReport.detailed.map((meal) => {
                        const status = getConsumptionStatus(meal.rate);
                        return (
                          <div key={meal.id} className="border-border/50 border p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <span className="text-text-primary text-sm font-black break-words">
                                  {meal.name}
                                </span>
                                <Badge variant="secondary" size="sm" showPrefix={false}>
                                  {meal.type}
                                </Badge>
                                <Badge variant={status.variant} size="sm">
                                  {status.label}
                                </Badge>
                              </div>
                              <div className="text-right">
                                <div className="text-text-primary text-sm font-black">
                                  {meal.rate}%
                                </div>
                                <p className="text-text-muted text-[11px] uppercase">consumo</p>
                              </div>
                            </div>
                            <p className="text-text-secondary mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              <span className="flex items-center gap-1">
                                <Icon name="Calendar" size="xs" /> {meal.dateLabel}
                              </span>
                              <span className="flex items-center gap-1">
                                <Icon name="Users" size="xs" /> {meal.subscriptions}/{meal.quantity}{" "}
                                inscrições
                              </span>
                              <span className="flex items-center gap-1">
                                <Icon name="Inbox" size="xs" /> {meal.remaining} sobras
                              </span>
                              <span className="flex items-center gap-1">
                                <Icon name="Star" size="xs" className="text-amber-400" />
                                {meal.ratingCount > 0 ? meal.avgRating.toFixed(1) : 0} (
                                {meal.ratingCount} avaliações)
                              </span>
                            </p>
                            <div className="bg-secondary/30 mt-3 h-2 w-full overflow-hidden rounded-full">
                              <div
                                className="h-full rounded-full bg-blue-600"
                                style={{ width: `${Math.min(100, meal.rate)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </CardContent>
                </Card>
              )}

              {mealsSubTab === "trends" && (
                <Card elevation="md" radius="lg" cutCorner>
                  <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <CardTitle>Tendência de Consumo</CardTitle>
                      <CardDescription>
                        Porções levantadas e sobras ao longo do tempo
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {GROUP_BY_OPTIONS.map((option) => (
                        <Button
                          key={option.value}
                          size="sm"
                          variant={timelineGroupBy === option.value ? "brand" : "outline"}
                          disabled={isTimelineLoading}
                          onClick={() => void changeTimelineGroupBy(option.value)}
                        >
                          {option.label}
                        </Button>
                      ))}
                    </div>
                  </CardHeader>
                  <CardContent className="border-border/50 border-t pt-4">
                    {isTimelineLoading ? (
                      <div className="text-text-muted flex h-72 items-center justify-center gap-2">
                        <Icon name="Loader" size="md" className="animate-spin" />
                        <span>A carregar...</span>
                      </div>
                    ) : trendData.length === 0 ? (
                      <div className="text-text-muted flex h-72 items-center justify-center gap-2">
                        <Icon name="TrendingUp" size="md" />
                        <span>Nenhuma refeição no período selecionado.</span>
                      </div>
                    ) : (
                      <>
                        <ResponsiveContainer width="100%" height={280}>
                          <LineChart
                            data={trendData}
                            margin={{ top: 10, right: 10, left: -20, bottom: 10 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#3E1C7E"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 10, fill: "#9186B3" }}
                              tickLine={false}
                              axisLine={false}
                              interval="preserveStartEnd"
                              minTickGap={16}
                            />
                            <YAxis
                              tick={{ fontSize: 10, fill: "#9186B3" }}
                              tickLine={false}
                              axisLine={false}
                              allowDecimals={false}
                            />
                            <Tooltip content={<MealTrendTooltip />} />
                            <Line
                              type="monotone"
                              dataKey="received"
                              name="Levantadas"
                              stroke="#14E8C4"
                              strokeWidth={3}
                              dot={trendData.length <= 31 ? { r: 3, fill: "#14E8C4" } : false}
                              activeDot={{ r: 6, fill: "#14E8C4", stroke: "#fff" }}
                            />
                            <Line
                              type="monotone"
                              dataKey="remaining"
                              name="Sobras"
                              stroke="#F59E0B"
                              strokeWidth={2}
                              strokeDasharray="5 4"
                              dot={false}
                              activeDot={{ r: 5, fill: "#F59E0B", stroke: "#fff" }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                        <div className="text-text-secondary mt-2 flex flex-wrap justify-center gap-4 text-xs font-bold uppercase">
                          <span className="flex items-center gap-1.5">
                            <span className="h-0.5 w-4 bg-brand-turquoise" /> Levantadas
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="h-0.5 w-4 border-t-2 border-dashed border-[#F59E0B]" />{" "}
                            Sobras
                          </span>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {mealsSubTab === "ratings" && (
                <Grid cols={12} gap="lg">
                  <Col span={12} mdSpan={6}>
                    <Card elevation="md" radius="lg" cutCorner className="h-full">
                      <CardHeader>
                        <CardTitle>Distribuição das Notas</CardTitle>
                        <CardDescription>
                          {mealsRatings?.ratingCount ?? 0} avaliação(ões) • média{" "}
                          {(mealsRatings?.averageRating ?? 0).toFixed(1)} •{" "}
                          {mealsRatings?.unratedMeals ?? 0} refeição(ões) sem avaliação
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="border-border/50 border-t pt-4">
                        {(mealsRatings?.ratingCount ?? 0) === 0 ? (
                          <div className="text-text-muted flex h-64 items-center justify-center gap-2">
                            <Icon name="Star" size="md" />
                            <span>Nenhuma avaliação no período selecionado.</span>
                          </div>
                        ) : (
                          <ResponsiveContainer width="100%" height={260}>
                            <BarChart
                              data={ratingDistribution}
                              layout="vertical"
                              margin={{ top: 0, right: 24, left: 0, bottom: 0 }}
                            >
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="#3E1C7E"
                                horizontal={false}
                              />
                              <XAxis
                                type="number"
                                allowDecimals={false}
                                tick={{ fontSize: 10, fill: "#9186B3" }}
                                tickLine={false}
                                axisLine={false}
                              />
                              <YAxis
                                type="category"
                                dataKey="label"
                                width={80}
                                tick={{ fontSize: 11, fill: "#9186B3" }}
                                tickLine={false}
                                axisLine={false}
                              />
                              <Tooltip
                                cursor={{ fill: "#5B21C4", opacity: 0.08 }}
                                content={<RatingDistributionTooltip />}
                              />
                              <Bar dataKey="count" fill="#F59E0B" radius={[0, 4, 4, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                      </CardContent>
                    </Card>
                  </Col>

                  <Col span={12} mdSpan={6}>
                    <Card elevation="md" radius="lg" cutCorner className="h-full">
                      <CardHeader>
                        <CardTitle>Ranking por Avaliação</CardTitle>
                        <CardDescription>
                          As refeições mais bem avaliadas do período
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="border-border/50 space-y-2 border-t pt-4">
                        {(mealsRatings?.ranking.length ?? 0) === 0 ? (
                          <p className="text-text-muted text-sm">
                            Nenhuma refeição avaliada no período.
                          </p>
                        ) : (
                          mealsRatings?.ranking.map((meal, idx) => (
                            <div
                              key={meal.id}
                              className="border-border/50 flex items-center justify-between gap-3 border p-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-text-muted text-xs font-black">
                                    #{idx + 1}
                                  </span>
                                  <span className="text-text-primary truncate text-sm font-bold">
                                    {meal.name}
                                  </span>
                                </div>
                                <p className="text-text-secondary mt-1 text-xs">
                                  {MEAL_TYPE_LABELS[meal.type] ?? meal.type} • {meal.ratingCount}{" "}
                                  avaliação(ões)
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1 text-sm font-black text-amber-500">
                                <Icon name="Star" size="xs" className="fill-amber-400" />
                                {meal.averageRating.toFixed(1)}
                              </div>
                            </div>
                          ))
                        )}
                      </CardContent>
                    </Card>
                  </Col>
                </Grid>
              )}

              {mealsSubTab === "recipients" && (
                <MealsRecipientsSection courses={courses} />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
