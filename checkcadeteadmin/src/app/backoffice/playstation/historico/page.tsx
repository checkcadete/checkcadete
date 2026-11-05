"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { PlaystationHeader } from "@/components/playstation/PlaystationShared";
import { fetchAuditLog } from "@/lib/playstation/client";
import { AUDIT_ACTION_LABEL, errorMessage, formatLuanda } from "@/lib/playstation/format";
import type { PsAuditLog, PsPagination } from "@/lib/playstation/types";

const ENTITY_OPTIONS = [
  { value: "", label: "Todas as Entidades" },
  { value: "PsReservation", label: "Reservas (PsReservation)" },
  { value: "PsSanction", label: "Medidas Disciplinares (PsSanction)" },
  { value: "PsIncident", label: "Incidentes (PsIncident)" },
  { value: "PsReport", label: "Denúncias (PsReport)" },
  { value: "PsConsole", label: "Consolas (PsConsole)" },
  { value: "PsGame", label: "Jogos (PsGame)" },
  { value: "PsBlackout", label: "Períodos Bloqueados (PsBlackout)" },
  { value: "PsEligibilityOverride", label: "Excepções (PsEligibilityOverride)" },
  { value: "PsSettings", label: "Configuração (PsSettings)" },
];

export default function HistoricoAuditPage() {
  // useSearchParams obriga a um Suspense para a página poder ser pré-renderizada.
  return (
    <Suspense fallback={null}>
      <HistoricoAuditContent />
    </Suspense>
  );
}

