"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import {
  bulkCreateWorkstations,
  createWorkstation,
  fetchWorkstations,
} from "@/lib/workstations/client";
import type { PaginatedResult, WsCluster, WsWorkstation } from "@/lib/workstations/types";
import { HealthBadge, errorMessage, useCanManageWorkstations } from "./WorkstationsShared";

// Limite da API (POST workstations/bulk)
const BULK_MAX = 300;

interface WorkstationsInventoryTabProps {
  clusters: WsCluster[];
  onSelectWorkstation: (workstationId: string) => void;
  onOpenDiscoveredModal: () => void;
  onOpenExportQrModal?: () => void;
  /** Depois de criar postos (as contagens dos clusters mudam) */
  onRefresh?: () => void;
  refreshKey?: number;
  /** Filtro inicial de postos suspeitos (ex.: link de uma notificação com ?suspect=true). */
  initialSuspectFilter?: "ALL" | "true" | "false";
}

export function WorkstationsInventoryTab({
  clusters,
  onSelectWorkstation,
  onOpenDiscoveredModal,
  onOpenExportQrModal,
  onRefresh,
  refreshKey,
  initialSuspectFilter = "ALL",
}: WorkstationsInventoryTabProps) {
  const canManage = useCanManageWorkstations();
  const [toast, setToast] = useState<{ title: string; variant: "success" | "error" } | null>(
    null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [result, setResult] = useState<PaginatedResult<WsWorkstation>>({
    success: true,
    data: [],
    pagination: {
      page: 1,
      perPage: 25,
      total: 0,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  });
  const [isLoading, setIsLoading] = useState(false);
  const [clusterFilter, setClusterFilter] = useState<string>("ALL");
  const [healthFilter, setHealthFilter] = useState<string>("ALL");
  const [suspectFilter, setSuspectFilter] = useState<"ALL" | "true" | "false">(initialSuspectFilter);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Modal forms
  const [showCreateSingle, setShowCreateSingle] = useState(false);
  const [showCreateBulk, setShowCreateBulk] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Single create form state
  const [singleClusterId, setSingleClusterId] = useState("");
  const [singleHost, setSingleHost] = useState("");
  const [singleLabel, setSingleLabel] = useState("");
  const [singleRow, setSingleRow] = useState("");
  const [singleSeat, setSingleSeat] = useState("");
  const [singleAssetTag, setSingleAssetTag] = useState("");

  // Bulk create form state
  const [bulkClusterId, setBulkClusterId] = useState("");
  const [bulkPrefix, setBulkPrefix] = useState("");
  const [bulkRows, setBulkRows] = useState(2);
  const [bulkSeatsPerRow, setBulkSeatsPerRow] = useState(9);

  const loadWorkstations = () => {
    setIsLoading(true);
    fetchWorkstations({
      clusterId: clusterFilter !== "ALL" ? clusterFilter : undefined,
      health: healthFilter !== "ALL" ? healthFilter : undefined,
      suspect: suspectFilter !== "ALL" ? suspectFilter : undefined,
      search: search.trim() || undefined,
      page,
      perPage: 25,
    })
      .then((res) => {
        setResult(res);
        setLoadError(null);
      })
      .catch((err) => setLoadError(errorMessage(err, "Erro ao carregar os postos.")))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadWorkstations();
  }, [clusterFilter, healthFilter, suspectFilter, search, page, refreshKey]);

  useEffect(() => {
    if (clusters.length > 0 && !singleClusterId) {
      setSingleClusterId(clusters[0].id);
      setBulkClusterId(clusters[0].id);
      setBulkPrefix(clusters[0].hostPrefix || "c1");
    }
  }, [clusters]);

  const handleCreateSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleHost.trim() || !singleClusterId) return;
    setIsSubmitting(true);
    try {
      const res = await createWorkstation({
        clusterId: singleClusterId,
        host: singleHost.trim().toLowerCase(),
        label: singleLabel.trim() || undefined,
        row: singleRow ? Number(singleRow) : undefined,
        seat: singleSeat ? Number(singleSeat) : undefined,
        assetTag: singleAssetTag.trim() || undefined,
      });
      setShowCreateSingle(false);
      setSingleHost("");
      setSingleLabel("");
      setSingleRow("");
      setSingleSeat("");
      setSingleAssetTag("");
      setToast({ title: res.message || "Posto criado.", variant: "success" });
      loadWorkstations();
      onRefresh?.();
    } catch (err) {
      setToast({ title: errorMessage(err, "Erro ao criar o posto."), variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkClusterId || !bulkPrefix.trim()) return;
    if (bulkRows < 1 || bulkSeatsPerRow < 1 || bulkRows * bulkSeatsPerRow > BULK_MAX) {
      setToast({
        title: `Indique entre 1 e ${BULK_MAX} postos de cada vez (filas × lugares).`,
        variant: "error",
      });
      return;
    }
    setIsSubmitting(true);
    try {
      // Sem nome (label): o host já identifica o posto e a fila/lugar vão em row/seat,
      // como na importação dos hosts da Intra. Um nome só serve quando é diferente do host.
      const workstations = [];
      for (let r = 1; r <= bulkRows; r++) {
        for (let s = 1; s <= bulkSeatsPerRow; s++) {
          workstations.push({
            host: `${bulkPrefix.trim().toLowerCase()}r${r}s${s}`,
            row: r,
            seat: s,
          });
        }
      }
      const res = await bulkCreateWorkstations({
        clusterId: bulkClusterId,
        workstations,
      });
      setShowCreateBulk(false);
      setToast({
        title: res.message || `${res.data.created} posto(s) criado(s).`,
        variant: "success",
      });
      loadWorkstations();
      onRefresh?.();
    } catch (err) {
      setToast({ title: errorMessage(err, "Erro ao criar os postos."), variant: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const workstations = result?.data || [];
  const pagination = result?.pagination;

  return (
    <div className="space-y-6">
      {toast && <Toast title={toast.title} variant={toast.variant} onClose={() => setToast(null)} />}

      {/* Action Toolbar */}
      <Card className="bg-module-card border-border flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Cluster filter */}
          <select
            value={clusterFilter}
            onChange={(e) => {
              setClusterFilter(e.target.value);
              setPage(1);
            }}
            className="bg-background border-border text-text-primary rounded-sm border px-3 py-1.5 text-xs"
          >
            <option value="ALL">Todos os Clusters</option>
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Health filter */}
          <select
            value={healthFilter}
            onChange={(e) => {
              setHealthFilter(e.target.value);
              setPage(1);
            }}
            className="bg-background border-border text-text-primary rounded-sm border px-3 py-1.5 text-xs"
          >
            <option value="ALL">Todos os Estados</option>
            <option value="OK">Operacional (OK)</option>
            <option value="DEGRADED">Degradado</option>
            <option value="DOWN">Em Baixo</option>
            <option value="MAINTENANCE">Manutenção</option>
            <option value="RETIRED">Desactivado</option>
          </select>

          {/* Suspect filter */}
          <select
            value={suspectFilter}
            onChange={(e) => {
              setSuspectFilter(e.target.value as "ALL" | "true" | "false");
              setPage(1);
            }}
            className="bg-background border-border text-text-primary rounded-sm border px-3 py-1.5 text-xs"
          >
            <option value="ALL">Suspeitos e não suspeitos</option>
            <option value="true">Só suspeitos</option>
            <option value="false">Sem alerta de suspeito</option>
          </select>

          {/* Search */}
          <input
            type="text"
            placeholder="Procurar host, nome, inventário..."
            maxLength={40}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="bg-background border-border text-text-primary rounded-sm border px-3 py-1.5 text-xs"
          />
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {onOpenExportQrModal && (
            <Button size="sm" variant="outline" iconLeft="QrCode" onClick={onOpenExportQrModal}>
              Etiquetas QR (PDF)
            </Button>
          )}
          <Button size="sm" variant="outline" iconLeft="Globe" onClick={onOpenDiscoveredModal}>
            Descobertos Intra
          </Button>
          {canManage && (
            <>
              <Button
                size="sm"
                variant="secondary"
                iconLeft="Layers"
                onClick={() => setShowCreateBulk(true)}
              >
                Criar em Bloco
              </Button>
              <Button
                size="sm"
                variant="primary"
                iconLeft="Plus"
                onClick={() => setShowCreateSingle(true)}
              >
                Novo Posto
              </Button>
            </>
          )}
        </div>
      </Card>

      {/* Table */}
      {/* Sem spinner nas actualizações em tempo real: só enquanto ainda não há dados */}
      {isLoading && workstations.length === 0 ? (
        <div className="flex justify-center p-16">
          <Icon name="Loader2" size="xl" className="text-module-accent animate-spin" />
        </div>
      ) : loadError ? (
        <Card className="bg-module-card border-border p-16 text-center text-xs font-bold text-red-400">
          {loadError}
        </Card>
      ) : workstations.length === 0 ? (
        <Card className="text-text-secondary bg-module-card border-border p-16 text-center text-xs">
          Nenhum posto encontrado com os critérios fornecidos.
        </Card>
      ) : (
        <Card className="bg-module-card border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-border bg-module-card/80 text-text-secondary border-b font-mono text-[10px] tracking-wider uppercase">
                  <th className="p-3">Host</th>
                  <th className="p-3">Cluster</th>
                  <th className="p-3">Fila / Lugar</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3">Ocupação Actual</th>
                  <th className="p-3">Inventário</th>
                  <th className="p-3 text-right">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-border/20 divide-y font-mono">
                {workstations.map((w) => (
                  <tr key={w.id} className="hover:bg-module-card/50 transition-colors">
                    <td className="text-text-primary p-3 font-bold">
                      <div className="flex items-center gap-1.5">
                        <span>{w.host}</span>
                        {w.suspect && (
                          <span title="Alerta de suspeito" className="text-amber-500">
                            <Icon name="AlertTriangle" size="xs" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-text-secondary p-3 font-sans font-medium">
                      {w.cluster?.name || "—"}
                    </td>
                    <td className="text-text-secondary p-3">
                      {w.row != null && w.seat != null ? `Fila ${w.row}, Lugar ${w.seat}` : "—"}
                    </td>
                    <td className="p-3 font-sans">
                      <HealthBadge health={w.health} />
                    </td>
                    <td className="p-3">
                      {w.occupancy?.occupied ? (
                        <span className="text-turquoise font-bold">@{w.occupancy.login}</span>
                      ) : (
                        <span className="text-text-secondary/70">Livre</span>
                      )}
                    </td>
                    <td className="text-text-secondary p-3">{w.assetTag || "—"}</td>
                    <td className="space-x-1.5 p-3 text-right font-sans">
                      <Button size="sm" variant="outline" onClick={() => onSelectWorkstation(w.id)}>
                        Ver Detalhe
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="border-border text-text-secondary flex flex-wrap items-center justify-between gap-2 border-t p-3 text-xs">
              <span>
                A mostrar página {pagination.page} de {pagination.totalPages} ({pagination.total}{" "}
                postos)
              </span>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => setPage(page - 1)}
                >
                  Anterior
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage(page + 1)}
                >
                  Seguinte
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Modal: Single Workstation Form */}
      <Modal
        isOpen={showCreateSingle}
        onClose={() => setShowCreateSingle(false)}
        title="Registar Novo Posto"
      >
        <form onSubmit={handleCreateSingle} className="space-y-4 text-xs">
          <div>
            <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
              Cluster:
            </label>
            <select
              value={singleClusterId}
              onChange={(e) => setSingleClusterId(e.target.value)}
              className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
              required
            >
              {clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
              Host (Nome na Intra):
            </label>
            <input
              type="text"
              placeholder="Ex: c1r2s3"
              value={singleHost}
              onChange={(e) => setSingleHost(e.target.value)}
              className="bg-background border-border text-text-primary w-full rounded-sm border p-2 font-mono"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
                Fila:
              </label>
              <input
                type="number"
                min="1"
                placeholder="Ex: 2"
                value={singleRow}
                onChange={(e) => setSingleRow(e.target.value)}
                className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
              />
            </div>
            <div>
              <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
                Lugar:
              </label>
              <input
                type="number"
                min="1"
                placeholder="Ex: 5"
                value={singleSeat}
                onChange={(e) => setSingleSeat(e.target.value)}
                className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
              />
            </div>
          </div>

          <div>
            <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
              Etiqueta de Inventário (Asset Tag):
            </label>
            <input
              type="text"
              placeholder="Ex: INV-0042"
              value={singleAssetTag}
              onChange={(e) => setSingleAssetTag(e.target.value)}
              className="bg-background border-border text-text-primary w-full rounded-sm border p-2 font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={() => setShowCreateSingle(false)}
            >
              Cancelar
            </Button>
            <Button size="sm" variant="primary" type="submit" isLoading={isSubmitting}>
              Criar Posto
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Bulk Create Form */}
      <Modal
        isOpen={showCreateBulk}
        onClose={() => setShowCreateBulk(false)}
        title="Registar Postos em Bloco"
      >
        <form onSubmit={handleCreateBulk} className="space-y-4 text-xs">
          <p className="text-text-secondary">
            Gera automaticamente todos os postos de uma grelha no cluster seleccionado (ex: c1r1s1 a
            c1r2s9).
          </p>

          <div>
            <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
              Cluster:
            </label>
            <select
              value={bulkClusterId}
              onChange={(e) => {
                setBulkClusterId(e.target.value);
                const cl = clusters.find((c) => c.id === e.target.value);
                if (cl?.hostPrefix) setBulkPrefix(cl.hostPrefix);
              }}
              className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
              required
            >
              {clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
              Prefixo do Host (ex: c1, c2):
            </label>
            <input
              type="text"
              value={bulkPrefix}
              onChange={(e) => setBulkPrefix(e.target.value)}
              className="bg-background border-border text-text-primary w-full rounded-sm border p-2 font-mono"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
                Número de Filas:
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={bulkRows}
                onChange={(e) => setBulkRows(Number(e.target.value))}
                className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
                required
              />
            </div>
            <div>
              <label className="text-text-secondary mb-1 block text-[10px] font-bold uppercase">
                Lugares por Fila:
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={bulkSeatsPerRow}
                onChange={(e) => setBulkSeatsPerRow(Number(e.target.value))}
                className="bg-background border-border text-text-primary w-full rounded-sm border p-2"
                required
              />
            </div>
          </div>

          <div className="bg-module-card text-text-secondary rounded-sm p-3 font-mono text-[11px]">
            Serão gerados{" "}
            <strong className="text-module-accent">{bulkRows * bulkSeatsPerRow}</strong> postos:{" "}
            <span>
              {bulkPrefix}r1s1 ... {bulkPrefix}r{bulkRows}s{bulkSeatsPerRow}
            </span>
            . Os que já existem são ignorados (máx. {BULK_MAX} de cada vez).
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={() => setShowCreateBulk(false)}
            >
              Cancelar
            </Button>
            <Button size="sm" variant="primary" type="submit" isLoading={isSubmitting}>
              Gerar Postos
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
