"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import {
  downloadTicketsCsv,
  fetchReportAvailability,
  fetchReportBacklog,
  fetchReportCategories,
  fetchReportClusters,
  fetchReportOccupancyHeatmap,
  fetchReportStaff,
  fetchReportSummary,
  fetchReportTimeline,
  fetchTopWorkstations,
} from "@/lib/workstations/client";
import type {
  WsCluster,
  WsReportAvailabilityPoint,
  WsReportBacklog,
  WsReportHeatmapDay,
  WsReportTimelinePoint,
  WsReportCategories,
  WsReportCluster,
  WsReportStaff,
  WsReportSummary,
  WsReportTopWorkstation,
  WsHealth,
} from "@/lib/workstations/types";
import {
  HealthBadge,
  ROOT_CAUSE_LABEL,
  TicketCategoryBadge,
  errorMessage,
  formatDateTime,
  formatHours,
  formatPercent,
  subcategoryLabel,
} from "./WorkstationsShared";
import {
  AvailabilityChart,
  ChartState,
  OccupancyHeatmap,
  TicketsTimelineChart,
  isHeatmapEmpty,
} from "./WorkstationsTrendCharts";

interface WorkstationsReportsTabProps {
  clusters: WsCluster[];
  onSelectWorkstation: (workstationId: string) => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Período: a API aceita no máximo 366 dias (por defeito 30)
const PERIODS = [
  { days: 7, label: "Últimos 7 dias" },
  { days: 30, label: "Últimos 30 dias" },
  { days: 90, label: "Últimos 90 dias" },
  { days: 365, label: "Último ano" },
];

/** Cada gráfico de tendência carrega à parte: um erro num não esconde os outros */
type Loadable<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

function useReport<T>(load: () => Promise<T>, deps: React.DependencyList, fallbackError: string) {
  const [state, setState] = useState<Loadable<T>>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    load()
      .then((data) => {
        if (!cancelled) setState({ status: "ready", data });
      })
      .catch((err) => {
        if (!cancelled) setState({ status: "error", message: errorMessage(err, fallbackError) });
      });
    // Ignorar respostas de um período/cluster que entretanto mudou
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

function ReportSection({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="bg-module-card border-border space-y-4 p-5">
      <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <h3 className="text-text-primary flex items-center gap-2 text-xs font-black uppercase">
          <Icon name={icon} size="sm" className="text-module-accent" />
          <span>{title}</span>
        </h3>
        <span className="text-text-secondary font-mono text-xs">{subtitle}</span>
      </div>
      {children}
    </Card>
  );
}

function KpiCard({
  label,
  value,
  hint,
  valueClass = "text-text-primary",
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
  valueClass?: string;
}) {
  return (
    <Card className="bg-module-card border-border flex flex-col justify-between p-3">
      <span className="text-text-secondary text-[10px] font-bold uppercase">{label}</span>
      <div className={`mt-1 font-mono text-2xl font-black ${valueClass}`}>{value}</div>
      <span className="text-text-secondary mt-1 text-[10px]">{hint}</span>
    </Card>
  );
}

export function WorkstationsReportsTab({
  clusters,
  onSelectWorkstation,
}: WorkstationsReportsTabProps) {
  const [summary, setSummary] = useState<WsReportSummary | null>(null);
  const [topWorkstations, setTopWorkstations] = useState<WsReportTopWorkstation[]>([]);
  const [categories, setCategories] = useState<WsReportCategories | null>(null);
  const [clusterStats, setClusterStats] = useState<WsReportCluster[]>([]);
  const [staffStats, setStaffStats] = useState<WsReportStaff[]>([]);
  const [backlog, setBacklog] = useState<WsReportBacklog | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<string>("ALL");
  const [periodDays, setPeriodDays] = useState(30);
  const [referenceTime] = useState(() => Date.now());

  const periodLabel = PERIODS.find((p) => p.days === periodDays)?.label ?? `${periodDays} dias`;

  // "from" fixo enquanto o período não muda (não recalcular a cada render)
  const from = useMemo(
    () => new Date(referenceTime - periodDays * DAY_MS).toISOString(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [periodDays, referenceTime],
  );

  useEffect(() => {
    setIsLoading(true);
    setError(null);
    const clusterId = selectedClusterId !== "ALL" ? selectedClusterId : undefined;
    const query = { from, clusterId };
    Promise.all([
      fetchReportSummary(query),
      fetchTopWorkstations({ ...query, limit: 10 }),
      fetchReportCategories(query),
      fetchReportClusters({ from }),
      fetchReportStaff(query),
      fetchReportBacklog({ clusterId }),
    ])
      .then(([s, top, cat, cls, staff, back]) => {
        setSummary(s);
        setTopWorkstations(top);
        setCategories(cat);
        setClusterStats(cls);
        setStaffStats(staff);
        setBacklog(back);
      })
      .catch((err) => setError(errorMessage(err, "Erro ao carregar os relatórios.")))
      .finally(() => setIsLoading(false));
  }, [from, selectedClusterId]);

  const trendQuery = {
    from,
    clusterId: selectedClusterId !== "ALL" ? selectedClusterId : undefined,
  };
  const timeline = useReport<WsReportTimelinePoint[]>(
    () => fetchReportTimeline(trendQuery),
    [from, selectedClusterId],
    "Erro ao carregar a evolução dos tickets.",
  );
  const availability = useReport<WsReportAvailabilityPoint[]>(
    () => fetchReportAvailability(trendQuery),
    [from, selectedClusterId],
    "Erro ao carregar a disponibilidade.",
  );
  const heatmap = useReport<WsReportHeatmapDay[]>(
    () => fetchReportOccupancyHeatmap(trendQuery),
    [from, selectedClusterId],
    "Erro ao carregar a ocupação.",
  );
  const clusterName =
    selectedClusterId === "ALL"
      ? "todos os clusters"
      : (clusters.find((c) => c.id === selectedClusterId)?.name ?? "cluster");

  const handleExportCsv = async () => {
    setIsExporting(true);
    setError(null);
    try {
      const blob = await downloadTicketsCsv({
        from,
        clusterId: selectedClusterId !== "ALL" ? selectedClusterId : undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sga-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorMessage(err, "Erro ao exportar os tickets."));
    } finally {
      setIsExporting(false);
    }
  };

  const t = summary?.tickets;
  const times = summary?.times;
  const rates = summary?.rates;

  return (
    <div className="space-y-6">
      {/* Top Filter & Export Bar */}
      <Card className="bg-module-card border-border flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-text-secondary text-xs font-bold uppercase">Período:</span>
          <select
            value={periodDays}
            onChange={(e) => setPeriodDays(Number(e.target.value))}
            className="bg-background border-border text-text-primary rounded-sm border px-3 py-1.5 text-xs"
          >
            {PERIODS.map((p) => (
              <option key={p.days} value={p.days}>
                {p.label}
              </option>
            ))}
          </select>
          <span className="text-text-secondary text-xs font-bold uppercase">Cluster:</span>
          <select
            value={selectedClusterId}
            onChange={(e) => setSelectedClusterId(e.target.value)}
            className="bg-background border-border text-text-primary rounded-sm border px-3 py-1.5 text-xs"
          >
            <option value="ALL">Todos os Clusters</option>
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <Button
          size="sm"
          variant="outline"
          iconLeft="Download"
          onClick={handleExportCsv}
          isLoading={isExporting}
        >
          Exportar Tickets em CSV
        </Button>
      </Card>

      {error && (
        <div className="rounded-sm border border-red-500/30 bg-red-500/10 p-3 text-xs font-bold text-red-400">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <KpiCard
          label="Criados"
          value={t?.created ?? "—"}
          hint={`${t?.blocking ?? 0} bloqueantes • ${t?.stillActive ?? 0} ainda activos`}
        />
        <KpiCard
          label="Resolvidos"
          value={t?.resolved ?? "—"}
          hint={`${t?.rejected ?? 0} rejeitados • ${t?.reopened ?? 0} reabertos`}
          valueClass="text-emerald-400"
        />
        <KpiCard
          label="1ª Resposta no SLA"
          value={formatPercent(rates?.acknowledgedWithinSlaPercent)}
          hint={summary ? `Meta: ${summary.sla.acknowledge} h` : "—"}
          valueClass="text-turquoise"
        />
        <KpiCard
          label="Resolução no SLA"
          value={formatPercent(rates?.resolvedWithinSlaPercent)}
          hint={
            summary
              ? `Meta: ${summary.sla.resolve.BLOCKING} h bloq. / ${summary.sla.resolve.PARTIAL} h parc.`
              : "—"
          }
          valueClass="text-turquoise"
        />
        <KpiCard
          label="MTTA (1ª Resposta)"
          value={formatHours(times?.mttaAvgHours)}
          hint={`Mediana: ${formatHours(times?.mttaMedianHours)}`}
          valueClass="text-amber-400"
        />
        <KpiCard
          label="MTTR (Resolução)"
          value={formatHours(times?.mttrAvgHours)}
          hint={`Mediana: ${formatHours(times?.mttrMedianHours)}`}
          valueClass="text-blue-400"
        />
        <KpiCard
          label="Reincidências"
          value={t?.recurrent ?? "—"}
          hint={`${formatPercent(rates?.recurrencePercent)} dos criados`}
          valueClass="text-red-400"
        />
        <KpiCard
          label="Rejeitados"
          value={t?.rejected ?? "—"}
          hint={`${formatPercent(rates?.rejectionPercent)} dos criados`}
        />
        <KpiCard
          label="Confirmações (+1)"
          value={t?.confirmations ?? "—"}
          hint="Reportes duplicados evitados"
        />
        <KpiCard
          label="Em aberto agora"
          value={backlog?.total ?? "—"}
          hint={`${backlog?.overdue ?? 0} atrasados • ${backlog?.unassigned ?? 0} sem responsável`}
        />
        <KpiCard
          label="Antiguidade"
          value={backlog ? `${backlog.moreThan7Days}` : "—"}
          hint={
            backlog
              ? `>7 dias • ${backlog.from3To7Days} de 3–7 • ${backlog.from1To3Days} de 1–3 • ${backlog.lessThan1Day} <1`
              : "—"
          }
        />
        <KpiCard
          label="Aguarda Peças"
          value={backlog?.waitingParts ?? "—"}
          hint={`${backlog?.unacknowledgedOverSla ?? 0} sem resposta fora do SLA`}
        />
      </div>

      {/* Evolução dos tickets */}
      <ReportSection
        title="Tickets Criados e Resolvidos por Dia"
        subtitle={`${periodLabel} • ${clusterName}`}
        icon="TrendingUp"
      >
        {timeline.status === "ready" ? (
          timeline.data.every((d) => d.created === 0 && d.resolved === 0) ? (
            <ChartState state="empty" message="Sem tickets criados nem resolvidos no período." />
          ) : (
            <TicketsTimelineChart data={timeline.data} />
          )
        ) : (
          <ChartState
            state={timeline.status}
            message={timeline.status === "error" ? timeline.message : undefined}
          />
        )}
      </ReportSection>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Disponibilidade por dia (fotografias horárias) */}
        <ReportSection
          title="Disponibilidade dos Postos"
          subtitle={`${periodLabel} • ${clusterName}`}
          icon="Activity"
        >
          {availability.status === "ready" ? (
            availability.data.every((d) => d.availabilityPercent == null) ? (
              <ChartState
                state="empty"
                message="Sem fotografias horárias no período (são registadas de hora a hora)."
              />
            ) : (
              <AvailabilityChart data={availability.data} />
            )
          ) : (
            <ChartState
              state={availability.status}
              message={availability.status === "error" ? availability.message : undefined}
            />
          )}
        </ReportSection>

        {/* Ocupação por dia da semana e hora */}
        <ReportSection
          title="Ocupação por Dia e Hora"
          subtitle={`${periodLabel} • ${clusterName}`}
          icon="CalendarClock"
        >
          {heatmap.status === "ready" ? (
            isHeatmapEmpty(heatmap.data) ? (
              <ChartState
                state="empty"
                message="Sem fotografias horárias no período (são registadas de hora a hora)."
              />
            ) : (
              <OccupancyHeatmap data={heatmap.data} />
            )
          ) : (
            <ChartState
              state={heatmap.status}
              message={heatmap.status === "error" ? heatmap.message : undefined}
            />
          )}
        </ReportSection>
      </div>

      {/* Top Workstations Table */}
      <Card className="bg-module-card border-border space-y-4 p-5">
        <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h3 className="text-text-primary flex items-center gap-2 text-xs font-black uppercase">
            <Icon name="BarChart3" size="sm" className="text-module-accent" />
            <span>Top Postos com Mais Avarias</span>
          </h3>
          <span className="text-text-secondary font-mono text-xs">{periodLabel}</span>
        </div>

        {isLoading ? (
          <div className="flex justify-center p-8">
            <Icon name="Loader2" size="lg" className="text-module-accent animate-spin" />
          </div>
        ) : topWorkstations.length === 0 ? (
          <p className="text-text-secondary py-8 text-center text-xs">
            Sem avarias registadas no período seleccionado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-border text-text-secondary border-b text-[10px] uppercase">
                  <th className="py-2">Host</th>
                  <th className="py-2">Cluster</th>
                  <th className="py-2">Estado</th>
                  <th className="py-2">Total Tickets</th>
                  <th className="py-2">Bloqueantes</th>
                  <th className="py-2">Reincidências</th>
                  <th className="py-2">Horas c/ Bloqueio</th>
                  <th className="py-2">Principal Problema</th>
                  <th className="py-2">Último Ticket</th>
                  <th className="py-2 text-right">Acção</th>
                </tr>
              </thead>
              <tbody className="divide-border/20 divide-y">
                {topWorkstations.map((w) => (
                  <tr key={w.id} className="hover:bg-module-card/50">
                    <td className="text-text-primary py-3 font-bold">{w.host}</td>
                    <td className="text-text-secondary py-3 font-sans">{w.cluster}</td>
                    <td className="py-3 font-sans">
                      <HealthBadge health={w.health as WsHealth} />
                    </td>
                    <td className="text-module-accent py-3 font-bold">{w.tickets}</td>
                    <td className="py-3 font-bold text-red-400">{w.blocking}</td>
                    <td className="text-text-secondary py-3">{w.recurrent}</td>
                    <td className="text-text-secondary py-3">{formatHours(w.blockingHours)}</td>
                    <td className="py-3 font-sans">
                      {w.topCategory ? <TicketCategoryBadge category={w.topCategory} /> : "—"}
                    </td>
                    <td className="text-text-secondary py-3">{formatDateTime(w.lastTicketAt)}</td>
                    <td className="py-3 text-right font-sans">
                      <Button size="sm" variant="outline" onClick={() => onSelectWorkstation(w.id)}>
                        Ver Ficha
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Tipos de avaria */}
        <Card className="bg-module-card border-border space-y-4 p-5">
          <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h3 className="text-text-primary text-xs font-black uppercase">Tipos de Avaria</h3>
            <span className="text-text-secondary font-mono text-xs">
              {categories?.total ?? 0} tickets (sem rejeitados)
            </span>
          </div>
          {!categories || categories.byCategory.length === 0 ? (
            <p className="text-text-secondary py-4 text-center text-xs">Sem dados no período.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {categories.byCategory.map((c) => (
                <div key={c.category} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <TicketCategoryBadge category={c.category} />
                    <span className="text-text-primary font-mono font-bold">
                      {c.count} ({formatPercent(c.percent)})
                    </span>
                  </div>
                  <div className="text-text-secondary text-[11px]">
                    {c.subcategories
                      .map((s) => `${subcategoryLabel(s.subcategory)}: ${s.count}`)
                      .join(" • ")}
                  </div>
                </div>
              ))}
            </div>
          )}

          <h4 className="text-text-secondary border-border/40 border-t pt-3 text-[11px] font-bold uppercase">
            Causas Reais (indicadas pelo staff)
          </h4>
          {!categories || categories.byRootCause.length === 0 ? (
            <p className="text-text-secondary text-center text-xs">Sem tickets resolvidos.</p>
          ) : (
            <div className="space-y-1 text-xs">
              {categories.byRootCause.map((r) => (
                <div key={r.rootCause} className="flex items-center justify-between gap-2">
                  <span className="text-text-primary">{ROOT_CAUSE_LABEL[r.rootCause] ?? r.rootCause}</span>
                  <span className="text-text-secondary font-mono">
                    {r.count} ({formatPercent(r.percent)})
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Trabalho do staff */}
        <Card className="bg-module-card border-border space-y-4 p-5">
          <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h3 className="text-text-primary text-xs font-black uppercase">Trabalho do Staff</h3>
            <span className="text-text-secondary font-mono text-xs">{periodLabel}</span>
          </div>
          {staffStats.length === 0 ? (
            <p className="text-text-secondary py-4 text-center text-xs">Sem dados no período.</p>
          ) : (
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-border text-text-secondary border-b text-[10px] uppercase">
                  <th className="py-1">Staff</th>
                  <th className="py-1">Resolvidos</th>
                  <th className="py-1">MTTR</th>
                  <th className="py-1">Activos agora</th>
                </tr>
              </thead>
              <tbody>
                {staffStats.map((s) => (
                  <tr key={s.staffId} className="border-border/20 border-b">
                    <td className="text-text-primary py-2 font-bold">
                      {s.staff ? `@${s.staff.login}` : "desconhecido"}
                    </td>
                    <td className="py-2 text-emerald-400">{s.resolved}</td>
                    <td className="text-text-secondary py-2">{formatHours(s.mttrAvgHours)}</td>
                    <td className="text-text-secondary py-2">{s.activeAssigned}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {/* Comparação entre clusters (a API ignora o filtro de cluster) */}
      <Card className="bg-module-card border-border space-y-4 p-5">
        <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h3 className="text-text-primary text-xs font-black uppercase">
            Comparação entre Clusters
          </h3>
          <span className="text-text-secondary font-mono text-xs">
            {periodLabel} • todos os clusters activos
          </span>
        </div>
        {clusterStats.length === 0 ? (
          <p className="text-text-secondary py-4 text-center text-xs">Sem clusters activos.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-border text-text-secondary border-b text-[10px] uppercase">
                  <th className="py-2">Cluster</th>
                  <th className="py-2">Postos</th>
                  <th className="py-2">Tickets</th>
                  <th className="py-2">Bloqueantes</th>
                  <th className="py-2">Tickets / Posto</th>
                  <th className="py-2">MTTR</th>
                  <th className="py-2">Disponibilidade</th>
                  <th className="py-2">Ocupação</th>
                </tr>
              </thead>
              <tbody className="divide-border/20 divide-y">
                {clusterStats.map((c) => (
                  <tr key={c.id}>
                    <td className="text-text-primary py-2 font-sans font-bold">{c.name}</td>
                    <td className="text-text-secondary py-2">{c.workstations}</td>
                    <td className="text-module-accent py-2 font-bold">{c.tickets}</td>
                    <td className="py-2 text-red-400">{c.blocking}</td>
                    <td className="text-text-secondary py-2">
                      {c.ticketsPerWorkstation != null
                        ? c.ticketsPerWorkstation.toLocaleString("pt-PT")
                        : "—"}
                    </td>
                    <td className="text-text-secondary py-2">{formatHours(c.mttrAvgHours)}</td>
                    <td className="py-2 text-emerald-400">{formatPercent(c.availabilityPercent)}</td>
                    <td className="text-text-secondary py-2">{formatPercent(c.occupancyPercent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
