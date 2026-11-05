"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { useAuthStore } from "@/store/auth-store";
import {
  assignTicket,
  commentTicket,
  fetchTicket,
  updateTicketStatus,
} from "@/lib/workstations/client";
import type {
  WsMutationResult,
  WsRootCause,
  WsTicket,
  WsTicketStatus,
} from "@/lib/workstations/types";
import {
  CATEGORY_LABEL,
  ROOT_CAUSE_LABEL,
  TICKET_EVENT_LABEL,
  TICKET_STATUS_LABEL,
  TicketCategoryBadge,
  TicketImpactBadge,
  TicketStatusBadge,
  errorMessage,
  formatDateTime,
  subcategoryLabel,
  useCanManageWorkstations,
} from "./WorkstationsShared";

interface TicketDetailModalProps {
  ticketId: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onOpenWorkstation?: (workstationId: string) => void;
  /** Muda quando chegam eventos em tempo real: volta a pedir o detalhe */
  refreshKey?: number;
}

const ROOT_CAUSES = (Object.keys(ROOT_CAUSE_LABEL) as WsRootCause[]).map((value) => ({
  value,
  label: ROOT_CAUSE_LABEL[value],
}));

// Igual a STAFF_TRANSITIONS da API (domain/ticket-workflow.ts): só usado se o detalhe
// não trouxer allowedTransitions
const STAFF_TRANSITIONS: Record<WsTicketStatus, WsTicketStatus[]> = {
  OPEN: ["ACKNOWLEDGED", "IN_PROGRESS", "WAITING_PARTS", "RESOLVED", "REJECTED"],
  ACKNOWLEDGED: ["IN_PROGRESS", "WAITING_PARTS", "RESOLVED", "REJECTED"],
  IN_PROGRESS: ["ACKNOWLEDGED", "WAITING_PARTS", "RESOLVED", "REJECTED"],
  WAITING_PARTS: ["IN_PROGRESS", "RESOLVED"],
  RESOLVED: ["CLOSED", "OPEN"],
  CLOSED: [],
  REJECTED: ["OPEN"],
};

const ACTIVE_STATUSES: WsTicketStatus[] = ["OPEN", "ACKNOWLEDGED", "IN_PROGRESS", "WAITING_PARTS"];

// Botões das mudanças de estado simples (RESOLVED e REJECTED abrem um formulário)
const TRANSITION_BUTTON: Partial<
  Record<WsTicketStatus, { label: string; icon: string; variant: "primary" | "outline" }>
> = {
  ACKNOWLEDGED: { label: "Marcar como Reconhecido", icon: "Eye", variant: "outline" },
  IN_PROGRESS: { label: "Iniciar / Retomar Reparação", icon: "RefreshCw", variant: "primary" },
  WAITING_PARTS: { label: "Aguardar Peças", icon: "Clock", variant: "outline" },
  CLOSED: { label: "Fechar Ticket", icon: "CheckSquare", variant: "primary" },
  OPEN: { label: "Reabrir Ticket", icon: "RotateCcw", variant: "outline" },
};

