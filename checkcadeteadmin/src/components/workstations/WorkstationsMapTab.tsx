"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { fetchWorkstations } from "@/lib/workstations/client";
import type { WsCluster, WsHealth, WsWorkstation } from "@/lib/workstations/types";
import { ClusterFloorPlan } from "./ClusterFloorPlan";
import {
  StationFilterBar,
  activeTicketCount,
  healthStyle,
  isOnMap,
  matchesStationFilter,
  type StationFilterId,
} from "./stationStatus";

type MapView = "grid" | "plan";
const VIEW_STORAGE_KEY = "postos.mapa.vista";

// Vista escolhida da última vez (sem armazenamento local: Grelha)
function readStoredView(): MapView {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "plan" ? "plan" : "grid";
  } catch {
    return "grid";
  }
}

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
  const [healthFilter, setHealthFilter] = useState<StationFilterId>("ALL");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<MapView>(readStoredView);
  const [allWorkstations, setAllWorkstations] = useState<WsWorkstation[]>([]);
  const [isLoadingAll, setIsLoadingAll] = useState(false);

  const activeCluster = clusters.find((c) => c.id === selectedClusterId) || clusters[0];

  const changeView = (next: MapView) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // Sem armazenamento local: a vista não fica memorizada
    }
  };

  const activeClusterId = activeCluster?.id;

  // Ao mudar de cluster não mostrar os postos do anterior
  useEffect(() => {
    setWorkstations([]);
  }, [activeClusterId]);

  useEffect(() => {
    if (!activeClusterId) return;
    let cancelled = false;
    // A API devolve no máximo 100 por página: pedir todas as páginas do cluster
    const load = async () => {
      setIsLoading(true);
      try {
        const all: WsWorkstation[] = [];
        for (let page = 1; ; page++) {
          const res = await fetchWorkstations({ clusterId: activeClusterId, page, perPage: 100 });
          all.push(...res.data);
          if (!res.pagination?.hasNextPage) break;
        }
        if (!cancelled) setWorkstations(all.filter(isOnMap));
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [activeClusterId, refreshKey]);

  // A planta mostra todos os clusters ao mesmo tempo
  useEffect(() => {
    if (view !== "plan") return;
    let cancelled = false;
    const loadAll = async () => {
      setIsLoadingAll(true);
      try {
        const all: WsWorkstation[] = [];
        for (let page = 1; ; page++) {
          const res = await fetchWorkstations({ page, perPage: 100 });
          all.push(...res.data);
          if (!res.pagination?.hasNextPage) break;
        }
        if (!cancelled) setAllWorkstations(all.filter(isOnMap));
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setIsLoadingAll(false);
      }
    };
    loadAll();
    return () => {
      cancelled = true;
    };
  }, [view, refreshKey]);

  const matchesFilters = (ws: WsWorkstation) => {
    if (!matchesStationFilter(ws, healthFilter)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        ws.host.toLowerCase().includes(q) ||
        (ws.label && ws.label.toLowerCase().includes(q)) ||
        (ws.occupancy?.login && ws.occupancy.login.toLowerCase().includes(q))
      );
    }
    return true;
  };

  const matchesSearch = (ws: WsWorkstation) => {
    const q = search.trim().toLowerCase();
    if (!q) return false;
    return (
      ws.host.toLowerCase().includes(q) ||
      (ws.occupancy?.login?.toLowerCase().includes(q) ?? false)
    );
  };

  const filteredWorkstations = workstations.filter(matchesFilters);

  // Group workstations by row for structured row-by-row rendering
  const rowsMap = new Map<number, WsWorkstation[]>();
  const unassignedRow: WsWorkstation[] = [];

  filteredWorkstations.forEach((ws) => {
    if (ws.row != null) {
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
      <div className="bg-surface border-border flex flex-wrap items-center justify-between gap-4 rounded-sm border p-4">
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
                  className={`py-0.2 rounded px-1.5 font-mono text-[10px] ${isSelected ? "bg-black/20" : "bg-background"}`}
                >
                  {c.totalWorkstations || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* View toggle & Search */}
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div
            role="group"
            aria-label="Vista do mapa"
            className="border-border bg-background flex shrink-0 rounded-sm border p-0.5"
          >
            {[
              { id: "grid" as const, label: "Grelha", icon: "LayoutGrid" },
              { id: "plan" as const, label: "Planta", icon: "Map" },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={view === option.id}
                onClick={() => changeView(option.id)}
                className={`flex items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-black uppercase transition-all ${
                  view === option.id
                    ? "bg-module-accent text-module-accent-fg"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Icon name={option.icon} size="xs" />
                {option.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Procurar posto ou cadete..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-background border-border text-text-primary placeholder:text-text-secondary/60 focus:border-module-accent min-w-0 flex-1 rounded-sm border px-3 sm:flex-none py-1.5 text-xs outline-hidden"
          />
        </div>
      </div>

      {/* Filtros: cada um com o marcador e a cor que tem no mapa, e quantos postos há */}
      <StationFilterBar
        workstations={view === "plan" ? allWorkstations : workstations}
        value={healthFilter}
        onChange={setHealthFilter}
        scope={view === "plan" ? "Todos os clusters" : (activeCluster?.name ?? "")}
      />

      {/* Floor plan of the school */}
      {view === "plan" ? (
        isLoadingAll && allWorkstations.length === 0 ? (
          <div className="flex justify-center p-16">
            <Icon name="Loader2" size="xl" className="text-module-accent animate-spin" />
          </div>
        ) : (
          <ClusterFloorPlan
            clusters={clusters}
            workstations={allWorkstations}
            selectedClusterId={activeCluster?.id}
            onSelectCluster={onSelectCluster}
            onSelectWorkstation={onSelectWorkstation}
            isDimmed={(ws) => !matchesFilters(ws)}
            isHighlighted={matchesSearch}
          />
        )
      ) : /* Grid of Workstations */
      isLoading && workstations.length === 0 ? (
        <div className="flex justify-center p-16">
          <Icon name="Loader2" size="xl" className="text-module-accent animate-spin" />
        </div>
      ) : filteredWorkstations.length === 0 ? (
        <div className="text-text-secondary bg-surface border-border rounded-sm border p-16 text-center text-xs">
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

  return (
    <div
      onClick={onClick}
      className={`group relative flex min-h-19.5 min-w-0 cursor-pointer flex-col justify-between rounded-sm border p-2.5 transition-all duration-200 select-none ${healthStyle(workstation.health).card}`}
    >
      {/* Top line: host & icons */}
      <div className="flex items-start justify-between gap-1">
        <span className="text-text-primary truncate font-mono text-xs font-black tracking-tight">
          {workstation.host}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {workstation.suspect && (
            <span title="Posto suspeito" className="text-orange-500">
              <Icon name="AlertTriangle" size="xs" />
            </span>
          )}
          {activeTicketCount(workstation) > 0 && (
            <span
              title={`${activeTicketCount(workstation)} tickets activos`}
              className="rounded-full bg-red-500 px-1 font-mono text-[9px] font-bold text-white"
            >
              !{activeTicketCount(workstation)}
            </span>
          )}
        </div>
      </div>

      {/* Middle/Bottom: Occupant or seat label */}
      <div className="mt-2 flex items-center justify-between font-mono text-[10px]">
        {isOccupied ? (
          <span className="text-module-on-surface truncate font-bold">@{workstation.occupancy?.login}</span>
        ) : (
          <span className="text-text-secondary/70 truncate">
            {workstation.label || (workstation.seat != null ? `Lugar ${workstation.seat}` : "Livre")}
          </span>
        )}

        {/* Ocupado: o mesmo ponto que na planta */}
        {isOccupied && <span title="Ocupado" className="bg-module-accent h-2 w-2 shrink-0 rounded-full" />}
      </div>
    </div>
  );
}
