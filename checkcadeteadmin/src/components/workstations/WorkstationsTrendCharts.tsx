"use client";

import React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Icon } from "@/components/ui/Icon";
import type {
  WsReportAvailabilityPoint,
  WsReportHeatmapDay,
  WsReportTimelinePoint,
} from "@/lib/workstations/types";
import { formatPercent } from "./WorkstationsShared";

/*
 * Gráficos de tendência dos relatórios dos postos (timeline, disponibilidade e ocupação).
 * Cores iguais às dos outros gráficos do painel (OverviewCharts).
 */

const GRID = "#3E1C7E";
const AXIS = "#9186B3";
const SURFACE = "#1B0B3F";
const CREATED = "#14E8C4";
const RESOLVED = "#F59E0B";
const AVAILABILITY = "#14E8C4";
// Heatmap: uma só cor, mais opaca = mais ocupado
const HEAT_RGB = "20, 232, 196";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

// "2026-09-14" → "14/09" (sem passar por Date: o dia já vem em hora de Luanda)
export function formatDay(day: string): string {
  const [, month, date] = day.split("-");
  return month && date ? `${date}/${month}` : day;
}

const formatNumber = (value: number | null | undefined) =>
  value == null ? "—" : value.toLocaleString("pt-PT", { maximumFractionDigits: 1 });

/* ==========================================================================
   ESTADOS (a carregar / erro / vazio)
   ========================================================================== */

export function ChartState({
  state,
  message,
  height = 240,
}: {
  state: "loading" | "error" | "empty";
  message?: string;
  height?: number;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-2 text-center text-xs"
      style={{ minHeight: height }}
    >
      {state === "loading" ? (
        <Icon name="Loader2" size="lg" className="text-module-accent animate-spin" />
      ) : state === "error" ? (
        <>
          <Icon name="AlertCircle" size="md" className="text-red-400" />
          <span className="font-bold text-red-400">{message || "Erro ao carregar os dados."}</span>
        </>
      ) : (
        <>
          <Icon name="Inbox" size="md" className="text-text-secondary" />
          <span className="text-text-secondary">{message || "Sem dados no período."}</span>
        </>
      )}
    </div>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
  format,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string | null; color?: string }>;
  label?: string | number;
  format?: (value: number | null) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{ backgroundColor: SURFACE, border: `1px solid ${GRID}`, padding: 10, color: "white" }}
      className="text-xs"
    >
      <p className="mb-1 font-black">{typeof label === "string" ? formatDay(label) : label}</p>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-[#E2D9F3]">{entry.name}:</span>
          <strong>
            {format
              ? format(typeof entry.value === "number" ? entry.value : null)
              : String(entry.value ?? "—")}
          </strong>
        </div>
      ))}
    </div>
  );
}

/* ==========================================================================
   TICKETS CRIADOS E RESOLVIDOS POR DIA
   ========================================================================== */

export function TicketsTimelineChart({ data }: { data: WsReportTimelinePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
        <XAxis
          dataKey="day"
          tickFormatter={formatDay}
          tick={{ fontSize: 10, fill: AXIS }}
          interval="preserveStartEnd"
          minTickGap={24}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fontSize: 10, fill: AXIS }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip content={<ChartTooltip />} />
        <Legend
          verticalAlign="top"
          height={24}
          iconType="circle"
          wrapperStyle={{ fontSize: 11 }}
          formatter={(value) => <span style={{ color: AXIS }}>{value}</span>}
        />
        <Line
          type="monotone"
          dataKey="created"
          name="Criados"
          stroke={CREATED}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 5, fill: CREATED, stroke: SURFACE, strokeWidth: 2 }}
        />
        <Line
          type="monotone"
          dataKey="resolved"
          name="Resolvidos"
          stroke={RESOLVED}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 5, fill: RESOLVED, stroke: SURFACE, strokeWidth: 2 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/* ==========================================================================
   DISPONIBILIDADE POR DIA
   ========================================================================== */

/** Médias do período (só os dias com fotografias horárias) */
export function summarizeAvailability(data: WsReportAvailabilityPoint[]) {
  const withData = data.filter((d) => d.availabilityPercent != null);
  const avg = (values: number[]) =>
    values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
  const peaks = data.map((d) => d.peakOccupied).filter((v): v is number => v != null);

  return {
    days: withData.length,
    availabilityPercent: avg(withData.map((d) => d.availabilityPercent as number)),
    avgDown: avg(data.map((d) => d.avgDown).filter((v): v is number => v != null)),
    avgOccupied: avg(data.map((d) => d.avgOccupied).filter((v): v is number => v != null)),
    peakOccupied: peaks.length > 0 ? Math.max(...peaks) : null,
  };
}

