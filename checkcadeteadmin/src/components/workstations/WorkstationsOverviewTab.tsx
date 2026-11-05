"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { fetchReportBacklog } from "@/lib/workstations/client";
import type { WsCluster, WsOverview, WsReportBacklog } from "@/lib/workstations/types";

interface WorkstationsOverviewTabProps {
  overview: WsOverview | null;
  clusters: WsCluster[];
  onSelectCluster: (clusterId: string) => void;
  onNavigateToTickets: () => void;
  refreshKey?: number;
}

export function WorkstationsOverviewTab({
  overview,
  clusters,
  onSelectCluster,
  onNavigateToTickets,
  refreshKey,
}: WorkstationsOverviewTabProps) {
  const [backlog, setBacklog] = useState<WsReportBacklog | null>(null);

  useEffect(() => {
    fetchReportBacklog().then(setBacklog).catch(console.error);
  }, [refreshKey]);

  const ws = overview?.workstations;
  const tickets = overview?.activeTickets || {};
  const totalActiveTickets = Object.values(tickets).reduce((sum, n) => sum + n, 0);

  return (
    <div className="space-y-6">
      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        {/* Total Machines */}
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">Total Postos</span>
          <div className="text-text-primary mt-1 font-mono text-2xl font-black">
            {ws?.totalWorkstations ?? "—"}
          </div>
          <span className="text-text-secondary mt-1 text-[10px]">Em uso (sem desactivados)</span>
        </Card>

        {/* Disponibilidade % */}
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">
            Disponibilidade
          </span>
          <div className="mt-1 font-mono text-2xl font-black text-emerald-400">
            {ws?.availabilityPercent !== null && ws?.availabilityPercent !== undefined
              ? `${ws.availabilityPercent}%`
              : "—"}
          </div>
          <span className="mt-1 text-[10px] text-emerald-400/80">Operacionais ou degradados</span>
        </Card>

        {/* Postos Livres */}
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">
            Livres p/ Cadetes
          </span>
          <div className="text-turquoise mt-1 font-mono text-2xl font-black">
            {ws?.available ?? "—"}
          </div>
          <span className="text-text-secondary mt-1 text-[10px]">Operacionais & livres</span>
        </Card>

        {/* Postos Ocupados */}
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">
            Ocupados Agora
          </span>
          <div className="text-module-accent mt-1 font-mono text-2xl font-black">
            {ws?.occupied ?? "—"}
          </div>
          <span className="text-text-secondary mt-1 text-[10px]">Sessões activas na Intra</span>
        </Card>

        {/* Em Baixo / Degradados */}
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">Com Avaria</span>
          <div className="mt-1 font-mono text-2xl font-black text-red-400">
            {(ws?.health?.DOWN || 0) + (ws?.health?.DEGRADED || 0)}
          </div>
          <span className="mt-1 text-[10px] text-red-400/80">
            {ws?.health?.DOWN || 0} down • {ws?.health?.DEGRADED || 0} degradados
          </span>
        </Card>

        {/* Manutenção */}
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">Manutenção</span>
          <div className="mt-1 font-mono text-2xl font-black text-amber-400">
            {ws?.health?.MAINTENANCE ?? 0}
          </div>
          <span className="text-text-secondary mt-1 text-[10px]">Intervenção staff</span>
        </Card>

        {/* Suspeitos */}
        <Card className="bg-module-card border-border flex flex-col justify-between p-3">
          <span className="text-text-secondary text-[10px] font-bold uppercase">
            Postos Suspeitos
          </span>
          <div className="mt-1 font-mono text-2xl font-black text-amber-500">
            {ws?.suspects ?? 0}
          </div>
          <span className="mt-1 text-[10px] text-amber-500/80">Detectados pelas sessões da Intra</span>
        </Card>
      </div>

      {/* Two columns: Clusters status & Tickets backlog */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Clusters Breakdown */}
        <Card className="bg-module-card border-border space-y-4 p-5">
          <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h3 className="text-text-primary flex items-center gap-2 text-xs font-black uppercase">
              <Icon name="Monitor" size="sm" className="text-module-accent" />
              <span>Estado dos Clusters da 42 Luanda</span>
            </h3>
            <span className="text-text-secondary text-xs">{clusters.length} Clusters</span>
          </div>

          <div className="space-y-3">
            {clusters.map((cluster) => {
              const h = cluster.health || { OK: 0, DEGRADED: 0, DOWN: 0, MAINTENANCE: 0 };
              const total = cluster.totalWorkstations || 0;
              const usable = h.OK + h.DEGRADED;
              const pct = total > 0 ? `${Math.round((usable / total) * 100)}%` : "—";

              return (
                <div
                  key={cluster.id}
                  onClick={() => onSelectCluster(cluster.id)}
                  className="bg-background border-border hover:border-module-accent/60 group cursor-pointer space-y-2 rounded-sm border p-3 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-text-primary group-hover:text-module-accent text-xs font-bold uppercase transition-colors">
                        _{cluster.name}
                        {!cluster.active && (
                          <span className="text-text-secondary ml-2 font-mono text-[10px] normal-case">
                            (desactivado)
                          </span>
                        )}
                      </h4>
                      <p className="text-text-secondary font-mono text-[10px] break-words">
                        Prefixo:{" "}
                        <strong className="text-module-accent">{cluster.hostPrefix || "—"}</strong>{" "}
                        • {cluster.location || "Sem localização"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="font-mono text-xs font-black text-emerald-400">{pct}</span>
                      <div className="text-text-secondary text-[10px]">
                        {cluster.available || 0} livres / {total} postos
                      </div>
                    </div>
                  </div>

                  {/* Visual progress bar */}
                  <div className="bg-border flex h-2 w-full overflow-hidden rounded-full">
                    <div
                      style={{ width: `${total ? (h.OK / total) * 100 : 0}%` }}
                      className="bg-emerald-500"
                      title={`OK: ${h.OK}`}
                    />
                    <div
                      style={{ width: `${total ? (h.DEGRADED / total) * 100 : 0}%` }}
                      className="bg-amber-400"
                      title={`Degradado: ${h.DEGRADED}`}
                    />
                    <div
                      style={{ width: `${total ? (h.DOWN / total) * 100 : 0}%` }}
                      className="bg-red-500"
                      title={`Down: ${h.DOWN}`}
                    />
                    <div
                      style={{ width: `${total ? (h.MAINTENANCE / total) * 100 : 0}%` }}
                      className="bg-purple"
                      title={`Manutenção: ${h.MAINTENANCE}`}
                    />
                  </div>

                  <div className="text-text-secondary flex flex-wrap items-center justify-between gap-x-2 pt-1 font-mono text-[10px]">
                    <span className="font-bold text-emerald-400">{h.OK} OK</span>
                    <span className="font-bold text-amber-400">{h.DEGRADED} Deg</span>
                    <span className="font-bold text-red-400">{h.DOWN} Down</span>
                    <span className="text-purple font-bold">{h.MAINTENANCE} Mnt</span>
                    <span className="text-module-accent font-bold">
                      {cluster.occupied || 0} Ocupados
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Helpdesk Backlog & SLA */}
        <Card className="bg-module-card border-border space-y-4 p-5">
          <div className="border-border/40 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h3 className="text-text-primary flex items-center gap-2 text-xs font-black uppercase">
              <Icon name="AlertCircle" size="sm" className="text-red-400" />
              <span>Fila do Helpdesk & SLA</span>
            </h3>
            <Button size="sm" variant="outline" onClick={onNavigateToTickets}>
              Ver Todos ({totalActiveTickets})
            </Button>
          </div>

          {/* Active tickets status pills */}
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="bg-background rounded-sm border border-red-500/30 p-2.5">
              <span className="text-text-secondary block text-[10px] font-bold uppercase">
                Abertos
              </span>
              <span className="font-mono text-lg font-black text-red-400">
                {tickets["OPEN"] || 0}
              </span>
            </div>
            <div className="bg-background rounded-sm border border-amber-500/30 p-2.5">
              <span className="text-text-secondary block text-[10px] font-bold uppercase">
                Reconhecidos
              </span>
              <span className="font-mono text-lg font-black text-amber-400">
                {tickets["ACKNOWLEDGED"] || 0}
              </span>
            </div>
            <div className="bg-background rounded-sm border border-blue-500/30 p-2.5">
              <span className="text-text-secondary block text-[10px] font-bold uppercase">
                Em Reparação
              </span>
              <span className="font-mono text-lg font-black text-blue-400">
                {tickets["IN_PROGRESS"] || 0}
              </span>
            </div>
            <div className="bg-background border-border rounded-sm border p-2.5">
              <span className="text-text-secondary block text-[10px] font-bold uppercase">
                Aguarda Peças
              </span>
              <span className="text-text-secondary font-mono text-lg font-black">
                {tickets["WAITING_PARTS"] || 0}
              </span>
            </div>
          </div>

          {/* SLA Alerts */}
          {backlog && (
            <div className="border-border space-y-2 border-t pt-2">
              <h4 className="text-text-secondary text-[11px] font-bold uppercase">
                Alertas de Atendimento
              </h4>
              <div className="space-y-1.5 font-mono text-xs">
                {backlog.unacknowledgedOverSla > 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-sm border border-red-500/30 bg-red-500/10 p-2 text-red-400">
                    <span>Sem primeira resposta fora do SLA:</span>
                    <strong className="text-sm font-black">{backlog.unacknowledgedOverSla}</strong>
                  </div>
                )}
                {backlog.overdue > 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-sm border border-amber-500/30 bg-amber-500/10 p-2 text-amber-400">
                    <span>Tickets fora do tempo de resolução:</span>
                    <strong className="text-sm font-black">{backlog.overdue}</strong>
                  </div>
                )}
                <div className="bg-background border-border text-text-secondary flex items-center justify-between gap-2 rounded-sm border p-2">
                  <span>Tickets sem responsável atribuído:</span>
                  <strong className="text-text-primary text-sm font-black">
                    {backlog.unassigned}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
