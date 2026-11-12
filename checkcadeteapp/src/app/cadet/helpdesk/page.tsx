"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { api } from "@/shared/utils/apiClient.util";
import { ENV } from "@/shared/utils/env.utils";
import { ReportTicketModal } from "@/components/cadet/workstations/ReportTicketModal";
import { CadetTicketModal } from "@/components/cadet/workstations/CadetTicketModal";
import { WorkstationQrScannerModal } from "@/components/cadet/workstations/WorkstationQrScannerModal";
import { PushPromptCard } from "@/components/notifications/PushPromptCard";

interface TicketSummary {
  id: string;
  number: number;
  category: string;
  subcategory?: string | null;
  impact: "BLOCKING" | "PARTIAL";
  status: "OPEN" | "ACKNOWLEDGED" | "IN_PROGRESS" | "WAITING_PARTS" | "RESOLVED" | "CLOSED";
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  closedAt?: string | null;
  workstation: {
    id: string;
    host: string;
    label?: string | null;
    row?: number | null;
    seat?: number | null;
    health: string;
    cluster?: { id: string; name: string } | null;
  };
  _count?: {
    confirmations: number;
    attachments: number;
  };
}

/**
 * `useSearchParams` obriga a uma fronteira Suspense no build de produção.
 * As notificações abrem um reporte directamente: `?ticket=ID`.
 */
export default function CadetHelpdeskPage() {
  return (
    <Suspense fallback={null}>
      <CadetHelpdeskContent />
    </Suspense>
  );
}

