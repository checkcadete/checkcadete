"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { useQrCodeImage } from "@/lib/qrcode";
import {
  dismissSuspect,
  fetchWorkstation,
  fetchWorkstationHistory,
  fetchWorkstationSessions,
  regenerateWorkstationQr,
  setWorkstationMaintenance,
  updateWorkstation,
} from "@/lib/workstations/client";
import type {
  UpdateWorkstationInput,
  WsCluster,
  WsMutationResult,
  WsSession,
  WsTicket,
  WsWorkstation,
} from "@/lib/workstations/types";
import {
  HealthBadge,
  QrUrlMissingWarning,
  TicketCategoryBadge,
  TicketImpactBadge,
  TicketStatusBadge,
  errorMessage,
  formatDateTime,
  subcategoryLabel,
  suspectReasonLabel,
  useCanManageWorkstations,
} from "./WorkstationsShared";

interface WorkstationDetailModalProps {
  workstationId: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onOpenTicket?: (ticketId: string) => void;
  /** Para mudar o posto de cluster no formulário de edição */
  clusters?: WsCluster[];
  /** Muda quando chegam eventos em tempo real: volta a pedir os dados */
  refreshKey?: number;
}

interface EditForm {
  clusterId: string;
  host: string;
  label: string;
  row: string;
  seat: string;
  assetTag: string;
  notes: string;
  active: boolean;
}

function toEditForm(ws: WsWorkstation): EditForm {
  return {
    clusterId: ws.clusterId,
    host: ws.host,
    label: ws.label ?? "",
    row: ws.row != null ? String(ws.row) : "",
    seat: ws.seat != null ? String(ws.seat) : "",
    assetTag: ws.assetTag ?? "",
    notes: ws.notes ?? "",
    active: ws.active,
  };
}

// Campo de texto opcional: vazio = apagar (null)
const textOrNull = (value: string) => value.trim() || null;
// Campo numérico opcional: vazio = apagar (null)
const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));

// Só envia os campos alterados; apagar um campo opcional envia null
function buildEditChanges(ws: WsWorkstation, form: EditForm): UpdateWorkstationInput {
  const changes: UpdateWorkstationInput = {};
  const host = form.host.trim().toLowerCase();
  if (form.clusterId !== ws.clusterId) changes.clusterId = form.clusterId;
  if (host && host !== ws.host) changes.host = host;
  const label = textOrNull(form.label);
  if (label !== (ws.label || null)) changes.label = label;
  const row = numberOrNull(form.row);
  if (row !== (ws.row ?? null)) changes.row = row;
  const seat = numberOrNull(form.seat);
  if (seat !== (ws.seat ?? null)) changes.seat = seat;
  const assetTag = textOrNull(form.assetTag);
  if (assetTag !== (ws.assetTag || null)) changes.assetTag = assetTag;
  const notes = textOrNull(form.notes);
  if (notes !== (ws.notes || null)) changes.notes = notes;
  if (form.active !== ws.active) changes.active = form.active;
  return changes;
}

