"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { fetchWorkstations } from "@/lib/workstations/client";
import type { WsCluster, WsHealth, WsWorkstation } from "@/lib/workstations/types";
import { HealthBadge } from "./WorkstationsShared";

interface WorkstationsMapTabProps {
  clusters: WsCluster[];
  selectedClusterId: string;
  onSelectCluster: (clusterId: string) => void;
  onSelectWorkstation: (workstationId: string) => void;
  refreshKey?: number;
}

export function WorkstationsMapTab({
  clusters,
  selectedClusterId,
  onSelectCluster,
  onSelectWorkstation,
  refreshKey,
}: WorkstationsMapTabProps) {
  const [workstations, setWorkstations] = useState<WsWorkstation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [healthFilter, setHealthFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const activeCluster = clusters.find((c) => c.id === selectedClusterId) || clusters[0];

  useEffect(() => {
    if (!activeCluster) return;
    setIsLoading(true);
    fetchWorkstations({
      clusterId: activeCluster.id,
      perPage: 100,
    })
      .then((res) => setWorkstations(res.data))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [activeCluster, refreshKey]);

  const filteredWorkstations = workstations.filter((ws) => {
    if (healthFilter === "OCCUPIED" && !ws.occupancy?.occupied) return false;
    if (healthFilter === "SUSPECT" && !ws.suspect) return false;
    if (
      healthFilter !== "ALL" &&
      healthFilter !== "OCCUPIED" &&
      healthFilter !== "SUSPECT" &&
      ws.health !== healthFilter
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        ws.host.toLowerCase().includes(q) ||
        (ws.label && ws.label.toLowerCase().includes(q)) ||
        (ws.occupancy?.login && ws.occupancy.login.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Group workstations by row for structured row-by-row rendering
  const rowsMap = new Map<number, WsWorkstation[]>();
  const unassignedRow: WsWorkstation[] = [];

  filteredWorkstations.forEach((ws) => {
    if (ws.row) {
      const list = rowsMap.get(ws.row) || [];
      list.push(ws);
      rowsMap.set(ws.row, list);
    } else {
      unassignedRow.push(ws);
    }
  });

  const sortedRows = Array.from(rowsMap.keys()).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {/* Cluster Selector Toolbar */}
      <div className="bg-module-card border-border flex flex-wrap items-center justify-between gap-4 rounded-sm border p-4">
        <div className="flex flex-wrap items-center gap-2">
          {clusters.map((c) => {
            const isSelected = activeCluster?.id === c.id;
            return (
              <button
                key={c.id}
                onClick={() => onSelectCluster(c.id)}
                className={`flex items-center gap-2 rounded-sm px-4 py-2 text-xs font-black uppercase transition-all ${
                  isSelected
                    ? "bg-module-accent text-module-accent-fg shadow-md"
                    : "bg-background border-border text-text-secondary hover:text-text-primary hover:border-module-accent/50 border"
                }`}
              >
                <Icon name="Monitor" size="xs" />
                <span>_{c.name}</span>
                <span
                  className={`py-0.2 rounded px-1.5 font-mono text-[10px] ${isSelected ? "bg-black/20" : "bg-module-card"}`}
                >
                  {c.totalWorkstations || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <input
            type="text"
            placeholder="Procurar posto ou cadete..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-background border-border text-text-primary placeholder:text-text-secondary/60 focus:border-module-accent rounded-sm border px-3 py-1.5 text-xs outline-hidden"
          />
        </div>
      </div>

      {/* Filter and Legend Strip */}
      <div className="bg-module-card/40 border-border flex flex-wrap items-center justify-between gap-3 rounded-sm border px-4 py-2.5 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: "ALL", label: "Todos" },
            { id: "OK", label: "Operacionais", color: "text-emerald-400" },
            { id: "DEGRADED", label: "Degradados", color: "text-amber-400" },
            { id: "DOWN", label: "Em Baixo", color: "text-red-400" },
            { id: "MAINTENANCE", label: "Manutenção", color: "text-purple" },
            { id: "OCCUPIED", label: "Ocupados", color: "text-module-accent" },
            { id: "SUSPECT", label: "Suspeitos", color: "text-amber-500" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setHealthFilter(f.id)}
              className={`rounded-sm px-3 py-1 text-xs font-bold uppercase transition-all ${
                healthFilter === f.id
                  ? "bg-module-accent/20 text-module-accent border-module-accent/40 border"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Legend */}
        <div className="text-text-secondary flex items-center gap-3 font-mono text-[11px]">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/80" /> OK
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-amber-400/80" /> Degradado
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-xs bg-red-500/80" /> Em Baixo
          </span>
          <span className="flex items-center gap-1">
            <span className="bg-purple/80 h-2.5 w-2.5 rounded-xs" /> Manutenção
          </span>
          <span className="flex items-center gap-1">
            <span className="border-turquoise h-2.5 w-2.5 rounded-full border-2" /> Ocupado
          </span>
        </div>
      </div>

      {/* Grid of Workstations */}
      {isLoading ? (
        <div className="flex justify-center p-16">
          <Icon name="Loader2" size="xl" className="text-module-accent animate-spin" />
        </div>
      ) : filteredWorkstations.length === 0 ? (
        <div className="text-text-secondary bg-module-card border-border rounded-sm border p-16 text-center text-xs">
          Nenhum posto encontrado para o filtro seleccionado.
        </div>
      ) : (
        <div className="space-y-6">
          {sortedRows.map((rowNum) => {
            const rowStations = (rowsMap.get(rowNum) || []).sort(
              (a, b) => (a.seat || 0) - (b.seat || 0),
            );
            return (
              <div key={rowNum} className="space-y-2">
                <span className="text-text-secondary font-mono text-[10px] font-black tracking-widest uppercase">
                  _FILA {rowNum} ({rowStations.length} postos)
                </span>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9">
                  {rowStations.map((ws) => (
                    <WorkstationCard
                      key={ws.id}
                      workstation={ws}
                      onClick={() => onSelectWorkstation(ws.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {unassignedRow.length > 0 && (
            <div className="border-border space-y-2 border-t pt-4">
              <span className="text-text-secondary font-mono text-[10px] font-black tracking-widest uppercase">
                _OUTROS POSTOS ({unassignedRow.length})
              </span>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9">
                {unassignedRow.map((ws) => (
                  <WorkstationCard
                    key={ws.id}
                    workstation={ws}
                    onClick={() => onSelectWorkstation(ws.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function WorkstationCard({
  workstation,
  onClick,
}: {
  workstation: WsWorkstation;
  onClick: () => void;
}) {
  const isOccupied = !!workstation.occupancy?.occupied;

  const getBorderAndBg = () => {
    if (workstation.health === "DOWN") {
      return "border-red-500/60 bg-red-500/10 hover:border-red-400";
    }
    if (workstation.health === "DEGRADED") {
      return "border-amber-500/60 bg-amber-500/10 hover:border-amber-400";
    }
    if (workstation.health === "MAINTENANCE") {
      return "border-purple/60 bg-purple/10 hover:border-purple";
    }
    if (isOccupied) {
      return "border-turquoise/60 bg-turquoise/10 hover:border-turquoise";
    }
    return "border-border bg-module-card hover:border-module-accent/60";
  };

  return (
    <div
      onClick={onClick}
      className={`group relative flex min-h-[78px] cursor-pointer flex-col justify-between rounded-sm border p-2.5 transition-all duration-200 select-none ${getBorderAndBg()}`}
    >
      {/* Top line: host & icons */}
      <div className="flex items-start justify-between gap-1">
        <span className="text-text-primary truncate font-mono text-xs font-black tracking-tight">
          {workstation.host}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {workstation.suspect && (
            <span title="Posto suspeito" className="text-amber-500">
              <Icon name="AlertTriangle" size="xs" />
            </span>
          )}
          {workstation.issues && workstation.issues.length > 0 && (
            <span
              title={`${workstation.issues.length} tickets activos`}
              className="py-0.2 rounded-xs bg-red-500/20 px-1 font-mono text-[9px] font-bold text-red-400"
            >
              !{workstation.issues.length}
            </span>
          )}
        </div>
      </div>

      {/* Middle/Bottom: Occupant or seat label */}
      <div className="mt-2 flex items-center justify-between font-mono text-[10px]">
        {isOccupied ? (
          <span className="text-turquoise truncate font-bold">@{workstation.occupancy?.login}</span>
        ) : (
          <span className="text-text-secondary/70 truncate">
            {workstation.label || (workstation.seat ? `Lugar ${workstation.seat}` : "Livre")}
          </span>
        )}

        {/* Small health dot */}
        <span
          className={`h-2 w-2 rounded-full ${
            workstation.health === "OK"
              ? isOccupied
                ? "bg-turquoise animate-pulse"
                : "bg-emerald-400"
              : workstation.health === "DEGRADED"
                ? "bg-amber-400"
                : workstation.health === "DOWN"
                  ? "animate-ping bg-red-500"
                  : "bg-purple"
          }`}
        />
      </div>
    </div>
  );
}
