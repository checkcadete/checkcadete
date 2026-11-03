"use client";

import React, { useEffect, useState } from "react";
import { Icon } from "@/components/common/Icon";
import { api } from "@/shared/utils/apiClient.util";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface CadetTicketModalProps {
  ticketId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CadetTicketModal({
  ticketId,
  isOpen,
  onClose,
  onSuccess,
}: CadetTicketModalProps) {
  const { t } = useI18n();
  const [ticket, setTicket] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyComment, setVerifyComment] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !ticketId) return;
    setIsLoading(true);
    setFeedback(null);
    api
      .get(`/api/v1/workstations/tickets/${ticketId}`)
      .then((res) => setTicket(res.data?.data))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [isOpen, ticketId]);

  if (!isOpen || !ticketId) return null;

  const handleVerify = async (fixed: boolean) => {
    setIsVerifying(true);
    setFeedback(null);
    try {
      const res = await api.post(`/api/v1/workstations/tickets/${ticketId}/verify`, {
        fixed,
        comment: verifyComment.trim() || undefined,
      });
      setFeedback(res.data?.message || (fixed ? "Problema fechado com sucesso!" : "Problema reaberto. O staff foi notificado."));
      onSuccess();
      // Reload ticket
      const reload = await api.get(`/api/v1/workstations/tickets/${ticketId}`);
      setTicket(reload.data?.data);
    } catch (err: any) {
      setFeedback(err?.response?.data?.message || "Erro ao confirmar reparação.");
    } finally {
      setIsVerifying(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "OPEN":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-red-500/10 text-red-600 border border-red-500/30">Aberto</span>;
      case "ACKNOWLEDGED":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-amber-500/10 text-amber-600 border border-amber-500/30">Reconhecido</span>;
      case "IN_PROGRESS":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-blue-500/10 text-blue-600 border border-blue-500/30">Em Reparação</span>;
      case "WAITING_PARTS":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-purple/10 text-purple border border-purple/30">Aguarda Peças</span>;
      case "RESOLVED":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">Reparado pelo Staff</span>;
      case "CLOSED":
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-gray/10 text-gray border border-gray/30">Fechado</span>;
      default:
        return <span className="px-2 py-0.5 rounded-xs text-[10px] font-black uppercase bg-gray/10 text-gray">{status}</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-lg bg-surface border border-purple-dark rounded-sm shadow-2xl p-4 sm:p-6 text-ink overflow-y-auto max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-lavender/30 pb-3 mb-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-all font-heading font-black text-lg uppercase tracking-tight text-purple-deep font-mono">
              #{ticket?.number || "..."}
            </h3>
            {ticket && getStatusBadge(ticket.status)}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-1 text-gray hover:text-purple-deep rounded-sm transition-colors"
          >
            <Icon name="X" size="sm" />
          </button>
        </div>

        {isLoading || !ticket ? (
          <div className="flex justify-center p-8">
            <Icon name="Loader2" size="lg" className="animate-spin text-purple" />
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {feedback && (
              <div className="p-3 bg-purple/10 border border-purple/30 rounded-sm text-purple font-bold text-xs">
                {feedback}
              </div>
            )}

            {/* Posto and Category details */}
            <div className="p-3 bg-lavender/15 rounded-sm border border-lavender/30 space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-gray text-[11px] font-bold uppercase">{t("Posto:")}</span>
                <span className="min-w-0 break-all text-right font-mono font-bold text-purple-deep">{ticket.workstation?.host}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray text-[11px] font-bold uppercase">{t("Categoria:")}</span>
                <span className="font-bold text-purple-deep uppercase">{ticket.category}</span>
              </div>
              {ticket.subcategory && (
                <div className="flex justify-between items-center">
                  <span className="text-gray text-[11px] font-bold uppercase">{t("Subcategoria:")}</span>
                  <span className="text-gray">{ticket.subcategory}</span>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase text-gray">{t("Descrição:")}</span>
              <p className="p-3 bg-surface border border-lavender/30 rounded-sm text-ink whitespace-pre-wrap">
                {ticket.description || t("Sem descrição.")}
              </p>
            </div>

            {/* RESOLVED Banner & Verification Action */}
            {ticket.status === "RESOLVED" && (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-sm space-y-3 animate-fade-in">
                <div className="flex items-center gap-2 text-emerald-700 font-black text-xs uppercase">
                  <Icon name="CheckCircle" size="sm" className="text-emerald-500" />
                  <span>{t("O Staff marcou este problema como reparado!")}</span>
                </div>
                {ticket.resolutionNote && (
                  <p className="text-xs text-ink bg-surface p-2.5 rounded-sm border border-emerald-500/20">
                    <strong className="text-emerald-600 block text-[10px] uppercase font-bold mb-0.5">
                      {t("Nota da Equipa Técnica:")}
                    </strong>
                    {ticket.resolutionNote}
                  </p>
                )}
                <p className="text-[11px] text-gray">
                  {t("Por favor testa o posto. Se estiver tudo bem confirma a reparação para fechar o reporte; se o defeito persistir, podes reabrir.")}
                </p>

                <input
                  type="text"
                  placeholder={t("Comentário sobre o teste (opcional)...")}
                  value={verifyComment}
                  onChange={(e) => setVerifyComment(e.target.value)}
                  className="w-full bg-surface border border-lavender/40 px-3 py-1.5 text-xs rounded-sm text-ink outline-hidden"
                />

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => handleVerify(false)}
                    disabled={isVerifying}
                    className="px-3 py-1.5 bg-red-500/15 border border-red-500/30 text-red-600 rounded-sm font-black text-xs uppercase hover:bg-red-500/25 transition-all"
                  >
                    {t("O Problema Continua")}
                  </button>
                  <button
                    onClick={() => handleVerify(true)}
                    disabled={isVerifying}
                    className="px-3 py-1.5 bg-emerald-600 text-white rounded-sm font-black text-xs uppercase hover:bg-emerald-700 transition-all flex items-center gap-1.5"
                  >
                    <Icon name="Check" size="xs" />
                    <span>{t("Confirmar que Ficou Resolvido")}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Photos */}
            {ticket.attachments && ticket.attachments.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase text-gray">{t("Fotos:")}</span>
                <div className="flex flex-wrap gap-2">
                  {ticket.attachments.map((att: any) => (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 bg-lavender/20 border border-lavender/40 rounded-sm text-purple text-xs font-mono flex items-center gap-1.5 hover:bg-lavender/40"
                    >
                      <Icon name="Camera" size="xs" />
                      <span>{att.fileName}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Timeline */}
            {ticket.events && ticket.events.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-lavender/30">
                <span className="text-[11px] font-bold uppercase text-gray">{t("Histórico:")}</span>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {ticket.events.map((ev: any) => (
                    <div key={ev.id} className="p-2.5 bg-lavender/10 border border-lavender/20 rounded-sm text-[11px]">
                      <div className="flex justify-between items-center text-gray font-mono text-[10px]">
                        <span className="font-bold text-purple-deep">@{ev.actor?.login || "staff"}</span>
                        <span>{new Date(ev.createdAt).toLocaleString("pt-PT")}</span>
                      </div>
                      {ev.comment && <p className="mt-1 text-ink">{ev.comment}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