export function TicketDetailModal({
  ticketId,
  onClose,
  onRefresh,
  onOpenWorkstation,
  refreshKey,
}: TicketDetailModalProps) {
  const [ticket, setTicket] = useState<WsTicket | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const canManage = useCanManageWorkstations();
  const currentUserId = useAuthStore((state) => state.user?.id);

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
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Carrega o detalhe completo do ticket (abertura e eventos em tempo real)
  const reloadTicket = useCallback(async (id: string) => {
    try {
      setTicket(await fetchTicket(id));
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err, "Erro ao carregar o ticket."));
    }
  }, []);

  useEffect(() => {
    setTicket(null);
    setActionError(null);
    setActionSuccess(null);
    setLoadError(null);
    setShowResolveForm(false);
    setShowRejectForm(false);
    setShowAssignForm(false);
    setResolutionNote("");
    setRejectReason("");
    setNewComment("");
    setAssignLogin("");
    if (!ticketId) return;
    setIsLoading(true);
    reloadTicket(ticketId).finally(() => setIsLoading(false));
  }, [ticketId, reloadTicket]);

  // Eventos em tempo real: actualizar sem spinner
  useEffect(() => {
    if (ticketId && refreshKey) reloadTicket(ticketId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  if (!ticketId) return null;

  /*
   * As mutações devolvem o ticket completo (igual ao GET). Se a resposta não o trouxer
   * (ex.: API antiga), voltar a pedir o detalhe em vez de mostrar dados incompletos.
   */
  const runAction = async (
    action: () => Promise<WsMutationResult<WsTicket>>,
    fallbackError: string,
  ) => {
    setIsSubmitting(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await action();
      setActionSuccess(res.message || null);
      if (res.data?.id === ticketId && Array.isArray(res.data.events)) {
        setTicket(res.data);
        setLoadError(null);
      } else {
        await reloadTicket(ticketId);
      }
      onRefresh();
      return true;
    } catch (err) {
      setActionError(errorMessage(err, fallbackError));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (status: WsTicketStatus) => {
    const ok = await runAction(
      () =>
        updateTicketStatus(ticketId, {
          status,
          rootCause: status === "RESOLVED" ? rootCause : undefined,
          resolutionNote: status === "RESOLVED" ? resolutionNote.trim() : undefined,
          rejectReason: status === "REJECTED" ? rejectReason.trim() : undefined,
        }),
      "Erro ao actualizar o estado do ticket.",
    );
    if (ok) {
      setShowResolveForm(false);
      setShowRejectForm(false);
      setResolutionNote("");
      setRejectReason("");
    }
  };

  const handleAssignToMe = () => runAction(() => assignTicket(ticketId, {}), "Erro ao atribuir o ticket.");

  const handleAssignCustom = async () => {
    if (!assignLogin.trim()) return;
    const ok = await runAction(
      () => assignTicket(ticketId, { login: assignLogin.trim() }),
      "Erro ao atribuir o ticket ao utilizador.",
    );
    if (ok) {
      setShowAssignForm(false);
      setAssignLogin("");
    }
  };

  const handleUnassign = () =>
    runAction(() => assignTicket(ticketId, { unassign: true }), "Erro ao retirar o responsável.");

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    const ok = await runAction(
      () => commentTicket(ticketId, { comment: newComment.trim(), internal: isInternalComment }),
      "Erro ao registar o comentário.",
    );
    if (ok) setNewComment("");
  };

  const transitions = ticket ? (ticket.allowedTransitions ?? STAFF_TRANSITIONS[ticket.status]) : [];
  const isActive = ticket ? ACTIVE_STATUSES.includes(ticket.status) : false;
  const assignedToMe = !!ticket?.assignee && ticket.assignee.id === currentUserId;

  return (
    <Modal
      isOpen={!!ticketId}
      onClose={onClose}
      size="3xl"
      className="w-full sm:max-w-[56rem]"
      title={
        ticket ? `Ticket #${ticket.number} — ${CATEGORY_LABEL[ticket.category] ?? ticket.category}` : "Ticket"
      }
    >
      {isLoading ? (
        <div className="flex justify-center p-8">
          <Icon name="Loader2" size="lg" className="text-module-accent animate-spin" />
        </div>
      ) : !ticket ? (
        <div className="p-8 text-center text-xs font-bold text-red-400">
          {loadError || "Ticket não encontrado."}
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

          {actionSuccess && (
            <div className="flex items-center justify-between gap-2 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-500">
              <div className="flex min-w-0 items-center gap-2">
                <Icon name="CheckCircle" size="xs" className="shrink-0" />
                <span className="break-words">{actionSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionSuccess(null)}
                className="text-emerald-400 hover:text-emerald-200"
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
              <div className="text-text-secondary flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                <span>1ª resposta: {formatDateTime(ticket.acknowledgedAt)}</span>
                <span>•</span>
                <span>Resolvido: {formatDateTime(ticket.resolvedAt)}</span>
                {ticket.closedAt && (
                  <>
                    <span>•</span>
                    <span>Fechado: {formatDateTime(ticket.closedAt)}</span>
                  </>
                )}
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
                <div className="text-text-secondary text-[11px]">
                  {ticket.workstation.cluster?.name || "—"}
                  {ticket.workstation.assetTag && ` • Inventário: ${ticket.workstation.assetTag}`}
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
                <strong className="text-text-primary">{subcategoryLabel(ticket.subcategory)}</strong>
              </div>
            )}
            {ticket.workstation?.notes && (
              <div className="text-text-secondary border-border/40 border-t pt-2 text-xs">
                Notas internas do posto:{" "}
                <span className="text-text-primary whitespace-pre-wrap">{ticket.workstation.notes}</span>
              </div>
            )}
          </div>

          {/* Reincidência: ticket anterior */}
          {ticket.previousTicket && (
            <div className="space-y-1 rounded-sm border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
              <div className="font-bold text-amber-500">
                Reincidência do ticket #{ticket.previousTicket.number}
              </div>
              <div className="text-text-secondary">
                Resolvido em {formatDateTime(ticket.previousTicket.resolvedAt)} •{" "}
                {ticket.previousTicket.rootCause
                  ? ROOT_CAUSE_LABEL[ticket.previousTicket.rootCause]
                  : "causa não indicada"}
              </div>
              {ticket.previousTicket.resolutionNote && (
                <p className="text-text-primary whitespace-pre-wrap">
                  {ticket.previousTicket.resolutionNote}
                </p>
              )}
            </div>
          )}

          {/* Resolução / rejeição registada */}
          {(ticket.rootCause || ticket.resolutionNote || ticket.rejectReason) && (
            <div className="bg-module-card border-border space-y-1 rounded-sm border p-4 text-xs">
              {ticket.rootCause && (
                <div className="text-text-secondary">
                  Causa real:{" "}
                  <strong className="text-text-primary">{ROOT_CAUSE_LABEL[ticket.rootCause]}</strong>
                  {ticket.resolvedBy && ` • por @${ticket.resolvedBy.login}`}
                </div>
              )}
              {ticket.resolutionNote && (
                <p className="text-text-primary whitespace-pre-wrap">{ticket.resolutionNote}</p>
              )}
              {ticket.rejectReason && (
                <div className="text-text-secondary">
                  Motivo da rejeição:{" "}
                  <span className="text-text-primary whitespace-pre-wrap">{ticket.rejectReason}</span>
                </div>
              )}
            </div>
          )}

          {/* Attachments / Photos */}
          {ticket.attachments && ticket.attachments.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-text-secondary text-xs font-bold uppercase">
                Fotos Anexadas ({ticket.attachments.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {ticket.attachments.map((att, index) =>
                  att.url ? (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="border-border hover:border-module-accent block overflow-hidden rounded-sm border"
                      title={`Foto ${index + 1}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={att.url}
                        alt={`Foto ${index + 1} do ticket #${ticket.number}`}
                        className="h-24 w-24 object-cover"
                      />
                    </a>
                  ) : (
                    <span
                      key={att.id}
                      className="bg-module-card border-border text-text-secondary flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs"
                    >
                      <Icon name="Camera" size="xs" />
                      Foto {index + 1} (indisponível)
                    </span>
                  ),
                )}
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

              {/* A API só permite atribuir tickets activos */}
              {canManage && isActive && (
                <div className="flex flex-wrap gap-1.5">
                  {!assignedToMe && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleAssignToMe}
                      isLoading={isSubmitting}
                    >
                      Atribuir a Mim
                    </Button>
                  )}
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
              )}
            </div>

            {canManage && isActive && showAssignForm && (
              <div className="border-border flex gap-2 border-t pt-2">
                <input
                  type="text"
                  placeholder="Login do staff (ex: jdoe)"
                  maxLength={40}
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

            {/* Workflow state buttons: só as mudanças que a API permite a partir do estado actual */}
            {canManage && transitions.length > 0 && (
              <div className="border-border flex flex-wrap gap-2 border-t pt-3">
                {transitions.map((status) => {
                  if (status === "RESOLVED") {
                    return (
                      <Button
                        key={status}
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
                    );
                  }
                  if (status === "REJECTED") {
                    return (
                      <Button
                        key={status}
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
                    );
                  }
                  const button = TRANSITION_BUTTON[status];
                  return (
                    <Button
                      key={status}
                      size="sm"
                      variant={button?.variant ?? "outline"}
                      iconLeft={button?.icon}
                      onClick={() => handleUpdateStatus(status)}
                      isLoading={isSubmitting}
                    >
                      {button?.label ?? TICKET_STATUS_LABEL[status]}
                    </Button>
                  );
                })}
              </div>
            )}

            {ticket.status === "RESOLVED" && (
              <p className="text-text-secondary text-[11px]">
                À espera da confirmação de quem reportou; fecha sozinho se não houver resposta.
              </p>
            )}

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
                    maxLength={2000}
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
                  maxLength={1000}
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
              {(ticket.events ?? []).length === 0 && (
                <p className="text-text-secondary text-center text-xs">Sem eventos registados.</p>
              )}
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
                        {ev.actor ? `@${ev.actor.login}` : ev.actorId ? "@desconhecido" : "Sistema"}
                      </span>
                      <span className="text-text-secondary font-mono text-[10px] uppercase">
                        {TICKET_EVENT_LABEL[ev.type] ?? ev.type}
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
                      <strong className="text-text-primary">
                        {TICKET_STATUS_LABEL[ev.fromStatus]}
                      </strong>{" "}
                      para{" "}
                      <strong className="text-module-accent">{TICKET_STATUS_LABEL[ev.toStatus]}</strong>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add comment box */}
            {canManage && (
              <form onSubmit={handleAddComment} className="border-border space-y-2 border-t pt-2">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Adicionar nota de turno ou comentário..."
                  rows={2}
                  maxLength={2000}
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
                    <span>
                      Nota interna (visível apenas para o staff; desmarcado, quem reportou é avisado)
                    </span>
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
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
