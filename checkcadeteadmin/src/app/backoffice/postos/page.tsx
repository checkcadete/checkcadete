"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Toast } from "@/components/ui/Toast";
import { fetchAdminClusters, fetchOverview, syncLocations } from "@/lib/workstations/client";
import type { WsCluster, WsOverview } from "@/lib/workstations/types";

import { WorkstationsOverviewTab } from "@/components/workstations/WorkstationsOverviewTab";
import { WorkstationsMapTab } from "@/components/workstations/WorkstationsMapTab";
import { WorkstationsTicketsTab } from "@/components/workstations/WorkstationsTicketsTab";
import { WorkstationsInventoryTab } from "@/components/workstations/WorkstationsInventoryTab";
import { WorkstationsReportsTab } from "@/components/workstations/WorkstationsReportsTab";
import { WorkstationDetailModal } from "@/components/workstations/WorkstationDetailModal";
import { TicketDetailModal } from "@/components/workstations/TicketDetailModal";
import { DiscoveredHostsModal } from "@/components/workstations/DiscoveredHostsModal";
import { ExportQrCodesModal } from "@/components/workstations/ExportQrCodesModal";
import { ClustersConfigModal } from "@/components/workstations/ClustersConfigModal";
import { PushActivationBanner } from "@/components/notifications/PushActivationBanner";

type ActiveTab = "painel" | "mapa" | "helpdesk" | "inventario" | "relatorios";