function HistoricoAuditContent() {
  const searchParams = useSearchParams();
  const initialEntity = searchParams.get("entityType") || "";
  const initialEntityId = searchParams.get("entityId") || "";

  const [entityType, setEntityType] = useState(initialEntity);
  const [entityId, setEntityId] = useState(initialEntityId);
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState<PsAuditLog[]>([]);
  const [pagination, setPagination] = useState<PsPagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal para ver JSON de detalhe
  const [activeLogDetail, setActiveLogDetail] = useState<PsAuditLog | null>(null);

  const loadAudit = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchAuditLog({
        entityType: entityType || undefined,
        entityId: entityId.trim() || undefined,
        page,
        perPage: 25,
      });
      setLogs(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar registos de auditoria."));
    } finally {
      setIsLoading(false);
    }
  }, [entityType, entityId, page]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadAudit();
    });
    return () => {
      cancelled = true;
    };
  }, [loadAudit]);

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Histórico & Auditoria"
        description="Registo cronológico de todas as acções executadas pelo staff e eventos automáticos do sistema."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAudit()}
            isLoading={isLoading}
            iconLeft="RefreshCw"
          >
            Actualizar
          </Button>
        }
      />

      {/* Filtros */}
      <Card className="border-border bg-surface border p-4">
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div>
            <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
              Tipo de Entidade
            </label>
            <select
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
            >
              {ENTITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
              ID da Entidade (Opcional)
            </label>
            <input
              type="text"
              value={entityId}
              onChange={(e) => {
                setEntityId(e.target.value);
                setPage(1);
              }}
              placeholder="Ex.: cm..."
              className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <div className="flex items-end">
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              onClick={() => {
                setEntityType("");
                setEntityId("");
                setPage(1);
              }}
              iconLeft="RotateCcw"
            >
              Limpar Filtros
            </Button>
          </div>
        </div>
      </Card>

      {/* Erro */}
      {error && (
        <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-4 text-xs font-semibold text-red-500">
          <Icon name="AlertCircle" size="sm" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabela de Auditoria */}
      <div className="border-border bg-surface overflow-x-auto border shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-border border-b-2 bg-[#0F274A] text-white">
              <th className="px-4 py-3 font-black tracking-wider uppercase">Data / Hora</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Autor da Acção</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Acção</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Entidade</th>
              <th className="px-4 py-3 text-right font-black tracking-wider uppercase">Detalhes</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="text-text-muted py-12 text-center">
                  <Icon
                    name="Loader2"
                    size="md"
                    className="mr-2 inline-block animate-spin text-[#2E75FF]"
                  />
                  A carregar registos de auditoria...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-text-muted py-12 text-center">
                  Nenhum registo de auditoria encontrado.
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                const isSystem = log.actorId === null;
                const actionLabel = AUDIT_ACTION_LABEL[log.action] || log.action;
                return (
                  <tr key={log.id} className="hover:bg-secondary/40 transition-colors">
                    <td className="text-text-muted px-4 py-3.5 font-mono whitespace-nowrap">
                      {formatLuanda(log.createdAt)}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {isSystem ? (
                        <span className="text-text-muted bg-secondary border-border border px-2 py-0.5 font-bold">
                          Sistema
                        </span>
                      ) : !log.actor ? (
                        <span className="text-text-muted">—</span>
                      ) : (
                        <div>
                          <span className="text-text-primary block font-bold uppercase">
                            {log.actor.displayName || log.actor.login}
                          </span>
                          <span className="text-text-muted font-mono text-[10px]">
                            @{log.actor.login}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="text-text-primary px-4 py-3.5 font-bold whitespace-nowrap">
                      {actionLabel}
                    </td>

                    <td className="text-text-secondary px-4 py-3.5 font-mono text-[11px] whitespace-nowrap">
                      <span className="font-bold text-[#2E75FF]">{log.entityType}</span>
                      {log.entityId && (
                        <span className="text-text-muted block text-[10px]">{log.entityId}</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setActiveLogDetail(log)}
                        iconLeft="Eye"
                      >
                        Ver Dados
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginação */}
      {pagination && pagination.totalPages > 1 && (
        <div className="text-text-muted flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
          <div>
            A mostrar página <strong>{pagination.page}</strong> de{" "}
            <strong>{pagination.totalPages}</strong> (total: {pagination.total})
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!pagination.hasPreviousPage}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              iconLeft="ChevronLeft"
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!pagination.hasNextPage}
              onClick={() => setPage((p) => p + 1)}
              iconRight="ChevronRight"
            >
              Seguinte
            </Button>
          </div>
        </div>
      )}

      {/* Modal Detalhes do Log */}
      <Modal
        isOpen={Boolean(activeLogDetail)}
        onClose={() => setActiveLogDetail(null)}
        title="Registo de Auditoria"
        description={
          activeLogDetail
            ? `Acção: ${AUDIT_ACTION_LABEL[activeLogDetail.action] || activeLogDetail.action} · ${formatLuanda(activeLogDetail.createdAt)}`
            : ""
        }
      >
        {activeLogDetail && (
          <div className="space-y-4 p-4 text-xs sm:p-6">
            <div className="bg-surface border-border grid grid-cols-2 gap-3 border p-3">
              <div>
                <span className="text-text-muted block text-[10px] font-bold uppercase">Autor</span>
                <span className="text-text-primary font-bold">
                  {activeLogDetail.actorId
                    ? activeLogDetail.actor
                      ? `@${activeLogDetail.actor.login}`
                      : "—"
                    : "Sistema (Automático)"}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[10px] font-bold uppercase">
                  Entidade
                </span>
                <span className="text-text-primary font-bold break-all">
                  {activeLogDetail.entityType} ({activeLogDetail.entityId || "N/A"})
                </span>
              </div>
            </div>

            <div>
              <span className="text-text-muted mb-1 block text-[10px] font-bold uppercase">
                Payload / Dados Registados
              </span>
              <pre className="bg-secondary/40 border-border text-text-primary max-h-60 overflow-x-auto border p-3 font-mono text-[11px] whitespace-pre-wrap">
                {activeLogDetail.data
                  ? JSON.stringify(activeLogDetail.data, null, 2)
                  : "Sem dados adicionais"}
              </pre>
            </div>

            <div className="border-border flex justify-end border-t pt-2">
              <Button variant="ghost" size="sm" onClick={() => setActiveLogDetail(null)}>
                Fechar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
