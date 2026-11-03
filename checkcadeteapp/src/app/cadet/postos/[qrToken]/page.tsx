"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Icon } from "@/components/common/Icon";
import { useAuth } from "@/shared/hooks/useAuth";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { api } from "@/shared/utils/apiClient.util";
import { ENV } from "@/shared/utils/env.utils";
import { ReportTicketModal } from "@/components/cadet/workstations/ReportTicketModal";

interface WorkstationData {
  id: string;
  host: string;
  label?: string | null;
  row?: number | null;
  seat?: number | null;
  health: "OK" | "DEGRADED" | "DOWN" | "MAINTENANCE";
  active: boolean;
  maintenanceNote?: string | null;
  cluster?: {
    id: string;
    name: string;
    location?: string | null;
  };
  occupancy?: {
    occupied: boolean;
    login?: string;
    since?: string;
  };
  tickets?: Array<{
    id: string;
    category: string;
    subcategory?: string | null;
    impact: "BLOCKING" | "PARTIAL";
    status: string;
    createdAt: string;
    _count?: { confirmations: number };
  }>;
}

export default function CadetWorkstationByQrPage() {
  const params = useParams<{ qrToken: string }>();
  const qrToken = params?.qrToken;
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useI18n();

  const [workstation, setWorkstation] = useState<WorkstationData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal and actions
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [confirmingTicketId, setConfirmingTicketId] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const loadWorkstation = useCallback(async () => {
    if (!qrToken) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get(`/api/v1/workstations/qr/${qrToken}`);
      setWorkstation(res.data?.data);
    } catch (err: any) {
      console.error("Failed to load workstation by QR:", err);
      setErrorMessage(
        err?.response?.data?.message || t("Posto não encontrado para este código QR.")
      );
    } finally {
      setIsLoading(false);
    }
  }, [qrToken, t]);

  useEffect(() => {
    loadWorkstation();
  }, [loadWorkstation]);

  // Connect to SSE stream for real-time updates for this workstation
  useEffect(() => {
    let eventSource: EventSource | null = null;
    try {
      const streamUrl = `${ENV.API_URL}/workstations/stream`;
      eventSource = new EventSource(streamUrl, { withCredentials: true });

      const handleEvent = (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (!workstation || data.workstationId === workstation.id) {
            loadWorkstation();
          }
        } catch {
          loadWorkstation();
        }
      };

      eventSource.addEventListener("health", handleEvent);
      eventSource.addEventListener("occupancy", handleEvent);
      eventSource.addEventListener("ticket", handleEvent);

      eventSource.onerror = () => {
        // Reconnects automatically
      };
    } catch (err) {
      console.error("SSE connection error", err);
    }

    return () => {
      eventSource?.close();
    };
  }, [workstation?.id, loadWorkstation]);

  const handleConfirmTicket = async (ticketId: string) => {
    setConfirmingTicketId(ticketId);
    setFeedbackMessage(null);
    try {
      await api.post(`/api/v1/workstations/tickets/${ticketId}/confirm`);
      setFeedbackMessage(t("Obrigado pela confirmação (+1)! O staff foi alertado."));
      loadWorkstation();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || t("Já tinhas confirmado este problema ou és o autor.");
      setFeedbackMessage(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setConfirmingTicketId(null);
    }
  };

  const getHealthBadge = (health: string) => {
    switch (health) {
      case "OK":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xs text-xs font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {t("Operacional")}
          </span>
        );
      case "DEGRADED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xs text-xs font-black uppercase tracking-wider bg-amber-500/15 text-amber-600 border border-amber-500/30">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            {t("Degradado")}
          </span>
        );
      case "DOWN":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xs text-xs font-black uppercase tracking-wider bg-red-500/15 text-red-600 border border-red-500/30">
            <span className="w-2 h-2 rounded-full bg-red-500" />
            {t("Em Baixo")}
          </span>
        );
      case "MAINTENANCE":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xs text-xs font-black uppercase tracking-wider bg-purple/15 text-purple border border-purple/30">
            <Icon name="Wrench" size="xs" />
            {t("Em Manutenção")}
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 rounded-xs text-xs font-black uppercase bg-gray/10 text-gray">
            {health}
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-gray">
        <Icon name="Loader2" size="xl" className="animate-spin text-purple mb-4" />
        <h2 className="text-sm font-black uppercase tracking-widest font-mono">
          {t("A ler dados do posto...")}
        </h2>
      </div>
    );
  }

  if (errorMessage || !workstation) {
    return (
      <div className="max-w-lg mx-auto mt-8 p-6 sm:p-8 border border-red-500/30 bg-surface rounded-sm text-center">
        <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-3">
          <Icon name="AlertCircle" size="lg" />
        </div>
        <h2 className="font-heading font-black text-base uppercase text-red-600 mb-2">
          {t("Código QR Inválido")}
        </h2>
        <p className="text-xs text-gray mb-6">{errorMessage}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/cadet/location"
            className="px-4 py-2 bg-purple text-white rounded-sm text-xs font-black uppercase hover:bg-purple-deep transition-all"
          >
            {t("Ver Mapa dos Clusters")}
          </Link>
          <Link
            href="/cadet/helpdesk"
            className="px-4 py-2 border border-lavender/40 text-purple-deep rounded-sm text-xs font-bold hover:border-purple transition-all"
          >
            {t("Ir para o Helpdesk")}
          </Link>
        </div>
      </div>
    );
  }

  const issues = workstation.tickets || [];
  const hasOccupant = workstation.occupancy?.occupied;
  const isMe = hasOccupant && workstation.occupancy?.login === user?.login;

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-12 animate-fade-in">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Link href="/cadet/location" className="hover:text-purple flex items-center gap-1">
            <Icon name="ArrowLeft" size="xs" />
            <span>{t("Mapa")}</span>
          </Link>
          <span>/</span>
          <span>{workstation.cluster?.name || "Cluster"}</span>
          <span>/</span>
          <span className="break-all font-mono font-bold text-purple-deep">{workstation.host}</span>
        </div>

        <Link
          href="/cadet/helpdesk"
          className="hover:text-purple text-purple-deep font-bold flex items-center gap-1"
        >
          <Icon name="LifeBuoy" size="xs" />
          <span>{t("Helpdesk")}</span>
        </Link>
      </div>

      {/* Main Workstation Card */}
      <div className="bg-surface border border-lavender/30 rounded-sm p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/20 pb-4 mb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="min-w-0 break-all font-heading font-black text-2xl sm:text-3xl uppercase tracking-tight text-purple-deep">
                {workstation.host}
              </h1>
              {getHealthBadge(workstation.health)}
            </div>
            <p className="text-xs text-gray mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-purple-deep">
                {workstation.cluster?.name || "Cluster"}
              </span>
              {workstation.row != null && workstation.seat != null && (
                <>
                  <span>•</span>
                  <span>
                    Fila {workstation.row}, Lugar {workstation.seat}
                  </span>
                </>
              )}
              {workstation.label && (
                <>
                  <span>•</span>
                  <span>{workstation.label}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsReportOpen(true)}
              className="px-4 py-2 bg-purple hover:bg-purple-deep text-white font-black text-xs uppercase tracking-wider rounded-sm transition-all flex items-center gap-2 shadow-xs"
            >
              <Icon name="AlertTriangle" size="xs" className="text-turquoise" />
              <span>{t("Reportar Problema")}</span>
            </button>
          </div>
        </div>

        {/* Occupancy Status Box */}
        <div className="p-3.5 rounded-sm bg-lavender/10 border border-lavender/20 mb-4 flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`w-3 h-3 shrink-0 rounded-full ${
                hasOccupant ? "bg-purple animate-pulse" : "bg-emerald-500"
              }`}
            />
            <div>
              <div className="text-xs font-bold text-purple-deep">
                {hasOccupant ? (
                  <span>
                    {isMe ? (
                      <span className="text-purple font-black">
                        {t("Estás com sessão iniciada neste posto")}
                      </span>
                    ) : (
                      <span>
                        {t("Ocupado por")} <strong className="font-mono break-all">@{workstation.occupancy?.login}</strong>
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-emerald-700 font-bold">{t("Posto livre")}</span>
                )}
              </div>
              {hasOccupant && workstation.occupancy?.since && (
                <div className="text-[10px] text-gray font-mono mt-0.5">
                  {t("Desde")} {new Date(workstation.occupancy.since).toLocaleTimeString("pt-PT", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Maintenance Note if any */}
        {workstation.maintenanceNote && (
          <div className="p-3 rounded-sm bg-purple/10 border border-purple/30 text-xs text-purple-deep mb-4 flex items-start gap-2">
            <Icon name="Info" size="sm" className="text-purple shrink-0 mt-0.5" />
            <div>
              <strong className="block text-[11px] uppercase tracking-wide">
                {t("Nota de Manutenção:")}
              </strong>
              <span>{workstation.maintenanceNote}</span>
            </div>
          </div>
        )}

        {/* Feedback Alert */}
        {feedbackMessage && (
          <div className="p-3 rounded-sm bg-purple/10 border border-purple/30 text-xs text-purple-deep font-bold mb-4">
            {feedbackMessage}
          </div>
        )}

        {/* Active Issues Section */}
        <div>
          <div className="flex items-center justify-between mb-3 border-b border-lavender/20 pb-2">
            <h3 className="font-heading font-black text-xs uppercase tracking-wider text-purple-deep flex items-center gap-2">
              <Icon name="Wrench" size="xs" className="text-purple" />
              <span>{t("Problemas Reportados Neste Posto")} ({issues.length})</span>
            </h3>
          </div>

          {issues.length === 0 ? (
            <div className="text-center py-6 text-gray border border-dashed border-lavender/30 rounded-xs">
              <Icon name="CheckCircle" size="md" className="text-emerald-500 mx-auto mb-2" />
              <p className="text-xs font-bold text-emerald-700">
                {t("Nenhum problema reportado neste posto!")}
              </p>
              <p className="text-[11px] text-gray mt-0.5">
                {t("Se notares alguma avaria no rato, teclado ou ecrã, clica em 'Reportar Problema' acima.")}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {issues.map((ticket) => (
                <div
                  key={ticket.id}
                  className="p-3 rounded-sm border border-lavender/30 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-purple-deep font-mono text-[11px]">
                        {ticket.category}
                      </span>
                      {ticket.subcategory && (
                        <span className="text-gray text-[11px]">/ {ticket.subcategory}</span>
                      )}
                      {ticket.impact === "BLOCKING" ? (
                        <span className="px-1.5 py-0.2 rounded-xs text-[9px] font-black uppercase bg-red-500/10 text-red-600 border border-red-500/30">
                          Bloqueante
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded-xs text-[9px] font-black uppercase bg-amber-500/10 text-amber-600 border border-amber-500/30">
                          Parcial
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-gray font-mono">
                      {new Date(ticket.createdAt).toLocaleDateString("pt-PT", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {(ticket._count?.confirmations ?? 0) > 0 && (
                        <span className="ml-2 text-purple font-bold">
                          +{ticket._count?.confirmations} confirmações
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={confirmingTicketId === ticket.id}
                      onClick={() => handleConfirmTicket(ticket.id)}
                      className="px-3 py-1.5 rounded-xs border border-purple/40 hover:bg-purple hover:text-white text-purple text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50 flex items-center gap-1.5"
                    >
                      {confirmingTicketId === ticket.id ? (
                        <Icon name="Loader2" size="xs" className="animate-spin" />
                      ) : (
                        <Icon name="ThumbsUp" size="xs" />
                      )}
                      <span>+1 {t("Também me aconteceu")}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Report Modal */}
      <ReportTicketModal
        workstation={{
          id: workstation.id,
          host: workstation.host,
          cluster: workstation.cluster ? { name: workstation.cluster.name } : undefined,
        }}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        onSuccess={() => {
          loadWorkstation();
        }}
      />
    </div>
  );
}
