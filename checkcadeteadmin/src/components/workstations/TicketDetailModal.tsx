"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import {
  assignTicket,
  commentTicket,
  fetchTicket,
  updateTicketStatus,
} from "@/lib/workstations/client";
import type { WsRootCause, WsTicket, WsTicketStatus } from "@/lib/workstations/types";
import {
  TicketCategoryBadge,
  TicketImpactBadge,
  TicketStatusBadge,
  formatDateTime,
} from "./WorkstationsShared";

interface TicketDetailModalProps {
  ticketId: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onOpenWorkstation?: (workstationId: string) => void;
}

const ROOT_CAUSES: Array<{ value: WsRootCause; label: string }> = [
  { value: "CABLE_CONNECTION", label: "Cabo Desligado / Mau Contacto" },
  { value: "PERIPHERAL_REPLACED", label: "Periférico Substituído" },
  { value: "HARDWARE_REPAIRED", label: "Hardware Reparado" },
  { value: "HARDWARE_REPLACED", label: "Hardware Substituído" },
  { value: "OS_REINSTALLED", label: "Sistema Operativo Reinstalado" },
  { value: "SOFTWARE_FIXED", label: "Software / Aplicação Corrigida" },
  { value: "NETWORK_INFRA", label: "Infraestrutura de Rede" },
  { value: "ACCOUNT_SESSION", label: "Problema de Conta / Sessão" },
  { value: "FURNITURE_POWER", label: "Mobiliário / Tomada Elétrica" },
  { value: "USER_ERROR", label: "Erro do Utilizador / Falso Alarme" },
  { value: "NO_FAULT_FOUND", label: "Nenhuma Avaria Detectada" },
  { value: "OTHER", label: "Outro Motivo" },
];

