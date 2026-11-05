"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { WsCluster } from "@/lib/workstations/types";
import { fetchWorkstations } from "@/lib/workstations/client";
import { generateWorkstationsQrPdf, type QrPdfLayout } from "@/lib/workstations/exportQrPdf";
import { QrUrlMissingWarning } from "./WorkstationsShared";

interface ExportQrCodesModalProps {
  isOpen: boolean;
  onClose: () => void;
  clusters: WsCluster[];
}

export function ExportQrCodesModal({ isOpen, onClose, clusters }: ExportQrCodesModalProps) {
  const [selectedClusterId, setSelectedClusterId] = useState<string>("ALL");
  const [layout, setLayout] = useState<QrPdfLayout>("standard12");
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number; host: string } | null>(
    null,
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // A API devolve qrUrl: null quando falta APP_FRONTEND_URL: não deixar gerar etiquetas inválidas
  const [qrUrlMissing, setQrUrlMissing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetchWorkstations({ page: 1, perPage: 1 })
      .then((res) => {
        const sample = res.data[0];
        if (!cancelled) setQrUrlMissing(!!sample && !sample.qrUrl);
      })
      .catch(() => {
        // Sem amostra: a geração do PDF volta a verificar e mostra o erro
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleExport = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setProgress(null);

    try {
      const selectedCluster = clusters.find((c) => c.id === selectedClusterId);
      const clusterName =
        selectedClusterId === "ALL" ? "Todos os Clusters" : selectedCluster?.name || "Cluster";

      const result = await generateWorkstationsQrPdf({
        clusterId: selectedClusterId,
        clusterName,
        layout,
        onProgress: (current, total, host) => {
          setProgress({ current, total, host });
        },
      });

      setStatusMessage(
        `PDF gerado com sucesso! ${result.total} postos organizados em ${result.pages} ${
          result.pages === 1 ? "página" : "páginas"
        } A4.`,
      );
    } catch (err: any) {
      console.error("Failed to generate QR PDF:", err);
      setErrorMessage(err?.message || "Erro ao gerar o documento PDF.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleClose = () => {
    if (isGenerating) return; // Prevent closing mid-generation
    setStatusMessage(null);
    setErrorMessage(null);
    setProgress(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="md"
      className="w-full sm:max-w-[34rem]"
      title="Exportar Etiquetas QR dos Postos (PDF)"
      description="Gere um documento A4 optimizado com corte facilitado para imprimir e colar nos monitores."
    >
      <div className="text-text-primary space-y-5 text-xs">
        {qrUrlMissing && <QrUrlMissingWarning />}

        {/* Error alert */}
        {errorMessage && (
          <div className="flex items-start gap-2 rounded-sm border border-red-500/30 bg-red-500/10 p-3 text-red-400">
            <Icon name="AlertCircle" size="sm" className="mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Success alert */}
        {statusMessage && (
          <div className="flex items-start gap-2 rounded-sm border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-400">
            <Icon name="CheckCircle" size="sm" className="mt-0.5 shrink-0" />
            <span className="font-bold">{statusMessage}</span>
          </div>
        )}

        {/* Cluster Selection */}
        <div className="space-y-1.5">
          <label className="text-text-secondary block text-[11px] font-bold tracking-wider uppercase">
            Seleccionar Cluster:
          </label>
          <select
            value={selectedClusterId}
            disabled={isGenerating}
            onChange={(e) => setSelectedClusterId(e.target.value)}
            className="bg-background border-border text-text-primary focus:border-module-accent w-full rounded-sm border px-3 py-2 text-xs focus:outline-none disabled:opacity-50"
          >
            <option value="ALL">Todos os Clusters (Campus Completo)</option>
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.location ? `(${c.location})` : ""}
              </option>
            ))}
          </select>
        </div>

        {/* Layout Density Selection */}
        <div className="space-y-2">
          <label className="text-text-secondary block text-[11px] font-bold tracking-wider uppercase">
            Formato da Folha A4:
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Standard 12 */}
            <div
              onClick={() => !isGenerating && setLayout("standard12")}
              className={`cursor-pointer rounded-sm border p-3 transition-all ${
                layout === "standard12"
                  ? "bg-module-accent/10 border-module-accent ring-module-accent/30 ring-1"
                  : "bg-module-card border-border hover:border-module-accent/40"
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="text-text-primary font-bold">12 por Folha (3×4)</span>
                {layout === "standard12" && (
                  <span className="text-module-accent font-mono text-[10px] font-bold">
                    ✓ Seleccionado
                  </span>
                )}
              </div>
              <p className="text-text-secondary text-[11px] leading-relaxed">
                Tamanho 58×63mm com QR Code grande (34mm). Ideal para colar nos monitores e ler a
                distância.
              </p>
              <span className="mt-2 inline-block rounded-xs bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                Recomendado
              </span>
            </div>

            {/* Compact 18 */}
            <div
              onClick={() => !isGenerating && setLayout("compact18")}
              className={`cursor-pointer rounded-sm border p-3 transition-all ${
                layout === "compact18"
                  ? "bg-module-accent/10 border-module-accent ring-module-accent/30 ring-1"
                  : "bg-module-card border-border hover:border-module-accent/40"
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="text-text-primary font-bold">18 por Folha (3×6)</span>
                {layout === "compact18" && (
                  <span className="text-module-accent font-mono text-[10px] font-bold">
                    ✓ Seleccionado
                  </span>
                )}
              </div>
              <p className="text-text-secondary text-[11px] leading-relaxed">
                Tamanho 58×42mm com QR Code compacto (23mm). Mais económico para imprimir em massa.
              </p>
              <span className="bg-module-mid/20 text-module-accent mt-2 inline-block rounded-xs px-1.5 py-0.5 text-[10px] font-bold">
                Económico
              </span>
            </div>
          </div>
        </div>

        {/* Features Preview Box */}
        <div className="bg-module-card/60 border-border/60 space-y-2 rounded-sm border p-3.5">
          <span className="text-text-primary block text-[11px] font-bold tracking-wider uppercase">
            O que inclui cada etiqueta:
          </span>
          <ul className="text-text-secondary list-inside list-disc space-y-1 text-[11px]">
            <li>Logótipo oficial da 42 Luanda no centro do QR Code</li>
            <li>Linhas tracejadas de corte para destacar facilmente com tesoura ou guilhotina</li>
            <li>
              Nome do posto em fonte monospace legível (ex:{" "}
              <strong className="text-text-primary">C1R1P1</strong>)
            </li>
            <li>Identificação do Cluster, Fila e Lugar correspondente</li>
          </ul>
        </div>

        {/* Progress Bar during generation */}
        {isGenerating && (
          <div className="border-border/40 space-y-2 border-t pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-secondary flex items-center gap-2">
                <Icon name="Loader2" size="xs" className="text-module-accent animate-spin" />
                <span>
                  {progress
                    ? `A gerar QR Code: ${progress.current} de ${progress.total} (${progress.host})...`
                    : "A carregar lista de postos..."}
                </span>
              </span>
              {progress && (
                <span className="text-module-accent font-mono font-bold">
                  {Math.round((progress.current / progress.total) * 100)}%
                </span>
              )}
            </div>

            <div className="bg-background border-border h-2 w-full overflow-hidden rounded-full border">
              <div
                className="bg-module-accent h-full transition-all duration-200"
                style={{
                  width: `${progress ? (progress.current / progress.total) * 100 : 15}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="border-border flex items-center justify-end gap-2 border-t pt-2">
          <Button size="sm" variant="outline" onClick={handleClose} disabled={isGenerating}>
            {statusMessage ? "Fechar" : "Cancelar"}
          </Button>
          <Button
            size="sm"
            variant="primary"
            iconLeft="Download"
            onClick={handleExport}
            isLoading={isGenerating}
            disabled={qrUrlMissing}
          >
            {isGenerating ? "A gerar PDF..." : "Descarregar PDF"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
