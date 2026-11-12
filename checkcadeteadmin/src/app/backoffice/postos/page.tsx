"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Toast } from "@/components/ui/Toast";
import { fetchAdminClusters, fetchOverview, syncLocations } from "@/lib/workstations/client";
import type { WsCluster, WsOverview } from "@/lib/workstations/types";
import {
  errorMessage,
  suspectReasonLabel,
  useCanManageWorkstations,
} from "@/components/workstations/WorkstationsShared";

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

const TABS: readonly ActiveTab[] = ["painel", "mapa", "helpdesk", "inventario", "relatorios"];
const isActiveTab = (value: string | null): value is ActiveTab =>
  value !== null && (TABS as readonly string[]).includes(value);

/**
 * `useSearchParams` obriga a uma fronteira Suspense no build de produção.
 * Os links das notificações abrem um separador e/ou um ticket:
 * `?tab=helpdesk&ticket=ID`, `?tab=inventario&suspect=true`.
 */
export default function PostosBackofficePage() {
  return (
    <Suspense fallback={null}>
      <PostosBackofficeContent />
    </Suspense>
  );
}

function PostosBackofficeContent() {
  const searchParams = useSearchParams();
  const tabFromUrl = searchParams.get("tab");
  const ticketFromUrl = searchParams.get("ticket");
  const suspectFromUrl = searchParams.get("suspect") === "true";

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    isActiveTab(tabFromUrl) ? tabFromUrl : "painel",
  );
  const [overview, setOverview] = useState<WsOverview | null>(null);
  const [clusters, setClusters] = useState<WsCluster[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  // Sincronizar a Intra exige WORKSTATIONS/MANAGE
  const canManage = useCanManageWorkstations();

  // Modals state
  const [selectedWorkstationId, setSelectedWorkstationId] = useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(ticketFromUrl);

  // Uma notificação aberta com a página já visível muda só o URL: acompanhar a mudança
  useEffect(() => {
    if (isActiveTab(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }

    if (ticketFromUrl) {
      setSelectedTicketId(ticketFromUrl);
    }
  }, [tabFromUrl, ticketFromUrl]);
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
        const [ovResult, clsResult] = await Promise.allSettled([
          fetchOverview(),
          fetchAdminClusters(),
        ]);
        if (ovResult.status === "fulfilled") setOverview(ovResult.value);
        if (clsResult.status === "fulfilled") {
          const clsData = clsResult.value;
          setClusters(clsData);
          if (clsData.length > 0) {
            setSelectedClusterId((current) => current || clsData[0].id);
          }
        }
        const failure = [ovResult, clsResult].find((r) => r.status === "rejected");
        if (failure && failure.status === "rejected") {
          setToastMessage({
            title: errorMessage(failure.reason, "Erro ao carregar dados dos postos"),
            variant: "error",
          });
        }
      } finally {
        if (showLoading) setIsLoading(false);
      }
    },
    [],
  );

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    loadData(true);
  }, []);

  // SSE Live Stream for Real-time Updates (ticket, health, occupancy, suspect)
  useEffect(() => {
    let eventSource: EventSource | null = null;
    // Uma sincronização da Intra publica um evento por posto: juntar os eventos seguidos
    // num só pedido em vez de recarregar tudo a cada um
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        loadData(false);
        setRefreshKey((k) => k + 1);
      }, 800);
    };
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
          scheduleRefresh();
        } catch (err) {
          console.error("Failed to parse ticket event", err);
        }
      });

      eventSource.addEventListener("health", scheduleRefresh);
      eventSource.addEventListener("occupancy", scheduleRefresh);

      eventSource.addEventListener("suspect", (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (data.suspect) {
            setToastMessage({
              title: `Posto marcado como suspeito: ${suspectReasonLabel(data.reason)}`,
              variant: "warning",
            });
          }
          scheduleRefresh();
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
      if (refreshTimer) clearTimeout(refreshTimer);
      eventSource?.close();
    };
  }, [loadData]);

  const handleSyncLocations = async () => {
    setIsSyncing(true);
    try {
      const res = await syncLocations();
      setToastMessage({
        title: `Sincronização concluída: ${res.active} com sessão, ${res.created} sessões novas, ${res.ended} terminadas, ${res.newSuspects} postos novos suspeitos.`,
        variant: "success",
      });
      loadData(false);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setToastMessage({
        title: `Erro ao sincronizar com a Intra: ${errorMessage(err, "Serviço indisponível")}`,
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

          {canManage && (
            <Button
              size="sm"
              variant="secondary"
              iconLeft="RefreshCw"
              isLoading={isSyncing}
              onClick={handleSyncLocations}
            >
              Sincronizar Intra
            </Button>
          )}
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
              refreshKey={refreshKey}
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
              onRefresh={() => loadData(false)}
              refreshKey={refreshKey}
              initialSuspectFilter={suspectFromUrl ? "true" : "ALL"}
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
        onRefresh={() => {
          loadData(false);
          setRefreshKey((k) => k + 1);
        }}
        onOpenTicket={(tid) => setSelectedTicketId(tid)}
        clusters={clusters}
        refreshKey={refreshKey}
      />

      <TicketDetailModal
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
        onRefresh={() => {
          loadData(false);
          setRefreshKey((k) => k + 1);
        }}
        onOpenWorkstation={(wsId) => setSelectedWorkstationId(wsId)}
        refreshKey={refreshKey}
      />

      <DiscoveredHostsModal
        isOpen={showDiscoveredModal}
        onClose={() => setShowDiscoveredModal(false)}
        clusters={clusters}
        onImportSuccess={() => {
          loadData(false);
          setRefreshKey((k) => k + 1);
        }}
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
