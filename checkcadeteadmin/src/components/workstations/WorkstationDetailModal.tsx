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
} from "@/lib/workstations/client";
import type { WsTicket, WsWorkstation } from "@/lib/workstations/types";
import {
  HealthBadge,
  TicketImpactBadge,
  TicketStatusBadge,
  formatDateTime,
} from "./WorkstationsShared";

interface WorkstationDetailModalProps {
  workstationId: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onOpenTicket?: (ticketId: string) => void;
}

export function WorkstationDetailModal({
  workstationId,
  onClose,
  onRefresh,
  onOpenTicket,
}: WorkstationDetailModalProps) {
  const [data, setData] = useState<WsWorkstation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"detalhes" | "sessoes" | "historico" | "qrcode">(
    "detalhes",
  );
  const [sessions, setSessions] = useState<
    Array<{ id: string; host: string; login: string; beginAt: string; endAt?: string | null }>
  >([]);
  const [history, setHistory] = useState<WsTicket[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [maintenanceNote, setMaintenanceNote] = useState("");
  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false);
  const [qrCodeData, setQrCodeData] = useState<{ qrToken: string; qrUrl: string | null } | null>(
    null,
  );
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!workstationId) {
      setData(null);
      setQrCodeData(null);
      setActiveTab("detalhes");
      return;
    }
    setIsLoading(true);
    fetchWorkstation(workstationId)
      .then((res) => {
        setData(res);
        setMaintenanceNote(res.maintenanceNote || "");
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  }, [workstationId]);

  useEffect(() => {
    if (!workstationId) return;
    if (activeTab === "sessoes") {
      fetchWorkstationSessions(workstationId, { page: 1, perPage: 15 })
        .then((res) => setSessions(res.data))
        .catch(console.error);
    } else if (activeTab === "historico") {
      fetchWorkstationHistory(workstationId, { page: 1, perPage: 15 })
        .then((res) => setHistory(res.data))
        .catch(console.error);
    }
  }, [workstationId, activeTab]);

  const handleToggleMaintenance = async () => {
    if (!data) return;
    setIsSubmitting(true);
    try {
      const nextState = !data.inMaintenance;
      const updated = await setWorkstationMaintenance(data.id, {
        inMaintenance: nextState,
        note: nextState ? maintenanceNote : undefined,
      });
      setData(updated);
      setShowMaintenanceForm(false);
      onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDismissSuspect = async () => {
    if (!data) return;
    setIsSubmitting(true);
    try {
      const updated = await dismissSuspect(data.id);
      setData(updated);
      onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentToken = qrCodeData?.qrToken || data?.qrToken;
  const qrPayload =
    qrCodeData?.qrUrl ||
    data?.qrUrl ||
    (currentToken
      ? `${typeof window !== "undefined" ? window.location.origin.replace(":3002", ":3001") : ""}/postos/${currentToken}`
      : null);

  const { dataUrl: qrImageDataUrl, isLoading: isQrGenerating } = useQrCodeImage(qrPayload, {
    size: 320,
    logoScale: 0.22,
  });

  const handleRegenerateQr = async () => {
    if (!data) return;
    setIsSubmitting(true);
    try {
      const res = await regenerateWorkstationQr(data.id);
      setQrCodeData(res);
      setData((prev) => (prev ? { ...prev, qrToken: res.qrToken, qrUrl: res.qrUrl } : null));
      setActiveTab("qrcode");
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadQr = () => {
    if (!qrImageDataUrl || !data) return;
    const a = document.createElement("a");
    a.href = qrImageDataUrl;
    a.download = `qrcode-${data.host}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrintQr = () => {
    if (!qrImageDataUrl || !data) return;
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
            <div class="info">${data.cluster?.name || "Cluster"} ${data.row ? `• Fila ${data.row} / Lugar ${data.seat}` : ""}</div>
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
      {isLoading || !data ? (
        <div className="flex justify-center p-8">
          <Icon name="Loader2" size="lg" className="text-module-accent animate-spin" />
        </div>
      ) : (
        <div className="space-y-6">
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
                    SUSPEITO ({data.suspectReason})
                  </Badge>
                )}
              </div>
              <p className="text-text-secondary mt-1 text-xs">
                Cluster:{" "}
                <strong className="text-text-primary">{data.cluster?.name || "Sem Cluster"}</strong>
                {data.row && data.seat && ` • Fila ${data.row}, Lugar ${data.seat}`}
                {data.assetTag && ` • Inventário: ${data.assetTag}`}
              </p>
            </div>

            {/* Occupancy pill */}
            <div className="text-right">
              {data.occupancy?.occupied ? (
                <div className="rounded-sm border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs">
                  <span className="font-bold text-emerald-400">
                    Ocupado por @{data.occupancy.login}
                  </span>
                  <div className="text-text-secondary text-[10px]">
                    Desde {formatDateTime(data.occupancy.since)}
                  </div>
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
            <Button
              variant={data.inMaintenance ? "primary" : "secondary"}
              size="sm"
              iconLeft="Wrench"
              onClick={() => setShowMaintenanceForm(!showMaintenanceForm)}
            >
              {data.inMaintenance ? "Retirar de Manutenção" : "Colocar em Manutenção"}
            </Button>

            <Button
              variant={activeTab === "qrcode" ? "primary" : "outline"}
              size="sm"
              iconLeft="QrCode"
              onClick={() => setActiveTab("qrcode")}
            >
              Etiqueta QR Code
            </Button>

            {data.suspect && (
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

          {/* QR Code regenerated banner */}
          {qrCodeData && (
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
              Problemas Activos ({data.issues?.length || 0})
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
              {!data.issues || data.issues.length === 0 ? (
                <p className="text-text-secondary py-4 text-center text-xs">
                  Nenhum problema activo reportado neste posto.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="bg-module-card border-border flex items-center justify-between gap-2 rounded-sm border p-3 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <TicketStatusBadge status={issue.status} />
                          <TicketImpactBadge impact={issue.impact} />
                          <span className="text-text-primary font-bold uppercase">
                            {issue.category} {issue.subcategory ? `• ${issue.subcategory}` : ""}
                          </span>
                        </div>
                        <div className="text-text-secondary text-[11px]">
                          Reportado em {formatDateTime(issue.createdAt)} •{" "}
                          {issue._count?.confirmations || 0} confirmações (+1)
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
                  <Button
                    variant="primary"
                    size="sm"
                    iconLeft="RefreshCw"
                    onClick={handleRegenerateQr}
                    isLoading={isSubmitting}
                  >
                    Gerar QR Code Agora
                  </Button>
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
                          {data.row && data.seat ? ` • F${data.row} L${data.seat}` : ""}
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
                          disabled={!qrImageDataUrl || isQrGenerating}
                          className="w-full justify-center"
                        >
                          Imprimir Etiqueta
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          iconLeft="Download"
                          onClick={handleDownloadQr}
                          disabled={!qrImageDataUrl || isQrGenerating}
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
                            className="bg-background border-border text-text-primary min-w-0 flex-1 truncate rounded-sm border px-2.5 py-1.5 font-mono text-[11px] focus:outline-none"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            iconLeft={isCopied ? "Check" : "Copy"}
                            onClick={handleCopyUrl}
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
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={s.id} className="border-border/20 border-b">
                        <td className="text-module-accent py-2 font-bold">@{s.login}</td>
                        <td className="text-text-secondary py-2">{formatDateTime(s.beginAt)}</td>
                        <td className="text-text-secondary py-2">
                          {s.endAt ? (
                            formatDateTime(s.endAt)
                          ) : (
                            <span className="font-bold text-emerald-400">Em curso</span>
                          )}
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
                        <span className="text-text-primary font-bold">{t.category}</span>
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
