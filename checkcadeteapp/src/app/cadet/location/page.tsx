"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { api } from "@/shared/utils/apiClient.util";
import { ENV } from "@/shared/utils/env.utils";
import { WorkstationModal } from "@/components/cadet/workstations/WorkstationModal";
import { ReportTicketModal } from "@/components/cadet/workstations/ReportTicketModal";
import { WorkstationQrScannerModal } from "@/components/cadet/workstations/WorkstationQrScannerModal";
import { ClusterFloorPlan } from "@/components/cadet/workstations/ClusterFloorPlan";
import {
  StationFilterBar,
  healthStyle,
  matchesStationFilter,
  type StationFilterId,
} from "@/components/cadet/workstations/stationStatus";

type MapView = "grid" | "plan";
const VIEW_STORAGE_KEY = "postos.mapa.vista";

// Vista escolhida da última vez. No servidor é sempre a grelha (sem erro de hidratação).
const viewListeners = new Set<() => void>();
let memoryView: MapView | null = null;

function readStoredView(): MapView {
  if (memoryView) return memoryView;
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "plan" ? "plan" : "grid";
  } catch {
    return "grid";
  }
}

function storeView(next: MapView) {
  memoryView = next;
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, next);
  } catch {
    // Sem armazenamento local: a vista só fica memorizada até sair da página
  }
  viewListeners.forEach((listener) => listener());
}

function subscribeView(listener: () => void) {
  viewListeners.add(listener);
  return () => {
    viewListeners.delete(listener);
  };
}

interface ClusterSummary {
  id: string;
  name: string;
  slug: string;
  hostPrefix?: string | null;
  location?: string | null;
  totalWorkstations: number;
  occupied: number;
  available: number;
  health: {
    OK: number;
    DEGRADED: number;
    DOWN: number;
    MAINTENANCE: number;
  };
}

interface WorkstationItem {
  id: string;
  host: string;
  label?: string | null;
  row?: number | null;
  seat?: number | null;
  posX?: number | null;
  posY?: number | null;
  health: "OK" | "DEGRADED" | "DOWN" | "MAINTENANCE";
  maintenanceNote?: string | null;
  occupancy?: { occupied: boolean; login?: string; since?: string };
  issues?: Array<{
    id: string;
    category: string;
    subcategory?: string | null;
    impact: "BLOCKING" | "PARTIAL";
    status: string;
    createdAt: string;
    _count?: { confirmations: number };
  }>;
}