function CadetHelpdeskContent() {
  const ticketFromUrl = useSearchParams().get("ticket");
  const { user } = useAuth();
  const { t } = useI18n();

  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"ACTIVE" | "RESOLVED" | "CLOSED" | "ALL">("ACTIVE");
  const [search, setSearch] = useState("");

  // Modals state
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [inspectTicketId, setInspectTicketId] = useState<string | null>(ticketFromUrl);

  // Uma notificação aberta com a página já visível muda só o URL: acompanhar a mudança
  useEffect(() => {
    if (ticketFromUrl) {
      setInspectTicketId(ticketFromUrl);
    }
  }, [ticketFromUrl]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Load tickets reported by current cadet
  const loadMyTickets = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetch without status to get full list and compute tabs locally
      const res = await api.get("/api/v1/workstations/me/tickets?perPage=100");
      const list: TicketSummary[] = res.data?.data?.items || res.data?.data || [];
      setTickets(list);
    } catch (err) {
      console.error("Failed to load cadet tickets:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyTickets();
  }, [loadMyTickets]);

  // Connect to SSE stream for real-time ticket updates
  useEffect(() => {
    let eventSource: EventSource | null = null;
    try {
      const streamUrl = `${ENV.API_URL}/workstations/stream`;
      eventSource = new EventSource(streamUrl, { withCredentials: true });

      eventSource.addEventListener("ticket", () => {
        loadMyTickets();
      });

      eventSource.addEventListener("health", () => {
        loadMyTickets();
      });

      eventSource.onerror = () => {
        // SSE reconnects automatically
      };
    } catch (err) {
      console.error("SSE connection error", err);
    }

    return () => {
      eventSource?.close();
    };
  }, [loadMyTickets]);

  // Compute stats
  const stats = useMemo(() => {
    const total = tickets.length;
    const active = tickets.filter((tk) =>
      ["OPEN", "ACKNOWLEDGED", "IN_PROGRESS", "WAITING_PARTS"].includes(tk.status)
    ).length;
    const resolved = tickets.filter((tk) => tk.status === "RESOLVED").length;
    const closed = tickets.filter((tk) => tk.status === "CLOSED").length;
    return { total, active, resolved, closed };
  }, [tickets]);

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    let result = tickets;

    if (activeTab === "ACTIVE") {
      result = result.filter((tk) =>
        ["OPEN", "ACKNOWLEDGED", "IN_PROGRESS", "WAITING_PARTS"].includes(tk.status)
      );
    } else if (activeTab === "RESOLVED") {
      result = result.filter((tk) => tk.status === "RESOLVED");
    } else if (activeTab === "CLOSED") {
      result = result.filter((tk) => tk.status === "CLOSED");
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (tk) =>
          tk.number.toString().includes(q) ||
          tk.workstation?.host.toLowerCase().includes(q) ||
          tk.category.toLowerCase().includes(q) ||
          (tk.subcategory && tk.subcategory.toLowerCase().includes(q)) ||
          (tk.description && tk.description.toLowerCase().includes(q)) ||
          (tk.workstation?.cluster?.name && tk.workstation.cluster.name.toLowerCase().includes(q))
      );
    }

    return result;
  }, [tickets, activeTab, search]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs text-[10px] font-black uppercase tracking-wider bg-red-500/10 text-red-600 border border-red-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            {t("Aberto")}
          </span>
        );
      case "ACKNOWLEDGED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-600 border border-amber-500/30">
            {t("Reconhecido")}
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 border border-blue-500/30">
            <Icon name="Wrench" size="xs" className="text-blue-500" />
            {t("Em Reparação")}
          </span>
        );
      case "WAITING_PARTS":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs text-[10px] font-black uppercase tracking-wider bg-purple/10 text-purple border border-purple/30">
            {t("Aguarda Peças")}
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-600 border border-emerald-500/40 shadow-xs animate-bounce">
            <Icon name="CheckCircle" size="xs" className="text-emerald-500" />
            {t("Aguardando Tua Verificação")}
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xs text-[10px] font-black uppercase tracking-wider bg-gray/10 text-gray border border-gray/30">
            <Icon name="Check" size="xs" />
            {t("Fechado")}
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-xs text-[10px] font-black uppercase bg-gray/10 text-gray">
            {status}
          </span>
        );
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case "PERIPHERALS":
        return { label: t("Periféricos"), icon: "MousePointer" };
      case "DISPLAY":
        return { label: t("Ecrã / Monitor"), icon: "Monitor" };
      case "HARDWARE":
        return { label: t("Hardware / Torre"), icon: "Cpu" };
      case "SYSTEM_SOFTWARE":
      case "SOFTWARE":
        return { label: t("Software / OS"), icon: "FileCode" };
      case "LOGIN_SESSION":
        return { label: t("Sessão / Login"), icon: "UserCheck" };
      case "FURNITURE_POWER":
        return { label: t("Mobiliário / Tomadas"), icon: "Zap" };
      case "NETWORK":
        return { label: t("Rede / Conexão"), icon: "Globe" };
      default:
        return { label: t("Outro"), icon: "HelpCircle" };
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading font-black text-2xl uppercase tracking-tight text-purple-deep flex items-center gap-2.5">
              <Icon name="LifeBuoy" size="lg" className="text-purple" />
              <span>{t("Helpdesk dos Postos")}</span>
            </h1>
            <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-xs bg-lavender text-purple font-mono">
              SGA 42 Luanda
            </span>
          </div>
          <p className="text-xs text-gray mt-1">
            {t("Acompanha os problemas que reportaste nos computadores dos clusters e confirma as reparações feitas pelo staff.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-turquoise text-purple-deep hover:bg-white rounded-sm text-xs font-black uppercase tracking-wider transition-all shadow-xs cursor-pointer"
          >
            <Icon name="Camera" size="xs" />
            <span>{t("Escanear Posto")}</span>
          </button>

          <Link
            href="/cadet/location"
            className="flex items-center gap-1.5 px-3 py-2 border border-lavender/40 hover:border-purple text-purple-deep hover:text-purple rounded-sm text-xs font-bold transition-all"
          >
            <Icon name="MapPin" size="xs" />
            <span>{t("Ver no Mapa")}</span>
          </Link>

          <button
            onClick={() => setIsReportOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-purple hover:bg-purple-deep text-white rounded-sm text-xs font-black uppercase tracking-wider transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <Icon name="Plus" size="xs" className="text-turquoise" />
            <span>{t("Reportar Problema")}</span>
          </button>
        </div>
      </div>

      {/* Push Activation Prompt */}
      <PushPromptCard />

      {/* Action Banner for Pending Verifications (RESOLVED) */}
      {stats.resolved > 0 && (
        <div className="p-4 rounded-sm bg-emerald-500/10 border-2 border-emerald-500/40 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xs bg-emerald-500 text-white shrink-0 mt-0.5">
              <Icon name="CheckCircle2" size="md" />
            </div>
            <div>
              <h3 className="font-heading font-black text-sm uppercase text-emerald-800 tracking-tight">
                {stats.resolved === 1
                  ? t("Tens 1 posto reparado pelo staff pronto para ser testado!")
                  : t(`Tens ${stats.resolved} postos reparados pelo staff prontos para serem testados!`)}
              </h3>
              <p className="text-xs text-emerald-950/80 mt-0.5">
                {t("Por favor testa o posto e confirma se ficou tudo a funcionar para fechar o reporte, ou reabre caso o defeito persista.")}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveTab("RESOLVED");
              const firstResolved = tickets.find((t) => t.status === "RESOLVED");
              if (firstResolved) setInspectTicketId(firstResolved.id);
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-sm transition-all shrink-0 flex items-center gap-2"
          >
            <span>{t("Testar & Confirmar")}</span>
            <Icon name="ArrowRight" size="xs" />
          </button>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          onClick={() => setActiveTab("ALL")}
          className={`p-3.5 rounded-sm border cursor-pointer transition-all ${
            activeTab === "ALL"
              ? "bg-purple/10 border-purple shadow-xs"
              : "bg-surface border-lavender/30 hover:border-lavender"
          }`}
        >
          <div className="text-[10px] font-black uppercase tracking-wider text-gray">{t("Total Reportados")}</div>
          <div className="font-heading font-black text-2xl text-purple-deep mt-1 font-mono">
            {stats.total}
          </div>
        </div>

        <div
          onClick={() => setActiveTab("ACTIVE")}
          className={`p-3.5 rounded-sm border cursor-pointer transition-all ${
            activeTab === "ACTIVE"
              ? "bg-blue-500/10 border-blue-500 shadow-xs"
              : "bg-surface border-lavender/30 hover:border-lavender"
          }`}
        >
          <div className="text-[10px] font-black uppercase tracking-wider text-blue-600">{t("Activos / Staff")}</div>
          <div className="font-heading font-black text-2xl text-blue-600 mt-1 font-mono">
            {stats.active}
          </div>
        </div>

        <div
          onClick={() => setActiveTab("RESOLVED")}
          className={`p-3.5 rounded-sm border cursor-pointer transition-all ${
            activeTab === "RESOLVED"
              ? "bg-emerald-500/10 border-emerald-500 shadow-xs"
              : "bg-surface border-lavender/30 hover:border-lavender"
          }`}
        >
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600 flex items-center gap-1">
            <span>{t("Por Confirmar")}</span>
            {stats.resolved > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            )}
          </div>
          <div className="font-heading font-black text-2xl text-emerald-600 mt-1 font-mono">
            {stats.resolved}
          </div>
        </div>

        <div
          onClick={() => setActiveTab("CLOSED")}
          className={`p-3.5 rounded-sm border cursor-pointer transition-all ${
            activeTab === "CLOSED"
              ? "bg-gray/10 border-gray shadow-xs"
              : "bg-surface border-lavender/30 hover:border-lavender"
          }`}
        >
          <div className="text-[10px] font-black uppercase tracking-wider text-gray">{t("Resolvidos & Fechados")}</div>
          <div className="font-heading font-black text-2xl text-gray mt-1 font-mono">
            {stats.closed}
          </div>
        </div>
      </div>

      {/* Tabs & Search Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setActiveTab("ACTIVE")}
            className={`px-3 py-1.5 rounded-xs text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === "ACTIVE"
                ? "bg-purple text-white shadow-xs"
                : "bg-lavender/20 text-gray hover:text-purple-deep hover:bg-lavender/40"
            }`}
          >
            {t("Activos")} ({stats.active})
          </button>
          <button
            onClick={() => setActiveTab("RESOLVED")}
            className={`px-3 py-1.5 rounded-xs text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === "RESOLVED"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-lavender/20 text-gray hover:text-purple-deep hover:bg-lavender/40"
            }`}
          >
            <span>{t("Por Confirmar")}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-700 font-black">
              {stats.resolved}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("CLOSED")}
            className={`px-3 py-1.5 rounded-xs text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === "CLOSED"
                ? "bg-purple text-white shadow-xs"
                : "bg-lavender/20 text-gray hover:text-purple-deep hover:bg-lavender/40"
            }`}
          >
            {t("Fechados")} ({stats.closed})
          </button>
          <button
            onClick={() => setActiveTab("ALL")}
            className={`px-3 py-1.5 rounded-xs text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === "ALL"
                ? "bg-purple text-white shadow-xs"
                : "bg-lavender/20 text-gray hover:text-purple-deep hover:bg-lavender/40"
            }`}
          >
            {t("Todos")} ({stats.total})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Icon
            name="Search"
            size="xs"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray"
          />
          <input
            type="text"
            placeholder={t("Filtrar por host, categoria...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-surface border border-lavender/40 rounded-sm text-ink placeholder:text-gray/50 focus:border-purple outline-hidden"
          />
        </div>
      </div>

      {/* Ticket List */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-12 text-gray">
          <Icon name="Loader2" size="lg" className="animate-spin text-purple mb-2" />
          <p className="text-xs uppercase tracking-widest font-mono font-bold">
            {t("A carregar os teus reportes...")}
          </p>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="border border-dashed border-lavender/40 rounded-sm p-12 text-center bg-surface">
          <div className="w-12 h-12 rounded-full bg-lavender/30 text-purple flex items-center justify-center mx-auto mb-3">
            <Icon name="CheckCircle" size="md" />
          </div>
          <h3 className="font-heading font-black text-sm uppercase text-purple-deep">
            {search.trim()
              ? t("Nenhum reporte corresponde à pesquisa.")
              : activeTab === "ACTIVE"
              ? t("Não tens nenhum problema activo pendente.")
              : activeTab === "RESOLVED"
              ? t("Não tens nenhuma reparação a aguardar verificação.")
              : t("Não tens tickets nesta categoria.")}
          </h3>
          <p className="text-xs text-gray max-w-md mx-auto mt-1 mb-4">
            {t("Se encontrares algum problema com teclado, rato, ecrã ou computador num cluster, reporta logo para que o staff possa reparar.")}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => setIsReportOpen(true)}
              className="px-4 py-2 bg-purple text-white text-xs font-black uppercase rounded-sm hover:bg-purple-deep transition-all"
            >
              {t("Reportar Problema")}
            </button>
            <Link
              href="/cadet/location"
              className="px-4 py-2 border border-lavender/40 text-purple-deep text-xs font-bold rounded-sm hover:border-purple transition-all"
            >
              {t("Ver Mapa dos Clusters")}
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTickets.map((ticket) => {
            const catInfo = getCategoryLabel(ticket.category);
            const isResolved = ticket.status === "RESOLVED";

            return (
              <div
                key={ticket.id}
                onClick={() => setInspectTicketId(ticket.id)}
                className={`relative group bg-surface border rounded-sm p-4 text-ink hover:shadow-md transition-all cursor-pointer flex flex-col justify-between ${
                  isResolved
                    ? "border-emerald-500/50 bg-emerald-500/[0.02]"
                    : "border-lavender/30 hover:border-purple/50"
                }`}
              >
                <div>
                  {/* Top line: ticket number, host, status */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-lavender/20 pb-2.5 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-black text-xs text-purple-deep">
                        #{ticket.number.toString().padStart(4, "0")}
                      </span>
                      <span className="text-gray">•</span>
                      <span className="font-mono font-bold text-xs bg-lavender/30 px-2 py-0.5 rounded-xs text-purple-deep break-all">
                        {ticket.workstation?.host}
                      </span>
                      {ticket.workstation?.cluster?.name && (
                        <span className="text-[10px] text-gray hidden sm:inline">
                          ({ticket.workstation.cluster.name})
                        </span>
                      )}
                    </div>
                    {getStatusBadge(ticket.status)}
                  </div>

                  {/* Category & Impact */}
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-deep bg-lavender/20 px-2 py-0.5 rounded-xs">
                      <Icon name={catInfo.icon} size="xs" className="text-purple" />
                      <span>{catInfo.label}</span>
                      {ticket.subcategory && (
                        <span className="text-gray font-normal">/ {ticket.subcategory}</span>
                      )}
                    </span>

                    {ticket.impact === "BLOCKING" ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-red-600 bg-red-500/10 px-2 py-0.5 rounded-xs border border-red-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                        {t("Bloqueante")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-xs border border-amber-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        {t("Parcial")}
                      </span>
                    )}
                  </div>

                  {/* Description snippet */}
                  {ticket.description && (
                    <p className="text-xs text-gray line-clamp-2 mb-3 font-normal">
                      &quot;{ticket.description}&quot;
                    </p>
                  )}
                </div>

                {/* Footer line */}
                <div className="pt-2 border-t border-lavender/20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray mt-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      {new Date(ticket.createdAt).toLocaleDateString("pt-PT", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {(ticket._count?.confirmations ?? 0) > 0 && (
                      <span className="text-purple font-bold">
                        +{ticket._count?.confirmations} {t("confirmações")}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 font-bold text-purple group-hover:translate-x-0.5 transition-transform">
                    {isResolved ? (
                      <span className="text-emerald-600 uppercase font-black text-[10px] flex items-center gap-1">
                        <Icon name="CheckCircle" size="xs" />
                        {t("Validar")}
                      </span>
                    ) : (
                      <span className="text-[10px] uppercase">{t("Ver")} &rarr;</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Guide Card */}
      <div className="p-4 rounded-sm border border-lavender/30 bg-surface text-ink text-xs space-y-3">
        <h4 className="font-heading font-black text-xs uppercase tracking-tight text-purple-deep flex items-center gap-1.5">
          <Icon name="Info" size="xs" className="text-purple" />
          <span>{t("Como funciona o fluxo do Helpdesk?")}</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-gray">
          <div className="p-2.5 rounded-xs bg-lavender/10 border border-lavender/20">
            <div className="font-bold text-purple-deep mb-1 text-[11px]">1. Reporte</div>
            <p className="text-[11px]">Encontra o posto no mapa ou lê o QR Code no monitor e indica a avaria.</p>
          </div>
          <div className="p-2.5 rounded-xs bg-lavender/10 border border-lavender/20">
            <div className="font-bold text-purple-deep mb-1 text-[11px]">2. Confirmação (+1)</div>
            <p className="text-[11px]">Se o posto já tiver aviso, confirma com (+1) para evitar duplicados.</p>
          </div>
          <div className="p-2.5 rounded-xs bg-lavender/10 border border-lavender/20">
            <div className="font-bold text-purple-deep mb-1 text-[11px]">3. Manutenção</div>
            <p className="text-[11px]">O staff é notificado, repara a avaria e marca como Resolvido.</p>
          </div>
          <div className="p-2.5 rounded-xs bg-emerald-500/10 border border-emerald-500/30">
            <div className="font-bold text-emerald-700 mb-1 text-[11px]">4. Tua Validação</div>
            <p className="text-[11px] text-emerald-900">Testas o posto e confirmas o fecho ou reabres se continuar com avaria.</p>
          </div>
        </div>
      </div>

      {/* Modals */}
      <ReportTicketModal
        workstation={null}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        onSuccess={() => {
          loadMyTickets();
        }}
      />

      <CadetTicketModal
        ticketId={inspectTicketId}
        isOpen={!!inspectTicketId}
        onClose={() => setInspectTicketId(null)}
        onSuccess={() => {
          loadMyTickets();
        }}
      />

      <WorkstationQrScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
      />
    </div>
  );
}
