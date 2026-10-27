"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { api } from "@/shared/utils/apiClient.util";
import { ENV } from "@/shared/utils/env.utils";
import { WorkstationModal } from "@/components/cadet/workstations/WorkstationModal";
import { ReportTicketModal } from "@/components/cadet/workstations/ReportTicketModal";
import { WorkstationQrScannerModal } from "@/components/cadet/workstations/WorkstationQrScannerModal";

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
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  // Modals
  const [inspectWorkstationId, setInspectWorkstationId] = useState<string | null>(null);
  const [reportForWorkstation, setReportForWorkstation] = useState<any>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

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

  // 3. Connect to SSE Live Stream
  useEffect(() => {
    if (!selectedClusterId) return;

    let eventSource: EventSource | null = null;
    try {
      const streamUrl = `${ENV.API_URL}/workstations/stream?clusterId=${selectedClusterId}`;
      eventSource = new EventSource(streamUrl, { withCredentials: true });

      eventSource.addEventListener("health", () => {
        loadClusterMap(selectedClusterId, false);
      });

      eventSource.addEventListener("occupancy", () => {
        loadClusterMap(selectedClusterId, false);
      });

      eventSource.addEventListener("ticket", () => {
        loadClusterMap(selectedClusterId, false);
      });

      eventSource.onerror = () => {
        // SSE reconnects automatically by browser spec
      };
    } catch {
      // SSE not supported or network error
    }

    return () => {
      eventSource?.close();
    };
  }, [selectedClusterId, loadClusterMap]);

  const workstations = clusterData?.workstations || [];

  // Filter workstations
  const filteredWorkstations = workstations.filter((ws) => {
    if (statusFilter === "FREE" && ws.occupancy?.occupied) return false;
    if (statusFilter === "OCCUPIED" && !ws.occupancy?.occupied) return false;
    if (statusFilter === "ISSUES" && (!ws.issues || ws.issues.length === 0)) return false;
    if (statusFilter !== "ALL" && statusFilter !== "FREE" && statusFilter !== "OCCUPIED" && statusFilter !== "ISSUES" && ws.health !== statusFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchHost = ws.host.toLowerCase().includes(q);
      const matchLogin = ws.occupancy?.login?.toLowerCase().includes(q);
      return matchHost || matchLogin;
    }
    return true;
  });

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
          <button
            onClick={() => setIsScannerOpen(true)}
            className="px-3.5 py-1.5 bg-purple hover:bg-purple-deep text-white font-black text-xs uppercase tracking-wider rounded-sm transition-all flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Icon name="Camera" size="xs" className="text-turquoise" />
            <span>{t("Escanear Posto")}</span>
          </button>

          {user?.login && (
            <div className="self-start sm:self-auto px-3 py-1.5 rounded-sm bg-turquoise/15 border border-turquoise/40 text-xs font-mono text-purple-deep flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-turquoise animate-pulse" />
              <span>@{user.login}</span>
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
                <span>_{c.name}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-xs ${isSelected ? "bg-white/20" : "bg-surface"}`}>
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

      {/* Summary KPI Strip & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-surface p-4 rounded-sm border border-lavender/30 text-xs">
        {/* Stats */}
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <div className="flex items-center gap-1.5">
            <span className="text-gray uppercase text-[10px] font-black">{t("Total:")}</span>
            <span className="font-black text-purple-deep">{clusterData?.totalWorkstations || 0}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-emerald-700 font-bold">
              {clusterData?.available || 0} {t("Livres")}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-purple" />
            <span className="text-purple-deep font-bold">
              {clusterData?.occupied || 0} {t("Ocupados")}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span className="text-red-600 font-bold">
              {(clusterData?.health?.DOWN || 0) + (clusterData?.health?.DEGRADED || 0)}{" "}
              {t("Com Problema")}
            </span>
          </div>
        </div>

        {/* Filter pills */}
        <div className="flex items-center gap-1 overflow-x-auto text-[11px] font-black uppercase">
          {[
            { id: "ALL", label: t("Todos") },
            { id: "FREE", label: t("Livres") },
            { id: "OCCUPIED", label: t("Ocupados") },
            { id: "ISSUES", label: t("Com Problema") },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`px-2.5 py-1 rounded-sm transition-all ${
                statusFilter === f.id
                  ? "bg-purple text-white shadow-xs"
                  : "bg-lavender/20 text-gray hover:bg-lavender/50 hover:text-purple"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Workstations Grid */}
      {isLoading ? (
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
        onSuccess={() => loadClusterMap(selectedClusterId, false)}
      />

      <ReportTicketModal
        workstation={reportForWorkstation}
        isOpen={!!reportForWorkstation}
        onClose={() => setReportForWorkstation(null)}
        onSuccess={() => {
          loadClusterMap(selectedClusterId, false);
          loadClusters();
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
    if (workstation.health === "DOWN") {
      return "bg-red-500/10 border-red-500/40 hover:border-red-500";
    }
    if (workstation.health === "DEGRADED") {
      return "bg-amber-500/10 border-amber-500/40 hover:border-amber-500";
    }
    if (workstation.health === "MAINTENANCE") {
      return "bg-purple/10 border-purple/40 hover:border-purple";
    }
    if (isOccupied) {
      return "bg-surface border-purple/30 hover:border-purple shadow-xs";
    }
    return "bg-surface border-lavender/40 hover:border-turquoise hover:shadow-xs";
  };

  return (
    <div
      onClick={onClick}
      className={`relative p-3 rounded-sm cursor-pointer transition-all duration-200 flex flex-col justify-between select-none min-h-[84px] group border ${getCardStyle()}`}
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
          <div className="font-mono text-xs font-extrabold truncate text-purple-deep flex items-center gap-1">
            <span className="text-turquoise font-black">@</span>
            <span className={isCurrentUser ? "text-purple font-black underline" : ""}>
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
        <span
          className={`w-2 h-2 rounded-full ${
            isCurrentUser
              ? "bg-turquoise animate-ping"
              : workstation.health === "DOWN"
              ? "bg-red-500 animate-pulse"
              : workstation.health === "DEGRADED"
              ? "bg-amber-400"
              : workstation.health === "MAINTENANCE"
              ? "bg-purple"
              : isOccupied
              ? "bg-purple-deep"
              : "bg-emerald-500"
          }`}
        />
      </div>
    </div>
  );
}