export default function CadetLocationPage() {
  const { user } = useAuth();
  const { t } = useI18n();

  const [clusters, setClusters] = useState<ClusterSummary[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<string>("");
  const [clusterData, setClusterData] = useState<{
    cluster: ClusterSummary;
    totalWorkstations: number;
    occupied: number;
    available: number;
    health: ClusterSummary["health"];
    workstations: WorkstationItem[];
  } | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StationFilterId>("ALL");
  const [search, setSearch] = useState("");

  // Modals
  const [inspectWorkstationId, setInspectWorkstationId] = useState<string | null>(null);
  const [reportForWorkstation, setReportForWorkstation] = useState<any>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Vista: grelha por filas (por defeito) ou planta da escola
  const view = useSyncExternalStore(subscribeView, readStoredView, () => "grid" as MapView);
  const changeView = storeView;
  const [planMaps, setPlanMaps] = useState<
    Record<string, { totalWorkstations: number; available: number; workstations: WorkstationItem[] }>
  >({});
  const [planLoaded, setPlanLoaded] = useState(false);

  // 1. Load clusters list
  const loadClusters = useCallback(async () => {
    try {
      const res = await api.get("/api/v1/workstations/clusters");
      const list: ClusterSummary[] = res.data?.data || [];
      setClusters(list);
      if (list.length > 0 && !selectedClusterId) {
        setSelectedClusterId(list[0].id);
      }
    } catch (err) {
      console.error("Failed to load clusters:", err);
    }
  }, [selectedClusterId]);

  useEffect(() => {
    loadClusters();
  }, [loadClusters]);

  // 2. Load cluster map
  const loadClusterMap = useCallback(async (clusterId: string, showLoading = false) => {
    if (!clusterId) return;
    if (showLoading) setIsLoading(true);
    try {
      const res = await api.get(`/api/v1/workstations/clusters/${clusterId}/map`);
      setClusterData(res.data?.data);
    } catch (err) {
      console.error("Failed to load cluster map:", err);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClusterId) {
      loadClusterMap(selectedClusterId, true);
    }
  }, [selectedClusterId, loadClusterMap]);

  // 2b. Planta: os mapas de todos os clusters
  const loadPlanMaps = useCallback(async () => {
    if (clusters.length === 0) return;
    try {
      const results = await Promise.all(
        clusters.map((c) =>
          api
            .get(`/api/v1/workstations/clusters/${c.id}/map`)
            .then((res) => [c.id, res.data?.data] as const)
            .catch(() => [c.id, null] as const),
        ),
      );
      const next: typeof planMaps = {};
      for (const [id, data] of results) {
        if (data) {
          next[id] = {
            totalWorkstations: data.totalWorkstations ?? 0,
            available: data.available ?? 0,
            workstations: data.workstations ?? [],
          };
        }
      }
      setPlanMaps(next);
    } finally {
      setPlanLoaded(true);
    }
  }, [clusters]);

  useEffect(() => {
    if (view === "plan") loadPlanMaps();
  }, [view, loadPlanMaps]);

  // Os eventos chegam em rajada (sincronização com a Intra): uma recarga por rajada
  const planReloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedulePlanReload = useCallback(() => {
    if (planReloadTimer.current) clearTimeout(planReloadTimer.current);
    planReloadTimer.current = setTimeout(() => loadPlanMaps(), 600);
  }, [loadPlanMaps]);

  useEffect(
    () => () => {
      if (planReloadTimer.current) clearTimeout(planReloadTimer.current);
    },
    [],
  );

  // 3. Connect to SSE Live Stream (na planta: todos os clusters)
  useEffect(() => {
    if (!selectedClusterId) return;

    let eventSource: EventSource | null = null;
    try {
      const streamUrl =
        view === "plan"
          ? `${ENV.API_URL}/workstations/stream`
          : `${ENV.API_URL}/workstations/stream?clusterId=${selectedClusterId}`;
      eventSource = new EventSource(streamUrl, { withCredentials: true });

      const onChange = (e: MessageEvent) => {
        if (view === "plan") {
          schedulePlanReload();
          try {
            if (JSON.parse(e.data)?.clusterId !== selectedClusterId) return;
          } catch {
            // Sem clusterId: recarrega também o cluster seleccionado
          }
        }
        loadClusterMap(selectedClusterId, false);
      };

      eventSource.addEventListener("health", onChange);
      eventSource.addEventListener("occupancy", onChange);
      eventSource.addEventListener("ticket", onChange);

      eventSource.onerror = () => {
        // SSE reconnects automatically by browser spec
      };
    } catch {
      // SSE not supported or network error
    }

    return () => {
      eventSource?.close();
    };
  }, [selectedClusterId, loadClusterMap, view, schedulePlanReload]);

  const workstations = clusterData?.workstations || [];

  // Filter workstations
  const matchesFilters = (ws: WorkstationItem) => {
    if (!matchesStationFilter(ws, statusFilter)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchHost = ws.host.toLowerCase().includes(q);
      const matchLogin = ws.occupancy?.login?.toLowerCase().includes(q);
      return matchHost || matchLogin;
    }
    return true;
  };

  const matchesSearch = (ws: WorkstationItem) => {
    const q = search.trim().toLowerCase();
    if (!q) return false;
    return ws.host.toLowerCase().includes(q) || !!ws.occupancy?.login?.toLowerCase().includes(q);
  };

  const filteredWorkstations = workstations.filter(matchesFilters);

  const planClusters = clusters.map((c) => ({
    ...c,
    totalWorkstations: planMaps[c.id]?.totalWorkstations ?? c.totalWorkstations,
    available: planMaps[c.id]?.available ?? c.available,
  }));
  const planWorkstations = clusters.flatMap((c) =>
    (planMaps[c.id]?.workstations ?? []).map((ws) => ({ ...ws, clusterId: c.id })),
  );

  // Group by rows
  const rowsMap = new Map<number, WorkstationItem[]>();
  const unassignedRow: WorkstationItem[] = [];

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
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Page Title & Subtitle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div>
          <h1 className="font-heading font-black text-2xl uppercase tracking-tight text-purple-deep flex items-center gap-2">
            <span className="text-turquoise">_</span>
            <span>{t("Mapa dos Clusters")}</span>
          </h1>
          <p className="text-xs text-gray mt-1">
            {t("Consulta a ocupação em tempo real, onde estão os teus colegas e o estado de funcionamento dos postos.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t("Vista do mapa")}
            className="flex border border-lavender/40 p-0.5 bg-lavender/20 rounded-sm"
          >
            {[
              { id: "grid" as const, label: t("Grelha"), icon: "LayoutGrid" },
              { id: "plan" as const, label: t("Planta"), icon: "Map" },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={view === option.id}
                onClick={() => changeView(option.id)}
                className={`px-3 py-1 text-xs font-black uppercase rounded-sm flex items-center gap-1.5 transition-all cursor-pointer ${
                  view === option.id
                    ? "bg-purple text-white shadow-xs"
                    : "text-purple/70 hover:text-purple"
                }`}
              >
                <Icon name={option.icon} size="xs" />
                {option.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsScannerOpen(true)}
            className="px-3.5 py-1.5 bg-purple hover:bg-purple-deep text-white font-black text-xs uppercase tracking-wider rounded-sm transition-all flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Icon name="Camera" size="xs" className="text-turquoise" />
            <span>{t("Escanear Posto")}</span>
          </button>

          {user?.login && (
            <div className="self-start sm:self-auto px-3 py-1.5 rounded-sm bg-turquoise/15 border border-turquoise/40 text-xs font-mono text-purple-deep flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 shrink-0 rounded-full bg-turquoise animate-pulse" />
              <span className="break-all">@{user.login}</span>
            </div>
          )}
        </div>
      </div>

      {/* Cluster Tabs & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-4 rounded-sm border border-lavender/40 shadow-xs">
        {/* Cluster buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {clusters.map((c) => {
            const isSelected = selectedClusterId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedClusterId(c.id)}
                className={`px-4 py-2 text-xs font-black uppercase rounded-sm transition-all flex items-center gap-2 ${
                  isSelected
                    ? "bg-purple text-white shadow-md clip-42-corner-sm"
                    : "bg-lavender/30 text-purple hover:bg-lavender hover:text-purple-deep"
                }`}
              >
                <Icon name="Monitor" size="xs" className={isSelected ? "text-turquoise" : "text-gray"} />
                <span className="break-all">_{c.name}</span>
                <span className={`text-[10px] font-mono shrink-0 px-1.5 py-0.2 rounded-xs ${isSelected ? "bg-white/20" : "bg-surface"}`}>
                  {c.available}/{c.totalWorkstations}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Icon name="Search" size="xs" className="absolute left-3 top-3 text-gray pointer-events-none" />
          <input
            type="text"
            placeholder={t("Procurar posto ou cadete...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 bg-lavender/20 border border-lavender/40 rounded-sm text-xs text-ink placeholder:text-gray/60 focus:border-purple outline-hidden font-mono"
          />
        </div>
      </div>

      {/* Filtros: cada um com o marcador e a cor que tem no mapa, e quantos postos há.
          Na planta contam todos os clusters (é o que está desenhado); na grelha, o cluster escolhido. */}
      <StationFilterBar
        workstations={view === "plan" ? planWorkstations : workstations}
        value={statusFilter}
        onChange={setStatusFilter}
        scope={
          view === "plan"
            ? t("Todos os clusters")
            : (clusterData?.cluster?.name ?? clusters.find((c) => c.id === selectedClusterId)?.name ?? "")
        }
      />

      {/* Planta da escola (todos os clusters) */}
      {view === "plan" ? (
        !planLoaded ? (
          <div className="flex justify-center p-20">
            <Icon name="Loader2" size="xl" className="animate-spin text-purple" />
          </div>
        ) : (
          <ClusterFloorPlan
            clusters={planClusters}
            workstations={planWorkstations}
            selectedClusterId={selectedClusterId}
            currentUserLogin={user?.login}
            onSelectCluster={setSelectedClusterId}
            onSelectWorkstation={setInspectWorkstationId}
            isDimmed={(ws) => !matchesFilters(ws as WorkstationItem)}
            isHighlighted={(ws) => matchesSearch(ws as WorkstationItem)}
          />
        )
      ) : /* Main Workstations Grid */
      isLoading ? (
        <div className="flex justify-center p-20">
          <Icon name="Loader2" size="xl" className="animate-spin text-purple" />
        </div>
      ) : filteredWorkstations.length === 0 ? (
        <div className="p-16 text-center text-xs text-gray bg-surface border border-lavender/30 rounded-sm">
          {t("Nenhum posto encontrado para este filtro.")}
        </div>
      ) : (
        <div className="space-y-6">
          {sortedRows.map((rowNum) => {
            const rowStations = (rowsMap.get(rowNum) || []).sort((a, b) => (a.seat || 0) - (b.seat || 0));
            return (
              <div key={rowNum} className="space-y-2">
                <span className="text-[10px] font-mono uppercase font-black tracking-widest text-gray">
                  _FILA {rowNum} ({rowStations.length} postos)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-3">
                  {rowStations.map((ws) => (
                    <CadetStationCard
                      key={ws.id}
                      workstation={ws}
                      isCurrentUser={user?.login ? ws.occupancy?.login === user.login : false}
                      onClick={() => setInspectWorkstationId(ws.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {unassignedRow.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-lavender/30">
              <span className="text-[10px] font-mono uppercase font-black tracking-widest text-gray">
                _OUTROS POSTOS ({unassignedRow.length})
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-3">
                {unassignedRow.map((ws) => (
                  <CadetStationCard
                    key={ws.id}
                    workstation={ws}
                    isCurrentUser={user?.login ? ws.occupancy?.login === user.login : false}
                    onClick={() => setInspectWorkstationId(ws.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <WorkstationModal
        workstationId={inspectWorkstationId}
        currentUserLogin={user?.login}
        isOpen={!!inspectWorkstationId}
        onClose={() => setInspectWorkstationId(null)}
        onReportProblem={(ws) => {
          setInspectWorkstationId(null);
          setReportForWorkstation(ws);
        }}
        onSuccess={() => {
          loadClusterMap(selectedClusterId, false);
          if (view === "plan") loadPlanMaps();
        }}
      />

      <ReportTicketModal
        workstation={reportForWorkstation}
        isOpen={!!reportForWorkstation}
        onClose={() => setReportForWorkstation(null)}
        onSuccess={() => {
          loadClusterMap(selectedClusterId, false);
          loadClusters();
          if (view === "plan") loadPlanMaps();
        }}
      />

      <WorkstationQrScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
      />
    </div>
  );
}

function CadetStationCard({
  workstation,
  isCurrentUser,
  onClick,
}: {
  workstation: WorkstationItem;
  isCurrentUser: boolean;
  onClick: () => void;
}) {
  const isOccupied = !!workstation.occupancy?.occupied;
  const hasIssues = workstation.issues && workstation.issues.length > 0;

  const getCardStyle = () => {
    if (isCurrentUser) {
      return "bg-turquoise/15 border-2 border-turquoise shadow-md ring-2 ring-turquoise/30";
    }
    return healthStyle(workstation.health).card;
  };

  return (
    <div
      onClick={onClick}
      className={`relative p-3 rounded-sm cursor-pointer transition-all duration-200 flex flex-col justify-between select-none min-w-0 min-h-[84px] group border ${getCardStyle()}`}
    >
      {/* Top line: Host & Status icon */}
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono text-xs font-black text-purple-deep tracking-tight truncate">
          {workstation.host}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {hasIssues && (
            <span
              title="Problemas reportados"
              className="w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center font-mono"
            >
              !
            </span>
          )}
        </div>
      </div>

      {/* Center: Cadet Login or Free label */}
      <div className="my-2">
        {isOccupied ? (
          <div className="font-mono text-xs font-extrabold truncate text-purple-deep flex items-center gap-1 min-w-0">
            <span className="text-turquoise font-black shrink-0">@</span>
            <span className={`truncate ${isCurrentUser ? "text-purple font-black underline" : ""}`}>
              {isCurrentUser ? "O TEU LUGAR" : workstation.occupancy?.login}
            </span>
          </div>
        ) : (
          <span className="font-mono text-[11px] text-emerald-600 font-bold block">
            {workstation.label || "Livre"}
          </span>
        )}
      </div>

      {/* Bottom indicator */}
      <div className="flex items-center justify-between text-[10px] font-mono text-gray">
        <span>{workstation.seat ? `L${workstation.seat}` : ""}</span>
        {/* Ocupado: o mesmo ponto que na planta */}
        {isOccupied && (
          <span
            title={isCurrentUser ? "O teu lugar" : "Ocupado"}
            className={`w-2 h-2 rounded-full ${isCurrentUser ? "bg-turquoise animate-ping" : "bg-purple"}`}
          />
        )}
      </div>
    </div>
  );
}