export function WorkstationDetailModal({
  workstationId,
  onClose,
  onRefresh,
  onOpenTicket,
  clusters = [],
  refreshKey,
}: WorkstationDetailModalProps) {
  const [data, setData] = useState<WsWorkstation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"detalhes" | "sessoes" | "historico" | "qrcode">(
    "detalhes",
  );
  const [sessions, setSessions] = useState<WsSession[]>([]);
  const [history, setHistory] = useState<WsTicket[]>([]);
  const [feedback, setFeedback] = useState<{ text: string; variant: "success" | "error" } | null>(
    null,
  );
  const [showEditForm, setShowEditForm] = useState(false);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const canManage = useCanManageWorkstations();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [maintenanceNote, setMaintenanceNote] = useState("");
  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false);
  // Mostra o aviso "novo QR Code gerado" depois de regenerar
  const [qrRegenerated, setQrRegenerated] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  // O detalhe já traz a ocupação e os problemas activos (ordenados por prioridade)
  const activeIssues = data?.issues ?? [];
  const occupancy = data?.occupancy?.occupied ? data.occupancy : null;

  useEffect(() => {
    setData(null);
    setQrRegenerated(false);
    setActiveTab("detalhes");
    setSessions([]);
    setHistory([]);
    setFeedback(null);
    setLoadError(null);
    setShowEditForm(false);
    setShowMaintenanceForm(false);
    if (!workstationId) return;
    setIsLoading(true);
    fetchWorkstation(workstationId)
      .then((res) => {
        setData(res);
        setMaintenanceNote(res.maintenanceNote || "");
      })
      .catch((err) => setLoadError(errorMessage(err, "Erro ao carregar o posto.")))
      .finally(() => setIsLoading(false));
  }, [workstationId]);

  // Eventos em tempo real: actualizar sem spinner
  useEffect(() => {
    if (!workstationId || !refreshKey) return;
    fetchWorkstation(workstationId)
      .then((res) => {
        // Ignorar respostas atrasadas de outro posto
        if (res.id === workstationId) setData(res);
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  useEffect(() => {
    if (!workstationId) return;
    if (activeTab === "sessoes") {
      fetchWorkstationSessions(workstationId, { page: 1, perPage: 15 })
        .then((res) => setSessions(res.data))
        .catch((err) => setFeedback({ text: errorMessage(err, "Erro ao carregar as sessões."), variant: "error" }));
    } else if (activeTab === "historico") {
      fetchWorkstationHistory(workstationId, { page: 1, perPage: 15 })
        .then((res) => setHistory(res.data))
        .catch((err) => setFeedback({ text: errorMessage(err, "Erro ao carregar o histórico."), variant: "error" }));
    }
  }, [workstationId, activeTab, refreshKey]);

  /*
   * As mutações devolvem o posto completo (igual ao GET). Se, por algum motivo, a resposta
   * não trouxer o posto, voltar a pedi-lo em vez de mostrar dados incompletos.
   */
  const runMutation = async (
    action: () => Promise<WsMutationResult<WsWorkstation>>,
    fallbackError: string,
  ): Promise<boolean> => {
    if (!data) return false;
    const id = data.id;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await action();
      const updated = res.data?.id === id && res.data.cluster ? res.data : await fetchWorkstation(id);
      setData(updated);
      setMaintenanceNote(updated.maintenanceNote || "");
      setFeedback({ text: res.message, variant: "success" });
      onRefresh();
      return true;
    } catch (err) {
      setFeedback({ text: errorMessage(err, fallbackError), variant: "error" });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleMaintenance = async () => {
    if (!data) return;
    const nextState = !data.inMaintenance;
    const ok = await runMutation(
      () =>
        setWorkstationMaintenance(data.id, {
          inMaintenance: nextState,
          note: nextState && maintenanceNote.trim() ? maintenanceNote.trim() : undefined,
        }),
      "Erro ao mudar o estado de manutenção.",
    );
    if (ok) setShowMaintenanceForm(false);
  };

  const handleDismissSuspect = () => {
    if (!data) return;
    const id = data.id;
    runMutation(() => dismissSuspect(id), "Erro ao descartar o alerta.");
  };

  const handleSaveEdit = async () => {
    if (!data || !editForm) return;
    if (!editForm.host.trim()) {
      setFeedback({ text: "O host é obrigatório.", variant: "error" });
      return;
    }
    for (const value of [editForm.row, editForm.seat]) {
      if (value.trim() !== "" && (!Number.isInteger(Number(value)) || Number(value) < 0)) {
        setFeedback({ text: "Fila e lugar têm de ser números inteiros (0 ou mais).", variant: "error" });
        return;
      }
    }
    const changes = buildEditChanges(data, editForm);
    if (Object.keys(changes).length === 0) {
      setShowEditForm(false);
      return;
    }
    const ok = await runMutation(() => updateWorkstation(data.id, changes), "Erro ao guardar o posto.");
    if (ok) setShowEditForm(false);
  };

  const currentToken = data?.qrToken;
  // Só a API sabe o endereço da app dos cadetes (APP_FRONTEND_URL): sem ele não há etiqueta válida
  const qrPayload = data?.qrUrl || null;
  const qrUrlMissing = !!currentToken && !qrPayload;

  const { dataUrl: qrImageDataUrl, isLoading: isQrGenerating } = useQrCodeImage(qrPayload, {
    size: 320,
    logoScale: 0.22,
  });

  const handleRegenerateQr = async () => {
    if (!data) return;
    if (
      !window.confirm(
        "Gerar um novo QR Code invalida o que está colado no posto. Continuar?",
      )
    ) {
      return;
    }
    const ok = await runMutation(() => regenerateWorkstationQr(data.id), "Erro ao gerar o novo QR Code.");
    if (ok) {
      setQrRegenerated(true);
      setActiveTab("qrcode");
    }
  };

  const handleDownloadQr = () => {
    if (!qrPayload || !qrImageDataUrl || !data) return;
    const a = document.createElement("a");
    a.href = qrImageDataUrl;
    a.download = `qrcode-${data.host}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrintQr = () => {
    if (!qrPayload || !qrImageDataUrl || !data) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Etiqueta QR - ${data.host}</title>
          <style>
            body {
              font-family: monospace;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              padding: 24px;
              margin: 0;
            }
            .label-card {
              border: 2px dashed #000;
              padding: 16px;
              text-align: center;
              width: 240px;
              border-radius: 8px;
            }
            img {
              width: 180px;
              height: 180px;
              margin-bottom: 8px;
            }
            .host {
              font-size: 20px;
              font-weight: 900;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .info {
              font-size: 11px;
              color: #444;
              margin-top: 4px;
            }
            @media print {
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="label-card">
            <img src="${qrImageDataUrl}" alt="${data.host}" />
            <div class="host">${data.host}</div>
            <div class="info">${data.cluster?.name || "Cluster"} ${data.row != null && data.seat != null ? `• Fila ${data.row} / Lugar ${data.seat}` : ""}</div>
            <div class="info" style="font-size: 9px; margin-top: 6px;">CheckCadete • 42 Luanda</div>
          </div>
          <script>
            window.onload = () => { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleCopyUrl = () => {
    if (!qrPayload) return;
    navigator.clipboard.writeText(qrPayload);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <Modal
      isOpen={!!workstationId}
      onClose={onClose}
      size="3xl"
      className="w-full sm:max-w-[56rem]"
      title={`Posto: ${data?.host || "A carregar..."}`}
    >
      {isLoading ? (
        <div className="flex justify-center p-8">
          <Icon name="Loader2" size="lg" className="text-module-accent animate-spin" />
        </div>
      ) : !data ? (
        <div className="p-8 text-center text-xs font-bold text-red-400">
          {loadError || "Posto não encontrado."}
        </div>
      ) : (
        <div className="space-y-6">
          {feedback && (
            <div
              className={`flex items-center justify-between gap-2 rounded-sm border p-3 text-xs font-bold ${
                feedback.variant === "error"
                  ? "border-red-500/30 bg-red-500/10 text-red-500"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
              }`}
            >
              <span className="break-words">{feedback.text}</span>
              <button type="button" onClick={() => setFeedback(null)}>
                <Icon name="X" size="xs" />
              </button>
            </div>
          )}

          {/* Header info */}
          <div className="border-border/40 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-text-primary font-mono text-xl font-black tracking-tight break-all uppercase">
                  {data.host}
                </h2>
                <HealthBadge health={data.health} />
                {data.suspect && (
                  <Badge variant="warning" icon="AlertTriangle">
                    SUSPEITO ({suspectReasonLabel(data.suspectReason)})
                  </Badge>
                )}
              </div>
              <p className="text-text-secondary mt-1 text-xs">
                Cluster:{" "}
                <strong className="text-text-primary">{data.cluster?.name || "Sem Cluster"}</strong>
                {data.row != null && data.seat != null && ` • Fila ${data.row}, Lugar ${data.seat}`}
                {data.assetTag && ` • Inventário: ${data.assetTag}`}
              </p>
              {data.suspect && data.suspectSince && (
                <p className="text-text-secondary text-[11px]">
                  Suspeito desde {formatDateTime(data.suspectSince)}
                </p>
              )}
              {data.inMaintenance && data.maintenanceNote && (
                <p className="text-text-secondary text-[11px]">
                  Manutenção: {data.maintenanceNote}
                </p>
              )}
              {data.notes && (
                <p className="text-text-secondary text-[11px] whitespace-pre-wrap">
                  Notas: {data.notes}
                </p>
              )}
            </div>

            {/* Occupancy pill */}
            <div className="text-right">
              {occupancy ? (
                <div className="rounded-sm border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs">
                  <span className="font-bold text-emerald-400">
                    Ocupado{occupancy.login ? ` por @${occupancy.login}` : ""}
                  </span>
                  {occupancy.since && (
                    <div className="text-text-secondary text-[10px]">
                      Desde {formatDateTime(occupancy.since)}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-module-mid/10 border-border text-text-secondary rounded-sm border px-3 py-1.5 font-mono text-xs">
                  Livre no momento
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions Strip */}
          <div className="flex flex-wrap gap-2">
            {canManage && (
              <Button
                variant={data.inMaintenance ? "primary" : "secondary"}
                size="sm"
                iconLeft="Wrench"
                onClick={() => setShowMaintenanceForm(!showMaintenanceForm)}
              >
                {data.inMaintenance ? "Retirar de Manutenção" : "Colocar em Manutenção"}
              </Button>
            )}

            {canManage && (
              <Button
                variant={showEditForm ? "primary" : "outline"}
                size="sm"
                iconLeft="Pencil"
                onClick={() => {
                  setEditForm(toEditForm(data));
                  setShowEditForm(!showEditForm);
                }}
              >
                Editar Posto
              </Button>
            )}

            <Button
              variant={activeTab === "qrcode" ? "primary" : "outline"}
              size="sm"
              iconLeft="QrCode"
              onClick={() => setActiveTab("qrcode")}
            >
              Etiqueta QR Code
            </Button>

            {canManage && data.suspect && (
              <Button
                variant="outline"
                size="sm"
                iconLeft="Check"
                onClick={handleDismissSuspect}
                isLoading={isSubmitting}
              >
                Descartar Alerta de Suspeito
              </Button>
            )}
          </div>

          {/* Maintenance note prompt */}
          {showMaintenanceForm && (
            <div className="bg-module-card border-border space-y-2 rounded-sm border p-3">
              <label className="text-text-primary text-xs font-bold">
                {data.inMaintenance
                  ? "Confirmar retirada de manutenção?"
                  : "Motivo da manutenção (opcional):"}
              </label>
              {!data.inMaintenance && (
                <input
                  type="text"
                  maxLength={500}
                  value={maintenanceNote}
                  onChange={(e) => setMaintenanceNote(e.target.value)}
                  placeholder="Ex: Troca de teclado avariado, reparação da tomada..."
                  className="bg-background border-border text-text-primary w-full rounded-sm border px-3 py-2 text-xs"
                />
              )}
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setShowMaintenanceForm(false)}>
                  Cancelar
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={isSubmitting}
                  onClick={handleToggleMaintenance}
                >
                  Confirmar
                </Button>
              </div>
            </div>
          )}

          {/* Edit form */}
          {showEditForm && editForm && (
            <div className="bg-module-card border-border space-y-3 rounded-sm border p-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="text-text-secondary block text-[10px] font-bold uppercase">Cluster</span>
                  <select
                    value={editForm.clusterId}
                    onChange={(e) => setEditForm({ ...editForm, clusterId: e.target.value })}
                    className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
                  >
                    {!clusters.some((c) => c.id === editForm.clusterId) && (
                      <option value={editForm.clusterId}>{data.cluster?.name || "Cluster actual"}</option>
                    )}
                    {clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-text-secondary block text-[10px] font-bold uppercase">Host</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={editForm.host}
                    onChange={(e) => setEditForm({ ...editForm, host: e.target.value })}
                    className="bg-background border-border text-text-primary w-full rounded-sm border p-2 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-text-secondary block text-[10px] font-bold uppercase">Nome</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={editForm.label}
                    onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
                    className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-text-secondary block text-[10px] font-bold uppercase">Fila</span>
                  <input
                    type="number"
                    min={0}
                    value={editForm.row}
                    placeholder="Vazio = sem fila"
                    onChange={(e) => setEditForm({ ...editForm, row: e.target.value })}
                    className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-text-secondary block text-[10px] font-bold uppercase">Lugar</span>
                  <input
                    type="number"
                    min={0}
                    value={editForm.seat}
                    placeholder="Vazio = sem lugar"
                    onChange={(e) => setEditForm({ ...editForm, seat: e.target.value })}
                    className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-text-secondary block text-[10px] font-bold uppercase">Inventário</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={editForm.assetTag}
                    onChange={(e) => setEditForm({ ...editForm, assetTag: e.target.value })}
                    className="bg-background border-border text-text-primary w-full rounded-sm border p-2 font-mono"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-text-secondary block text-[10px] font-bold uppercase">
                  Notas internas
                </span>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-text-primary flex cursor-pointer items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    checked={editForm.active}
                    onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })}
                    className="accent-module-accent"
                  />
                  Activo (desmarcado = posto desactivado)
                </label>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowEditForm(false)}>
                    Cancelar
                  </Button>
                  <Button size="sm" variant="primary" isLoading={isSubmitting} onClick={handleSaveEdit}>
                    Guardar
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* QR Code regenerated banner */}
          {qrRegenerated && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-3 font-mono text-xs text-emerald-400">
              <span>Novo QR Token gerado e aplicado com sucesso!</span>
              <button
                onClick={() => setActiveTab("qrcode")}
                className="font-bold underline hover:text-white"
              >
                Ver Etiqueta
              </button>
            </div>
          )}

          {/* Tabs */}
          <div className="border-border -mx-1 flex scrollbar-none gap-1 overflow-x-auto border-b px-1 pb-px text-xs font-black uppercase">
            <button
              onClick={() => setActiveTab("detalhes")}
              className={`shrink-0 border-b-2 px-3.5 py-2 whitespace-nowrap transition-colors ${
                activeTab === "detalhes"
                  ? "border-module-accent text-module-accent"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
            >
              Problemas Activos ({activeIssues.length})
            </button>
            <button
              onClick={() => setActiveTab("qrcode")}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2 whitespace-nowrap transition-colors ${
                activeTab === "qrcode"
                  ? "border-module-accent text-module-accent"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
            >
              <Icon name="QrCode" size="xs" />
              <span>Etiqueta QR Code</span>
            </button>
            <button
              onClick={() => setActiveTab("sessoes")}
              className={`shrink-0 border-b-2 px-3.5 py-2 whitespace-nowrap transition-colors ${
                activeTab === "sessoes"
                  ? "border-module-accent text-module-accent"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
            >
              Sessões Recentes da Intra
            </button>
            <button
              onClick={() => setActiveTab("historico")}
              className={`shrink-0 border-b-2 px-3.5 py-2 whitespace-nowrap transition-colors ${
                activeTab === "historico"
                  ? "border-module-accent text-module-accent"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
            >
              Histórico de Tickets
            </button>
          </div>

          {/* Tab content */}
          {activeTab === "detalhes" && (
            <div className="space-y-3">
              {activeIssues.length === 0 ? (
                <p className="text-text-secondary py-4 text-center text-xs">
                  Nenhum problema activo reportado neste posto.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="bg-module-card border-border flex items-center justify-between gap-2 rounded-sm border p-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <TicketStatusBadge status={issue.status} />
                          <TicketImpactBadge impact={issue.impact} />
                          <TicketCategoryBadge category={issue.category} />
                          {issue.subcategory && (
                            <span className="text-text-primary font-bold">
                              {subcategoryLabel(issue.subcategory)}
                            </span>
                          )}
                        </div>
                        <div className="text-text-secondary text-[11px]">
                          #{issue.number} • Reportado em {formatDateTime(issue.createdAt)} •{" "}
                          {issue.confirmationsCount} confirmações (+1)
                          {issue.assignee && ` • Resp: @${issue.assignee.login}`}
                        </div>
                      </div>
                      {onOpenTicket && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            onClose();
                            onOpenTicket(issue.id);
                          }}
                        >
                          Ver Ticket
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "qrcode" && (
            <div className="space-y-6">
              {qrUrlMissing && <QrUrlMissingWarning />}
              {!currentToken ? (
                <div className="bg-module-card border-border space-y-4 rounded-sm border p-6 text-center">
                  <div className="bg-module-accent/10 text-module-accent mx-auto flex h-12 w-12 items-center justify-center rounded-full">
                    <Icon name="QrCode" size="md" />
                  </div>
                  <div>
                    <h3 className="text-text-primary text-sm font-bold tracking-wider uppercase">
                      Sem QR Token Atribuído
                    </h3>
                    <p className="text-text-secondary mt-1 text-xs">
                      Este posto ainda não possui um token de QR Code gerado para leitura física.
                    </p>
                  </div>
                  {canManage && (
                    <Button
                      variant="primary"
                      size="sm"
                      iconLeft="RefreshCw"
                      onClick={handleRegenerateQr}
                      isLoading={isSubmitting}
                    >
                      Gerar QR Code Agora
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[280px_1fr]">
                  {/* Physical Sticker Card Preview */}
                  <div className="mx-auto flex w-full max-w-[280px] flex-col items-center">
                    <div className="text-text-secondary mb-2 flex items-center gap-1.5 self-start text-[11px] font-bold tracking-wider uppercase">
                      <Icon name="Eye" size="xs" />
                      <span>Pré-visualização da Etiqueta Física</span>
                    </div>

                    <div className="flex w-full flex-col items-center rounded-lg border-2 border-dashed border-zinc-300 bg-white p-5 text-center text-zinc-900 shadow-lg">
                      <div className="mb-3 flex w-full items-center justify-between border-b border-zinc-200 pb-2">
                        <span className="font-mono text-xs font-black tracking-wider text-zinc-900">
                          42 LUANDA
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500 uppercase">
                          CheckCadete
                        </span>
                      </div>

                      <div className="my-1 flex min-h-[190px] w-full items-center justify-center rounded border border-zinc-100 bg-white p-2 shadow-inner">
                        {isQrGenerating ? (
                          <div className="flex flex-col items-center gap-2 p-6">
                            <Icon name="Loader2" size="md" className="animate-spin text-zinc-600" />
                            <span className="font-mono text-[11px] text-zinc-500">
                              A gerar imagem...
                            </span>
                          </div>
                        ) : !qrPayload ? (
                          <div className="flex flex-col items-center gap-2 p-6 text-center">
                            <Icon name="QrCode" size="md" className="text-zinc-300" />
                            <span className="font-mono text-[11px] text-zinc-500">
                              QR Code indisponível (falta APP_FRONTEND_URL na API)
                            </span>
                          </div>
                        ) : qrImageDataUrl ? (
                          <img
                            src={qrImageDataUrl}
                            alt={`QR Code para ${data.host}`}
                            className="mx-auto h-44 w-44 object-contain"
                          />
                        ) : (
                          <div className="p-6 text-xs text-red-500">Erro ao gerar imagem QR</div>
                        )}
                      </div>

                      <div className="mt-3">
                        <div className="font-mono text-lg font-black tracking-tight text-zinc-950 uppercase">
                          {data.host}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-zinc-600">
                          {data.cluster?.name || "Cluster"}
                          {data.row != null && data.seat != null ? ` • F${data.row} L${data.seat}` : ""}
                        </div>
                        <div className="mt-2 font-mono text-[9px] tracking-wide text-zinc-400">
                          Aponte a câmara do CheckCadete App
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Options & Details */}
                  <div className="w-full min-w-0 space-y-4">
                    <div className="bg-module-card border-border space-y-3 rounded-sm border p-4">
                      <h4 className="text-text-primary flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
                        <Icon name="Printer" size="xs" className="text-module-accent" />
                        <span>Acções da Etiqueta</span>
                      </h4>
                      <p className="text-text-secondary text-xs leading-relaxed">
                        Imprima ou descarregue a etiqueta para colar no monitor deste posto. Os
                        cadetes podem ler este código usando a câmara do telemóvel no CheckCadete.
                      </p>

                      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                        <Button
                          variant="primary"
                          size="sm"
                          iconLeft="Printer"
                          onClick={handlePrintQr}
                          disabled={!qrPayload || !qrImageDataUrl || isQrGenerating}
                          className="w-full justify-center"
                        >
                          Imprimir Etiqueta
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          iconLeft="Download"
                          onClick={handleDownloadQr}
                          disabled={!qrPayload || !qrImageDataUrl || isQrGenerating}
                          className="w-full justify-center"
                        >
                          Descarregar PNG
                        </Button>
                      </div>
                    </div>

                    <div className="bg-module-card border-border space-y-3 rounded-sm border p-4 text-xs">
                      <h4 className="text-text-primary flex items-center gap-2 font-bold tracking-wider uppercase">
                        <Icon name="Link2" size="xs" className="text-module-accent" />
                        <span>Link Direto & Token</span>
                      </h4>

                      <div>
                        <span className="text-text-secondary mb-1 block text-[11px]">
                          URL Codificado no QR:
                        </span>
                        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                          <input
                            type="text"
                            readOnly
                            value={qrPayload || ""}
                            placeholder="Sem URL (configure APP_FRONTEND_URL na API)"
                            className="bg-background border-border text-text-primary min-w-0 flex-1 truncate rounded-sm border px-2.5 py-1.5 font-mono text-[11px] focus:outline-none"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            iconLeft={isCopied ? "Check" : "Copy"}
                            onClick={handleCopyUrl}
                            disabled={!qrPayload}
                            className="shrink-0"
                          >
                            {isCopied ? "Copiado" : "Copiar"}
                          </Button>
                        </div>
                      </div>

                      <div className="border-border/40 border-t pt-2">
                        <div className="flex flex-col justify-between gap-1 text-[11px] sm:flex-row sm:items-center">
                          <span className="text-text-secondary shrink-0">Token Seguro:</span>
                          <span className="text-text-primary text-left font-mono font-semibold break-all sm:text-right">
                            {currentToken}
                          </span>
                        </div>
                      </div>

                      {canManage && (
                      <div className="border-border/40 flex flex-col items-start justify-between gap-2 border-t pt-2 sm:flex-row sm:items-center">
                        <div className="text-text-secondary text-[11px]">
                          Perdeu a etiqueta antiga ou o token foi comprometido?
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          iconLeft="RefreshCw"
                          onClick={handleRegenerateQr}
                          isLoading={isSubmitting}
                          className="shrink-0 self-end text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 sm:self-auto"
                        >
                          Regenerar
                        </Button>
                      </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "sessoes" && (
            <div className="max-h-60 space-y-2 overflow-auto">
              {sessions.length === 0 ? (
                <p className="text-text-secondary py-4 text-center text-xs">
                  Nenhuma sessão recente encontrada.
                </p>
              ) : (
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="border-border text-text-secondary border-b text-[10px] uppercase">
                      <th className="py-1">Cadete</th>
                      <th className="py-1">Início</th>
                      <th className="py-1">Fim</th>
                      <th className="py-1">Duração</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={s.id} className="border-border/20 border-b">
                        <td className="text-module-accent py-2 font-bold">@{s.login}</td>
                        <td className="text-text-secondary py-2">{formatDateTime(s.beginAt)}</td>
                        <td className="text-text-secondary py-2">
                          {s.endAt ? (
                            <>
                              {formatDateTime(s.endAt)}
                              {s.endInferred && (
                                <span title="Fim estimado (a sessão deixou de aparecer na Intra)"> (est.)</span>
                              )}
                            </>
                          ) : (
                            <span className="font-bold text-emerald-400">Em curso</span>
                          )}
                        </td>
                        <td className="text-text-secondary py-2">
                          {s.durationMin != null ? `${s.durationMin} min` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "historico" && (
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {history.length === 0 ? (
                <p className="text-text-secondary py-4 text-center text-xs">
                  Sem histórico de tickets para este posto.
                </p>
              ) : (
                history.map((t) => (
                  <div
                    key={t.id}
                    className="bg-module-card border-border flex items-center justify-between gap-2 rounded-sm border p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-text-primary font-mono font-bold">#{t.number}</span>
                        <TicketStatusBadge status={t.status} />
                        <TicketCategoryBadge category={t.category} />
                        <span className="text-text-secondary text-[11px]">
                          {formatDateTime(t.createdAt)}
                        </span>
                      </div>
                      <p className="text-text-secondary mt-0.5 max-w-[32rem] truncate text-[11px]">
                        {t.description || "Sem descrição"}
                      </p>
                    </div>
                    {onOpenTicket && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          onClose();
                          onOpenTicket(t.id);
                        }}
                      >
                        Abrir
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