export function AvailabilityChart({ data }: { data: WsReportAvailabilityPoint[] }) {
  const stats = summarizeAvailability(data);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        {[
          { label: "Disponibilidade média", value: formatPercent(stats.availabilityPercent) },
          { label: "Postos em baixo (média)", value: formatNumber(stats.avgDown) },
          { label: "Ocupados (média)", value: formatNumber(stats.avgOccupied) },
          { label: "Pico de ocupação", value: formatNumber(stats.peakOccupied) },
        ].map((item) => (
          <div key={item.label} className="border-border/40 rounded-sm border p-2">
            <div className="text-text-secondary text-[10px] font-bold uppercase">{item.label}</div>
            <div className="text-text-primary font-mono text-lg font-black">{item.value}</div>
          </div>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
          <XAxis
            dataKey="day"
            tickFormatter={formatDay}
            tick={{ fontSize: 10, fill: AXIS }}
            interval="preserveStartEnd"
            minTickGap={24}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tick={{ fontSize: 10, fill: AXIS }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<ChartTooltip format={(v) => formatPercent(v)} />} />
          {/* Dias sem fotografias ficam em branco (connectNulls=false: não se inventa um valor) */}
          <Line
            type="monotone"
            dataKey="availabilityPercent"
            name="Disponibilidade"
            stroke={AVAILABILITY}
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            activeDot={{ r: 5, fill: AVAILABILITY, stroke: SURFACE, strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ==========================================================================
   OCUPAÇÃO POR DIA DA SEMANA E HORA
   ========================================================================== */

export function OccupancyHeatmap({ data }: { data: WsReportHeatmapDay[] }) {
  const max = Math.max(
    0,
    ...data.flatMap((day) => day.hours.map((cell) => cell.occupancyPercent ?? 0)),
  );
  const days = [...data].sort((a, b) => a.weekday - b.weekday);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate text-[10px]" style={{ borderSpacing: 2 }}>
          <caption className="sr-only">
            Ocupação média por dia da semana e hora (percentagem dos postos ocupados)
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-9" />
              {Array.from({ length: 24 }, (_, hour) => (
                <th
                  key={hour}
                  scope="col"
                  className="text-text-secondary text-center font-mono font-normal"
                >
                  {hour % 3 === 0 ? `${hour}h` : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.weekday}>
                <th scope="row" className="text-text-secondary pr-1 text-left font-bold">
                  {WEEKDAYS[day.weekday - 1] ?? day.weekday}
                </th>
                {day.hours.map((cell) => {
                  const pct = cell.occupancyPercent;
                  const intensity = pct != null && max > 0 ? 0.12 + 0.88 * (pct / max) : 0;
                  const title =
                    pct == null
                      ? `${WEEKDAYS[day.weekday - 1]} ${cell.hour}h: sem dados`
                      : `${WEEKDAYS[day.weekday - 1]} ${cell.hour}h: ${formatPercent(pct)} ocupado (média de ${formatNumber(cell.avgOccupied)} postos)`;
                  return (
                    <td
                      key={cell.hour}
                      title={title}
                      aria-label={title}
                      className={`h-5 rounded-[2px] ${pct == null ? "border-border/30 border" : ""}`}
                      style={pct != null ? { backgroundColor: `rgba(${HEAT_RGB}, ${intensity})` } : undefined}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-text-secondary flex flex-wrap items-center gap-2 text-[10px]">
        <span>0%</span>
        <span
          aria-hidden
          className="h-2 w-32 rounded-full"
          style={{
            background: `linear-gradient(to right, rgba(${HEAT_RGB}, 0.12), rgba(${HEAT_RGB}, 1))`,
          }}
        />
        <span>{formatPercent(max)} (máx. no período)</span>
        <span className="border-border/30 ml-2 inline-block h-2.5 w-2.5 rounded-[2px] border" />
        <span>sem dados</span>
        <span className="ml-auto">Hora de Luanda • passe o rato numa célula para ver o valor</span>
      </div>
    </div>
  );
}

/** true se a grelha não tem nenhuma fotografia no período */
export function isHeatmapEmpty(data: WsReportHeatmapDay[]): boolean {
  return data.every((day) => day.hours.every((cell) => cell.occupancyPercent == null));
}