export default function PostosBackofficePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("painel");
  const [overview, setOverview] = useState<WsOverview | null>(null);
  const [clusters, setClusters] = useState<WsCluster[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Modals state
  const [selectedWorkstationId, setSelectedWorkstationId] = useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [showDiscoveredModal, setShowDiscoveredModal] = useState(false);
  const [showExportQrModal, setShowExportQrModal] = useState(false);
  const [showClustersModal, setShowClustersModal] = useState(false);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const loadData = useCallback(
    async (showLoading = false) => {
      if (showLoading) setIsLoading(true);
      try {
        const [ovData, clsData] = await Promise.all([
          fetchOverview().catch(() => null),
          fetchAdminClusters().catch(() => []),
        ]);
        setOverview(ovData);
        setClusters(clsData);
        if (clsData.length > 0 && !selectedClusterId) {
          setSelectedClusterId(clsData[0].id);
        }
      } catch (err: any) {
        console.error(err);
        setToastMessage({
          title: "Erro ao carregar dados dos postos",
          variant: "error",
        });
      } finally {
        if (showLoading) setIsLoading(false);
      }
    },
    [selectedClusterId],
  );

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    loadData(true);
  }, []);

  // SSE Live Stream for Real-time Updates (ticket, health, occupancy, suspect)
  useEffect(() => {
    let eventSource: EventSource | null = null;
    try {
      const streamUrl = `/api/v1/workstations/stream`;
      eventSource = new EventSource(streamUrl, { withCredentials: true });

      eventSource.addEventListener("ticket", (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (data.action === "CREATED") {
            setToastMessage({
              title: `Novo ticket #${data.ticketNumber} reportado no cluster!`,
              variant: "warning",
            });
          }
          loadData(false);
          setRefreshKey((k) => k + 1);
        } catch (err) {
          console.error("Failed to parse ticket event", err);
        }
      });

      eventSource.addEventListener("health", () => {
        loadData(false);
        setRefreshKey((k) => k + 1);
      });

      eventSource.addEventListener("occupancy", () => {
        loadData(false);
        setRefreshKey((k) => k + 1);
      });

      eventSource.addEventListener("suspect", (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (data.suspect) {
            setToastMessage({
              title: `⚠️ Posto marcado como suspeito: ${data.reason || "anomalia de login"}`,
              variant: "warning",
            });
          }
          loadData(false);
          setRefreshKey((k) => k + 1);
        } catch (err) {
          console.error("Failed to parse suspect event", err);
        }
      });

      eventSource.onerror = () => {
        // SSE reconnects automatically by browser specification
      };
    } catch (err) {
      console.error("SSE connection error", err);
    }

    return () => {
      eventSource?.close();
    };
  }, [loadData]);

  const handleSyncLocations = async () => {
    setIsSyncing(true);
    try {
      const res = await syncLocations();
      const loggedIn = res.loggedIn ?? res.active ?? 0;
      const newSessions = res.newSessions ?? res.created ?? 0;
      const newSuspects = res.newSuspects ?? 0;
      setToastMessage({
        title: `Sincronização concluída: ${loggedIn} com sessão, ${newSessions} novos logins, ${newSuspects} postos suspeitos.`,
        variant: "success",
      });
      loadData(false);
      setRefreshKey((k) => k + 1);
    } catch (err: any) {
      setToastMessage({
        title: `Erro ao sincronizar com a Intra: ${err?.message || "Serviço indisponível"}`,
        variant: "error",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast feedback */}
      {toastMessage && (
        <Toast
          title={toastMessage.title}
          variant={toastMessage.variant}
          onClose={() => setToastMessage(null)}
        />
      )}

      {/* Page Header */}
      <div className="border-border/40 flex flex-col justify-between gap-4 border-b pb-5 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-text-primary font-heading text-xl font-black tracking-tight uppercase md:text-2xl">
              <span className="text-module-accent">_</span>POSTOS DOS CLUSTERS & HELPDESK
            </h1>
          </div>
          <p className="text-text-secondary mt-1 text-xs">
            SGA — Gestão de Postos, Mapa dos Clusters e Suporte Técnico da 42 Luanda
          </p>
        </div>

        {/* Global Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            iconLeft="Settings"
            onClick={() => setShowClustersModal(true)}
          >
            Configurar Clusters
          </Button>

          <Button
            size="sm"
            variant="outline"
            iconLeft="QrCode"
            onClick={() => setShowExportQrModal(true)}
          >
            Baixar QR Codes (PDF)
          </Button>

          <Button
            size="sm"
            variant="outline"
            iconLeft="Globe"
            onClick={() => setShowDiscoveredModal(true)}
          >
            Descobertos Intra
          </Button>

          <Button
            size="sm"
            variant="secondary"
            iconLeft="RefreshCw"
            isLoading={isSyncing}
            onClick={handleSyncLocations}
          >
            Sincronizar Intra
          </Button>
        </div>
      </div>

      {/* Push Activation Banner */}
      <PushActivationBanner />

      {/* Main Tabs Navigation */}
      <div className="border-border flex overflow-x-auto border-b text-xs font-black tracking-wider uppercase">
        {[
          { id: "painel", label: "Visão Geral", icon: "Home" },
          { id: "mapa", label: "Mapa dos Clusters", icon: "Monitor" },
          { id: "helpdesk", label: "Fila do Helpdesk", icon: "AlertCircle" },
          { id: "inventario", label: "Postos & Inventário", icon: "Layers" },
          { id: "relatorios", label: "Relatórios & SLA", icon: "BarChart3" },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ActiveTab)}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-5 py-3 whitespace-nowrap transition-all ${
                isActive
                  ? "border-module-accent text-module-accent bg-module-accent/5 font-extrabold"
                  : "text-text-secondary hover:text-text-primary hover:border-border border-transparent"
              }`}
            >
              <Icon name={tab.icon} size="xs" />
              <span>_{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      {isLoading ? (
        <div className="flex justify-center p-20">
          <Icon name="Loader2" size="xl" className="text-module-accent animate-spin" />
        </div>
      ) : (
        <>
          {activeTab === "painel" && (
            <WorkstationsOverviewTab
              overview={overview}
              clusters={clusters}
              onSelectCluster={(cid) => {
                setSelectedClusterId(cid);
                setActiveTab("mapa");
              }}
              onNavigateToTickets={() => setActiveTab("helpdesk")}
            />
          )}

          {activeTab === "mapa" && (
            <WorkstationsMapTab
              clusters={clusters}
              selectedClusterId={selectedClusterId}
              onSelectCluster={setSelectedClusterId}
              onSelectWorkstation={setSelectedWorkstationId}
              refreshKey={refreshKey}
            />
          )}

          {activeTab === "helpdesk" && (
            <WorkstationsTicketsTab
              clusters={clusters}
              onSelectTicket={setSelectedTicketId}
              onSelectWorkstation={setSelectedWorkstationId}
              refreshKey={refreshKey}
            />
          )}

          {activeTab === "inventario" && (
            <WorkstationsInventoryTab
              clusters={clusters}
              onSelectWorkstation={setSelectedWorkstationId}
              onOpenDiscoveredModal={() => setShowDiscoveredModal(true)}
              onOpenExportQrModal={() => setShowExportQrModal(true)}
            />
          )}

          {activeTab === "relatorios" && (
            <WorkstationsReportsTab
              clusters={clusters}
              onSelectWorkstation={setSelectedWorkstationId}
            />
          )}
        </>
      )}

      {/* Modals */}
      <WorkstationDetailModal
        workstationId={selectedWorkstationId}
        onClose={() => setSelectedWorkstationId(null)}
        onRefresh={() => loadData(false)}
        onOpenTicket={(tid) => setSelectedTicketId(tid)}
      />

      <TicketDetailModal
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
        onRefresh={() => loadData(false)}
        onOpenWorkstation={(wsId) => setSelectedWorkstationId(wsId)}
      />

      <DiscoveredHostsModal
        isOpen={showDiscoveredModal}
        onClose={() => setShowDiscoveredModal(false)}
        clusters={clusters}
        onImportSuccess={() => loadData(false)}
      />

      <ClustersConfigModal
        isOpen={showClustersModal}
        onClose={() => setShowClustersModal(false)}
        clusters={clusters}
        onSaved={() => loadData(false)}
      />

      <ExportQrCodesModal
        isOpen={showExportQrModal}
        onClose={() => setShowExportQrModal(false)}
        clusters={clusters}
      />
    </div>
  );
}
