"use client";

import React, { useEffect, useState } from "react";
import { Icon } from "@/components/common/Icon";
import { api } from "@/shared/utils/apiClient.util";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface WorkstationModalProps {
  workstationId: string | null;
  currentUserLogin?: string;
  isOpen: boolean;
  onClose: () => void;
  onReportProblem: (workstation: any) => void;
  onSuccess: () => void;
}

export function WorkstationModal({
  workstationId,
  currentUserLogin,
  isOpen,
  onClose,
  onReportProblem,
  onSuccess,
}: WorkstationModalProps) {
  const { t } = useI18n();
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmingTicketId, setConfirmingTicketId] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !workstationId) return;
    setIsLoading(true);
    setFeedbackMessage(null);
    api
      .get(`/api/v1/workstations/${workstationId}`)
      .then((res) => setData(res.data?.data))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [isOpen, workstationId]);

  if (!isOpen || !workstationId) return null;

  const handleConfirmTicket = async (ticketId: string) => {
    setConfirmingTicketId(ticketId);
    setFeedbackMessage(null);
    try {
      await api.post(`/api/v1/workstations/tickets/${ticketId}/confirm`);
      setFeedbackMessage(t("Obrigado pela confirmação (+1)! O staff foi notificado."));
      onSuccess();
      // Reload workstation
      const res = await api.get(`/api/v1/workstations/${workstationId}`);
      setData(res.data?.data);
    } catch (err: any) {
      const msg = err?.response?.data?.message || t("Já tinhas confirmado este problema ou és o autor.");
      setFeedbackMessage(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setConfirmingTicketId(null);
    }
  };

  const getHealthBadge = (health: string) => {
    switch (health) {
      case "OK":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">Operacional</span>;
      case "DEGRADED":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-amber-500/10 text-amber-600 border border-amber-500/30">Degradado</span>;
      case "DOWN":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-red-500/10 text-red-600 border border-red-500/30">Em Baixo</span>;
      case "MAINTENANCE":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-purple/10 text-purple border border-purple/30">Manutenção</span>;
      default:
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-gray/10 text-gray">{health}</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-md bg-surface border border-purple-dark rounded-sm shadow-2xl p-4 sm:p-6 text-ink overflow-y-auto max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-lavender/30 pb-3 mb-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-all font-heading font-black text-lg uppercase tracking-tight text-purple-deep font-mono">
              {data?.host || "..."}
            </h3>
            {data && getHealthBadge(data.health)}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-1 text-gray hover:text-purple-deep rounded-sm transition-colors"
          >
            <Icon name="X" size="sm" />
          </button>
        </div>

        {isLoading || !data ? (
          <div className="flex justify-center p-8">
            <Icon name="Loader2" size="lg" className="animate-spin text-purple" />
          </div>
        ) : (
          <div className="space-y-5 text-xs">
            {feedbackMessage && (
              <div className="p-3 bg-purple/10 border border-purple/30 rounded-sm text-purple font-bold text-xs">
                {feedbackMessage}
              </div>
            )}

            {/* Location & Occupancy summary */}
            <div className="p-3 bg-lavender/20 rounded-sm border border-lavender/30 space-y-1.5 font-mono">
              <div className="flex items-center justify-between">
                <span className="text-gray text-[11px] uppercase font-bold">{t("Cluster:")}</span>
                <span className="text-purple-deep font-bold">{data.cluster?.name || "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray text-[11px] uppercase font-bold">{t("Lugar:")}</span>
                <span className="text-purple-deep">
                  {data.row && data.seat ? `Fila ${data.row}, Lugar ${data.seat}` : data.label || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-lavender/30">
                <span className="text-gray text-[11px] uppercase font-bold">{t("Ocupação:")}</span>
                {data.occupancy?.occupied ? (
                  <span className="text-turquoise font-bold">
                    Ocupado por @{data.occupancy.login}{" "}
                    {currentUserLogin === data.occupancy.login && " (És tu!)"}
                  </span>
                ) : (
                  <span className="text-emerald-600 font-bold">Livre para trabalhar</span>
                )}
              </div>
            </div>

            {/* Active Issues */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase text-gray tracking-wider flex items-center justify-between">
                <span>{t("Problemas Reportados")}</span>
                <span className="font-mono text-purple">{data.issues?.length || 0}</span>
              </h4>

              {(!data.issues || data.issues.length === 0) ? (
                <div className="p-3 rounded-sm bg-emerald-500/5 border border-emerald-500/20 text-emerald-700 text-center">
                  {t("Nenhum problema reportado. Este posto está pronto a usar!")}
                </div>
              ) : (
                <div className="space-y-2">
                  {data.issues.map((issue: any) => (
                    <div
                      key={issue.id}
                      className="p-3 rounded-sm bg-surface border border-lavender/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 break-words font-black text-purple uppercase text-[11px]">
                          {issue.category} {issue.subcategory ? `• ${issue.subcategory}` : ""}
                        </span>
                        {issue.impact === "BLOCKING" ? (
                          <span className="shrink-0 px-1.5 py-0.2 rounded-xs text-[9px] font-black uppercase bg-red-500/10 text-red-600">
                            Bloqueante
                          </span>
                        ) : (
                          <span className="shrink-0 px-1.5 py-0.2 rounded-xs text-[9px] font-black uppercase bg-amber-500/10 text-amber-700">
                            Parcial
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray pt-1 border-t border-lavender/20">
                        <span>{issue._count?.confirmations || 0} colegas confirmaram</span>
                        <button
                          onClick={() => handleConfirmTicket(issue.id)}
                          disabled={confirmingTicketId === issue.id}
                          className="px-2.5 py-1 rounded-sm bg-turquoise text-purple-deep font-black text-[10px] uppercase hover:bg-turquoise/80 transition-colors flex items-center gap-1"
                        >
                          <Icon name="Plus" size="xs" />
                          <span>Também me aconteceu (+1)</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action button */}
            <div className="pt-2 border-t border-lavender/30 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-lavender/40 text-gray hover:text-purple-deep rounded-sm font-black text-xs uppercase"
              >
                {t("Fechar")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReportProblem(data);
                }}
                className="px-4 py-2 bg-purple text-white hover:bg-purple-deep rounded-sm font-black text-xs uppercase tracking-wider flex items-center gap-1.5"
              >
                <Icon name="AlertTriangle" size="xs" className="text-turquoise" />
                <span>{t("Reportar Problema")}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
