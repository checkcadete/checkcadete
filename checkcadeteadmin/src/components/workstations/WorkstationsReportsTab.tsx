"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import {
  downloadTicketsCsv,
  fetchReportSummary,
  fetchTopWorkstations,
} from "@/lib/workstations/client";
import type { WsCluster, WsReportSummary, WsReportTopWorkstation } from "@/lib/workstations/types";
import { HealthBadge, formatDateTime } from "./WorkstationsShared";

interface WorkstationsReportsTabProps {
  clusters: WsCluster[];
  onSelectWorkstation: (workstationId: string) => void;
}

export function WorkstationsReportsTab({
  clusters,
  onSelectWorkstation,
}: WorkstationsReportsTabProps) {
  const [summary, setSummary] = useState<WsReportSummary | null>(null);
  const [topWorkstations, setTopWorkstations] = useState<WsReportTopWorkstation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedClusterId, setSelectedClusterId] = useState<string>("ALL");

  useEffect(() => {
    setIsLoading(true);
    const clusterId = selectedClusterId !== "ALL" ? selectedClusterId : undefined;
    Promise.all([fetchReportSummary({ clusterId }), fetchTopWorkstations({ clusterId, limit: 10 })])
      .then(([s, top]) => {
        setSummary(s);
        setTopWorkstations(top);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [selectedClusterId]);

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const blob = await downloadTicketsCsv({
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
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Filter & Export Bar */}
      <Card className="bg-module-card border-border flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-text-secondary text-xs font-bold uppercase">
            Filtrar por Cluster:
          </span>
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">Criados (30d)</span>
          <div className="text-text-primary mt-1 font-mono text-2xl font-black">
            {summary?.ticketsCreated ?? "—"}
          </div>
          <span className="text-text-secondary mt-1 text-[10px]">Reportes de alunos</span>
        </Card>

        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">Resolvidos</span>
          <div className="mt-1 font-mono text-2xl font-black text-emerald-400">
            {summary?.ticketsResolved ?? "—"}
          </div>
          <span className="mt-1 text-[10px] text-emerald-400/80">Concluídos com sucesso</span>
        </Card>

        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">
            Cumprimento SLA
          </span>
          <div className="text-turquoise mt-1 font-mono text-2xl font-black">
            {summary?.slaCompliancePercent !== null && summary?.slaCompliancePercent !== undefined
              ? `${summary.slaCompliancePercent}%`
              : "—"}
          </div>
          <span className="text-turquoise/80 mt-1 text-[10px]">Dentro do prazo</span>
        </Card>

        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">
            MTTA (1ª Resposta)
          </span>
          <div className="mt-1 font-mono text-2xl font-black text-amber-400">
            {summary?.mttaHours !== null && summary?.mttaHours !== undefined
              ? `${summary.mttaHours}h`
              : "—"}
          </div>
          <span className="text-text-secondary mt-1 text-[10px]">Até reconhecimento</span>
        </Card>

        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">
            MTTR (Resolução)
          </span>
          <div className="mt-1 font-mono text-2xl font-black text-blue-400">
            {summary?.mttrHours !== null && summary?.mttrHours !== undefined
              ? `${summary.mttrHours}h`
              : "—"}
          </div>
          <span className="text-text-secondary mt-1 text-[10px]">Tempo médio de reparação</span>
        </Card>

        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">Reincidências</span>
          <div className="mt-1 font-mono text-2xl font-black text-red-400">
            {summary?.recurrentCount ?? 0}
          </div>
          <span className="mt-1 text-[10px] text-red-400/80">Problemas repetidos</span>
        </Card>
      </div>

      {/* Top Workstations Table */}
      <Card className="bg-module-card border-border space-y-4 p-5">
        <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h3 className="text-text-primary flex items-center gap-2 text-xs font-black uppercase">
            <Icon name="BarChart3" size="sm" className="text-module-accent" />
            <span>Top Postos com Mais Avarias</span>
          </h3>
          <span className="text-text-secondary font-mono text-xs">Últimos 30 dias</span>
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
                  <th className="py-2">Horas Indisponível</th>
                  <th className="py-2">Principal Problema</th>
                  <th className="py-2 text-right">Acção</th>
                </tr>
              </thead>
              <tbody className="divide-border/20 divide-y">
                {topWorkstations.map((w) => (
                  <tr key={w.id} className="hover:bg-module-card/50">
                    <td className="text-text-primary py-3 font-bold">{w.host}</td>
                    <td className="text-text-secondary py-3 font-sans">{w.cluster}</td>
                    <td className="py-3 font-sans">
                      <HealthBadge health={w.health} />
                    </td>
                    <td className="text-module-accent py-3 font-bold">{w.tickets}</td>
                    <td className="py-3 font-bold text-red-400">{w.blocking}</td>
                    <td className="text-text-secondary py-3">
                      {Math.round(w.blockingHours * 10) / 10}h
                    </td>
                    <td className="text-text-primary py-3 font-bold uppercase">
                      {w.topCategory || "—"}
                    </td>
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
    </div>
  );
}
