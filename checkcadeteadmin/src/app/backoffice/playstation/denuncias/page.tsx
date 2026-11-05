"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Toast } from "@/components/ui/Toast";
import {
  defaultSanctionPeriod,
  PlaystationHeader,
  ReportStatusBadge,
  type SanctionPeriod,
  SanctionPeriodFields,
  sanctionPeriodToApi,
  usePsCanManage,
  usePsTimeZone,
} from "@/components/playstation/PlaystationShared";
import { createSanction, fetchReports, updateReport } from "@/lib/playstation/client";
import {
  errorMessage,
  formatLuanda,
  INVALID_LOGIN_MESSAGE,
  isValidLogin,
  REPORT_CATEGORY_LABEL,
} from "@/lib/playstation/format";
import type {
  PsPagination,
  PsReportStatus,
  PsSanctionSeverity,
  PsSanctionType,
  PsStaffReport,
} from "@/lib/playstation/types";

export default function DenunciasPage() {
  const canManage = usePsCanManage();
  const timeZone = usePsTimeZone();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [reports, setReports] = useState<PsStaffReport[]>([]);
  const [pagination, setPagination] = useState<PsPagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal de Detalhe e Resolução
  const [activeReport, setActiveReport] = useState<PsStaffReport | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  // Modal de Criar Medida Disciplinar a partir da Denúncia
  const [sanctionModalOpen, setSanctionModalOpen] = useState(false);
  const [sanctionLogin, setSanctionLogin] = useState("");
  const [sanctionType, setSanctionType] = useState<PsSanctionType>("ACCESS_SUSPENSION");
  const [sanctionSeverity, setSanctionSeverity] = useState<PsSanctionSeverity>("MINOR");
  const [sanctionReason, setSanctionReason] = useState("");
  const [sanctionArticle, setSanctionArticle] = useState("");
  const [sanctionPeriod, setSanctionPeriod] = useState<SanctionPeriod>(() =>
    defaultSanctionPeriod(),
  );
  const [sanctionCommission, setSanctionCommission] = useState(false);
  const [isSubmittingSanction, setIsSubmittingSanction] = useState(false);
  const [sanctionError, setSanctionError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchReports({
        status: statusFilter || undefined,
        page,
        perPage: 20,
      });
      setReports(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar lista de denúncias."));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadReports();
    });
    return () => {
      cancelled = true;
    };
  }, [loadReports]);

  const handleUpdateStatus = async (newStatus: PsReportStatus) => {
    if (!activeReport) return;
    if ((newStatus === "RESOLVED" || newStatus === "DISMISSED") && !resolutionNote.trim()) {
      setUpdateError(
        "É obrigatório preencher a nota de conclusão para resolver ou arquivar a denúncia.",
      );
      return;
    }

    setIsUpdatingStatus(true);
    setUpdateError(null);
    try {
      const res = await updateReport(activeReport.id, {
        status: newStatus,
        resolutionNote: resolutionNote.trim() || undefined,
      });
      setToastMessage({
        title: res.message || "Estado da denúncia actualizado.",
        variant: "success",
      });
      setActiveReport(null);
      setResolutionNote("");
      void loadReports();
    } catch (err) {
      setUpdateError(errorMessage(err, "Falha ao actualizar a denúncia."));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const openSanctionFromReport = (rep: PsStaffReport) => {
    const targetLogin = rep.reportedUser?.login || rep.reportedLogin || "";
    setSanctionLogin(targetLogin);
    setSanctionType("ACCESS_SUSPENSION");
    setSanctionSeverity("MINOR");
    setSanctionReason(
      `Na sequência da denúncia #${rep.id.slice(-6)}: ${rep.description.slice(0, 100)}`,
    );
    setSanctionArticle("Art. 8.º");
    setSanctionPeriod(defaultSanctionPeriod());
    setSanctionCommission(false);
    setSanctionError(null);
    setSanctionModalOpen(true);
  };

  const handleCreateSanction = async () => {
    if (!sanctionLogin.trim() || !sanctionReason.trim()) {
      setSanctionError("O login do cadete e o motivo são obrigatórios.");
      return;
    }
    if (!isValidLogin(sanctionLogin.trim())) {
      setSanctionError(INVALID_LOGIN_MESSAGE);
      return;
    }

    setIsSubmittingSanction(true);
    setSanctionError(null);
    try {
      const { startsAt, endsAt, error: periodError } = sanctionPeriodToApi(sanctionPeriod, timeZone);
      if (periodError) {
        setSanctionError(periodError);
        return;
      }

      const res = await createSanction({
        login: sanctionLogin.trim(),
        type: sanctionType,
        severity: sanctionSeverity,
        reason: sanctionReason.trim(),
        articleViolated: sanctionArticle.trim() || undefined,
        startsAt,
        endsAt,
        approvedByCommission: sanctionCommission,
        reportId: activeReport?.id,
      });

      setToastMessage({ title: res.message || "Medida registada.", variant: "success" });
      setSanctionModalOpen(false);
      void loadReports();
    } catch (err) {
      setSanctionError(errorMessage(err, "Falha ao registar medida disciplinar."));
    } finally {
      setIsSubmittingSanction(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Denúncias & Relatos (Art. 8.º)"
        description="Acompanhamento e resolução de denúncias submetidas por cadetes sobre o espaço PlayStation."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadReports()}
            isLoading={isLoading}
            iconLeft="RefreshCw"
          >
            Actualizar
          </Button>
        }
      />

      {/* Barra de Filtros */}
      <Card className="border-border bg-surface flex flex-col gap-3 border p-4 sm:flex-row">
        <div className="w-full sm:w-64">
          <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
            Filtrar por Estado
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
          >
            <option value="">Todos os Estados</option>
            <option value="OPEN">Recebidas (Abertas)</option>
            <option value="IN_REVIEW">Em Análise</option>
            <option value="RESOLVED">Resolvidas</option>
            <option value="DISMISSED">Arquivadas</option>
          </select>
        </div>
      </Card>

      {/* Erro */}
      {error && (
        <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-4 text-xs font-semibold text-red-500">
          <Icon name="AlertCircle" size="sm" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabela de Denúncias */}
      <div className="border-border bg-surface overflow-x-auto border shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-border border-b-2 bg-[#0F274A] text-white">
              <th className="px-4 py-3 font-black tracking-wider uppercase">Data</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Categoria</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Autor</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Denunciado</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Estado</th>
              <th className="px-4 py-3 text-right font-black tracking-wider uppercase">Acção</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="text-text-muted py-12 text-center">
                  <Icon
                    name="Loader2"
                    size="md"
                    className="mr-2 inline-block animate-spin text-[#2E75FF]"
                  />
                  A carregar denúncias...
                </td>
              </tr>
            ) : reports.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-text-muted py-12 text-center">
                  Nenhuma denúncia encontrada para os filtros actuais.
                </td>
              </tr>
            ) : (
              reports.map((r) => (
                <tr key={r.id} className="hover:bg-secondary/40 transition-colors">
                  <td className="text-text-muted px-4 py-3.5 font-mono whitespace-nowrap">
                    {formatLuanda(r.createdAt)}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="text-text-primary font-bold">
                      {REPORT_CATEGORY_LABEL[r.category] || r.category}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {r.isAnonymous ? (
                      <span className="text-text-muted font-bold italic">Anónima</span>
                    ) : (
                      <span className="text-text-primary font-bold">
                        {r.reporter
                          ? `${r.reporter.displayName || r.reporter.login} (@${r.reporter.login})`
                          : "—"}
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {r.reportedUser || r.reportedLogin ? (
                      <span className="font-mono font-bold text-[#2E75FF]">
                        @{r.reportedUser?.login || r.reportedLogin}
                      </span>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <ReportStatusBadge status={r.status} />
                  </td>

                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setActiveReport(r);
                        setResolutionNote(r.resolutionNote || "");
                        setUpdateError(null);
                      }}
                      iconLeft="Eye"
                    >
                      Analisar
                    </Button>
                  </td>
                </tr>
              ))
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

      {/* Modal de Detalhe e Resolução de Denúncia */}
      <Modal
        isOpen={Boolean(activeReport)}
        onClose={() => setActiveReport(null)}
        title="Análise de Denúncia"
        description={
          activeReport
            ? `Categoria: ${REPORT_CATEGORY_LABEL[activeReport.category]} · ID: ${activeReport.id.slice(-8)}`
            : ""
        }
      >
        {activeReport && (
          <div className="space-y-4 p-4 text-xs sm:p-6">
            {updateError && (
              <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
                <Icon name="AlertCircle" size="sm" />
                <span>{updateError}</span>
              </div>
            )}

            <div className="bg-surface border-border grid grid-cols-2 gap-3 border p-3">
              <div>
                <span className="text-text-muted block text-[10px] font-bold uppercase">Autor</span>
                <span className="text-text-primary font-bold">
                  {activeReport.isAnonymous
                    ? "Anónima"
                    : activeReport.reporter
                      ? `@${activeReport.reporter.login}`
                      : "—"}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[10px] font-bold uppercase">
                  Denunciado
                </span>
                <span className="text-text-primary font-bold">
                  {activeReport.reportedUser?.login || activeReport.reportedLogin
                    ? `@${activeReport.reportedUser?.login || activeReport.reportedLogin}`
                    : "Não especificado"}
                </span>
              </div>
            </div>

            {(activeReport.handledAt || activeReport.reservationId) && (
              <div className="text-text-muted space-y-0.5 text-[11px]">
                {activeReport.handledAt && (
                  <div>
                    Última actualização: {formatLuanda(activeReport.handledAt)}
                    {activeReport.handledBy ? ` por @${activeReport.handledBy.login}` : ""}
                  </div>
                )}
                {activeReport.reservationId && (
                  <div>Reserva relacionada: {activeReport.reservationId}</div>
                )}
              </div>
            )}

            <div>
              <span className="text-text-muted mb-1 block text-[10px] font-bold uppercase">
                Descrição do Incidente / Queixa
              </span>
              <div className="bg-secondary/30 border-border text-text-primary border p-3 leading-relaxed whitespace-pre-wrap">
                {activeReport.description}
              </div>
            </div>

            <div>
              <label className="text-text-primary mb-1 block text-[10px] font-black uppercase">
                Conclusão / Nota de Resolução (Obrigatória para Resolver ou Arquivar) *
              </label>
              <textarea
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="Indique as medidas tomadas ou a justificação para o arquivamento..."
                rows={3}
                disabled={!canManage}
                className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
              />
            </div>

            {canManage && (
              <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openSanctionFromReport(activeReport)}
                  iconLeft="Gavel"
                >
                  Registar Medida Disciplinar
                </Button>

                <div className="flex flex-wrap gap-2">
                  {activeReport.status === "OPEN" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleUpdateStatus("IN_REVIEW")}
                      isLoading={isUpdatingStatus}
                    >
                      Em Análise
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleUpdateStatus("DISMISSED")}
                    isLoading={isUpdatingStatus}
                  >
                    Arquivar
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleUpdateStatus("RESOLVED")}
                    isLoading={isUpdatingStatus}
                    iconLeft="Check"
                  >
                    Resolver
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal de Criar Medida Disciplinar a partir da Denúncia */}
      <Modal
        isOpen={sanctionModalOpen}
        onClose={() => setSanctionModalOpen(false)}
        title="Registar Medida Disciplinar"
        description="Aplicação de sanção pelo Art. 9.º com base na denúncia"
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {sanctionError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{sanctionError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Cadete (Login) *"
                value={sanctionLogin}
                onChange={(e) => setSanctionLogin(e.target.value)}
                placeholder="Ex.: jdoe"
              />
            </div>
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Tipo de Medida *
              </label>
              <select
                value={sanctionType}
                onChange={(e) => setSanctionType(e.target.value as PsSanctionType)}
                className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="ACCESS_SUSPENSION">Suspensão de Acesso</option>
                <option value="WARNING">Advertência Formal</option>
                <option value="COMPENSATION">Indemnização</option>
                <option value="OTHER">Outra Medida</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Gravidade *
              </label>
              <select
                value={sanctionSeverity}
                onChange={(e) => setSanctionSeverity(e.target.value as PsSanctionSeverity)}
                className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="MINOR">Leve (Não afeta histórico após fim)</option>
                <option value="SERIOUS">Grave (Bloqueia até revogação formal)</option>
              </select>
            </div>
            <div>
              <Input
                label="Artigo Violado (Opcional)"
                value={sanctionArticle}
                onChange={(e) => setSanctionArticle(e.target.value)}
                placeholder="Ex.: Art. 8.º ou Art. 4.º-a"
              />
            </div>
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Motivo e Justificação *
            </label>
            <textarea
              value={sanctionReason}
              onChange={(e) => setSanctionReason(e.target.value)}
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <SanctionPeriodFields
            value={sanctionPeriod}
            onChange={setSanctionPeriod}
            timeZone={timeZone}
          />

          <div className="bg-secondary/50 border-border border p-3">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={sanctionCommission}
                onChange={(e) => setSanctionCommission(e.target.checked)}
                className="h-4 w-4"
              />
              <span className="text-text-primary font-bold">
                Aprovada pela Comissão de Gestão da 42 Luanda (Art. 9.º)
              </span>
            </label>
          </div>

          <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSanctionModalOpen(false)}
              disabled={isSubmittingSanction}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCreateSanction}
              isLoading={isSubmittingSanction}
              iconLeft="Gavel"
            >
              Aplicar Medida
            </Button>
          </div>
        </div>
      </Modal>

      {toastMessage && (
        <Toast
          title={toastMessage.title}
          variant={toastMessage.variant}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}