export function TicketDetailModal({
  ticketId,
  onClose,
  onRefresh,
  onOpenWorkstation,
}: TicketDetailModalProps) {
  const [ticket, setTicket] = useState<WsTicket | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status modal form states
  const [showResolveForm, setShowResolveForm] = useState(false);
  const [rootCause, setRootCause] = useState<WsRootCause>("PERIPHERAL_REPLACED");
  const [resolutionNote, setResolutionNote] = useState("");

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  // New comment
  const [newComment, setNewComment] = useState("");
  const [isInternalComment, setIsInternalComment] = useState(true);

  // Assign form
  const [assignLogin, setAssignLogin] = useState("");
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!ticketId) return;
    setIsLoading(true);
    setActionError(null);
    fetchTicket(ticketId)
      .then(setTicket)
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [ticketId]);

  if (!ticketId) return null;

  const handleUpdateStatus = async (status: WsTicketStatus) => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      const updated = await updateTicketStatus(ticketId, {
        status,
        rootCause: status === "RESOLVED" ? rootCause : undefined,
        resolutionNote: status === "RESOLVED" ? resolutionNote : undefined,
        rejectReason: status === "REJECTED" ? rejectReason : undefined,
      });
      setTicket(updated);
      setShowResolveForm(false);
      setShowRejectForm(false);
      onRefresh();
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || "Erro ao atualizar estado do ticket.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignToMe = async () => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      const updated = await assignTicket(ticketId, {});
      setTicket(updated);
      onRefresh();
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || "Erro ao atribuir ticket.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignCustom = async () => {
    if (!assignLogin.trim()) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const updated = await assignTicket(ticketId, { login: assignLogin.trim() });
      setTicket(updated);
      setShowAssignForm(false);
      setAssignLogin("");
      onRefresh();
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || "Erro ao atribuir ticket ao utilizador.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnassign = async () => {
    setIsSubmitting(true);
    setActionError(null);
    try {
      const updated = await assignTicket(ticketId, { unassign: true });
      setTicket(updated);
      onRefresh();
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || "Erro ao remover atribuição.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const updated = await commentTicket(ticketId, {
        comment: newComment.trim(),
        internal: isInternalComment,
      });
      setTicket(updated);
      setNewComment("");
      onRefresh();
    } catch (err: any) {
      console.error(err);
      setActionError(err?.message || "Erro ao registar comentário.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={!!ticketId}
      onClose={onClose}
      size="3xl"
      className="w-full sm:max-w-[56rem]"
      title={`Ticket #${ticket?.number || "..."} — ${ticket?.category || ""}`}
    >
      {isLoading || !ticket ? (
        <div className="flex justify-center p-8">
          <Icon name="Loader2" size="lg" className="text-module-accent animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
          {actionError && (
            <div className="flex items-center justify-between gap-2 rounded-sm border border-red-500/30 bg-red-500/10 p-3 text-xs font-bold text-red-500">
              <div className="flex min-w-0 items-center gap-2">
                <Icon name="AlertTriangle" size="xs" className="shrink-0" />
                <span className="break-words">{actionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="text-red-400 hover:text-red-200"
              >
                <Icon name="X" size="xs" />
              </button>
            </div>
          )}

          {/* Top Bar with Tags */}
          <div className="border-border/40 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-module-accent font-mono text-xl font-black">
                  #{ticket.number}
                </span>
                <TicketStatusBadge status={ticket.status} />
                <TicketImpactBadge impact={ticket.impact} />
                <TicketCategoryBadge category={ticket.category} />
                {ticket.recurrent && (
                  <Badge variant="warning" icon="AlertTriangle">
                    REINCIDENTE
                  </Badge>
                )}
              </div>
              <div className="text-text-secondary flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span>Criado por @{ticket.reporter?.login || "desconhecido"}</span>
                <span>•</span>
                <span>{formatDateTime(ticket.createdAt)}</span>
                <span>•</span>
                <span>{ticket.confirmationsCount} confirmações (+1)</span>
              </div>
            </div>

            {/* Posto link */}
            {ticket.workstation && (
              <div className="text-right">
                <span className="text-text-secondary text-[10px] font-bold tracking-wider uppercase">
                  Posto
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-text-primary font-mono text-sm font-bold">
                    {ticket.workstation.host}
                  </span>
                  {onOpenWorkstation && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onClose();
                        onOpenWorkstation(ticket.workstationId);
                      }}
                    >
                      Ver Posto
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          <div className="bg-module-card border-border space-y-2 rounded-sm border p-4">
            <h4 className="text-text-secondary text-xs font-bold uppercase">
              Descrição do Problema
            </h4>
            <p className="text-text-primary text-sm whitespace-pre-wrap">
              {ticket.description || "Nenhuma descrição fornecida pelo cadete."}
            </p>
            {ticket.subcategory && (
              <div className="text-text-secondary text-xs">
                Subcategoria indicada:{" "}
                <strong className="text-text-primary">{ticket.subcategory}</strong>
              </div>
            )}
          </div>

          {/* Attachments / Photos */}
          {ticket.attachments && ticket.attachments.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-text-secondary text-xs font-bold uppercase">
                Fotos Anexadas ({ticket.attachments.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {ticket.attachments.map((att) => (
                  <a
                    key={att.id}
                    href={att.url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-module-card border-border hover:border-module-accent text-text-primary flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs"
                  >
                    <Icon name="Camera" size="xs" className="text-module-accent" />
                    <span>{att.fileName}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Assignee & Workflow Actions */}
          <div className="bg-module-card/50 border-border space-y-4 rounded-sm border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-text-secondary text-[10px] font-bold uppercase">
                  Responsável Técnico
                </span>
                <div className="text-text-primary mt-0.5 text-sm font-bold">
                  {ticket.assignee
                    ? `@${ticket.assignee.login} (${ticket.assignee.displayName})`
                    : "Sem responsável atribuído"}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleAssignToMe}
                  isLoading={isSubmitting}
                >
                  Atribuir a Mim
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAssignForm(!showAssignForm)}
                >
                  Outro Staff
                </Button>
                {ticket.assignee && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleUnassign}
                    isLoading={isSubmitting}
                  >
                    Retirar Responsável
                  </Button>
                )}
              </div>
            </div>

            {showAssignForm && (
              <div className="border-border flex gap-2 border-t pt-2">
                <input
                  type="text"
                  placeholder="Login do staff (ex: jdoe)"
                  value={assignLogin}
                  onChange={(e) => setAssignLogin(e.target.value)}
                  className="bg-background border-border text-text-primary min-w-0 flex-1 rounded-sm border px-3 py-1.5 text-xs"
                />
                <Button
                  size="sm"
                  variant="primary"
                  onClick={handleAssignCustom}
                  isLoading={isSubmitting}
                >
                  Guardar
                </Button>
              </div>
            )}

            {/* Workflow state buttons */}
            <div className="border-border flex flex-wrap gap-2 border-t pt-3">
              {ticket.status === "OPEN" && (
                <Button
                  size="sm"
                  variant="primary"
                  iconLeft="Eye"
                  onClick={() => handleUpdateStatus("ACKNOWLEDGED")}
                  isLoading={isSubmitting}
                >
                  Reconhecer Ticket
                </Button>
              )}

              {(ticket.status === "OPEN" || ticket.status === "ACKNOWLEDGED") && (
                <Button
                  size="sm"
                  variant="primary"
                  iconLeft="RefreshCw"
                  onClick={() => handleUpdateStatus("IN_PROGRESS")}
                  isLoading={isSubmitting}
                >
                  Iniciar Reparação
                </Button>
              )}

              {ticket.status === "IN_PROGRESS" && (
                <Button
                  size="sm"
                  variant="outline"
                  iconLeft="Clock"
                  onClick={() => handleUpdateStatus("WAITING_PARTS")}
                  isLoading={isSubmitting}
                >
                  Aguardar Peças
                </Button>
              )}

              {ticket.status === "WAITING_PARTS" && (
                <Button
                  size="sm"
                  variant="primary"
                  iconLeft="RefreshCw"
                  onClick={() => handleUpdateStatus("IN_PROGRESS")}
                  isLoading={isSubmitting}
                >
                  Retomar Reparação
                </Button>
              )}

              {ticket.status !== "RESOLVED" &&
                ticket.status !== "CLOSED" &&
                ticket.status !== "REJECTED" && (
                  <>
                    <Button
                      size="sm"
                      variant="success"
                      iconLeft="CheckCircle"
                      onClick={() => {
                        setShowResolveForm(true);
                        setShowRejectForm(false);
                      }}
                    >
                      Marcar como Resolvido
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      iconLeft="XCircle"
                      onClick={() => {
                        setShowRejectForm(true);
                        setShowResolveForm(false);
                      }}
                    >
                      Rejeitar Ticket
                    </Button>
                  </>
                )}
            </div>

            {/* Resolve Form */}
            {showResolveForm && (
              <div className="bg-background mt-3 space-y-3 rounded-sm border border-emerald-500/30 p-3">
                <h5 className="text-xs font-bold text-emerald-400 uppercase">
                  Registo de Resolução Técnica
                </h5>
                <div>
                  <label className="text-text-secondary mb-1 block text-[11px]">
                    Causa Real da Avaria:
                  </label>
                  <select
                    value={rootCause}
                    onChange={(e) => setRootCause(e.target.value as WsRootCause)}
                    className="bg-module-card border-border text-text-primary w-full rounded-sm border p-2 text-xs"
                  >
                    {ROOT_CAUSES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-text-secondary mb-1 block text-[11px]">
                    Nota de Resolução:
                  </label>
                  <input
                    type="text"
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Ex: Rato trocado por um novo; testado no login do cadete."
                    className="bg-module-card border-border text-text-primary w-full rounded-sm border p-2 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowResolveForm(false)}>
                    Cancelar
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!resolutionNote.trim()}
                    isLoading={isSubmitting}
                    onClick={() => handleUpdateStatus("RESOLVED")}
                  >
                    Confirmar Resolução
                  </Button>
                </div>
              </div>
            )}

            {/* Reject Form */}
            {showRejectForm && (
              <div className="bg-background mt-3 space-y-3 rounded-sm border border-red-500/30 p-3">
                <h5 className="text-xs font-bold text-red-400 uppercase">Motivo da Rejeição</h5>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Ex: Duplicado do ticket #101; Falso alarme verificado no posto."
                  className="bg-module-card border-border text-text-primary w-full rounded-sm border p-2 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowRejectForm(false)}>
                    Cancelar
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={!rejectReason.trim()}
                    isLoading={isSubmitting}
                    onClick={() => handleUpdateStatus("REJECTED")}
                  >
                    Confirmar Rejeição
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Timeline of events and comments */}
          <div className="space-y-3">
            <h4 className="text-text-secondary text-xs font-bold tracking-wider uppercase">
              Linha do Tempo & Histórico de Interações
            </h4>
            <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
              {ticket.events?.map((ev) => (
                <div
                  key={ev.id}
                  className={`rounded-sm border p-3 text-xs ${
                    ev.internal
                      ? "border-amber-500/30 bg-amber-500/10"
                      : "bg-module-card border-border"
                  }`}
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-text-primary font-bold">
                        @{ev.actor?.login || "sistema"}
                      </span>
                      <span className="text-text-secondary font-mono text-[10px] uppercase">
                        {ev.type}
                      </span>
                      {ev.internal && (
                        <Badge variant="warning" size="sm">
                          NOTA INTERNA STAFF
                        </Badge>
                      )}
                    </div>
                    <span className="text-text-secondary text-[10px]">
                      {formatDateTime(ev.createdAt)}
                    </span>
                  </div>
                  {ev.comment && (
                    <p className="text-text-primary mt-1 whitespace-pre-wrap">{ev.comment}</p>
                  )}
                  {ev.toStatus && ev.fromStatus && (
                    <div className="text-text-secondary mt-1 text-[11px]">
                      Estado alterado de{" "}
                      <strong className="text-text-primary">{ev.fromStatus}</strong> para{" "}
                      <strong className="text-module-accent">{ev.toStatus}</strong>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add comment box */}
            <form onSubmit={handleAddComment} className="border-border space-y-2 border-t pt-2">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Adicionar nota de turno ou comentário..."
                rows={2}
                className="bg-background border-border text-text-primary w-full rounded-sm border p-2.5 text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-text-secondary flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={isInternalComment}
                    onChange={(e) => setIsInternalComment(e.target.checked)}
                    className="border-border text-module-accent rounded"
                  />
                  <span>Nota interna (visível apenas para o staff)</span>
                </label>
                <Button
                  size="sm"
                  variant="primary"
                  type="submit"
                  disabled={!newComment.trim()}
                  isLoading={isSubmitting}
                >
                  Publicar Nota
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Modal>
  );
}
