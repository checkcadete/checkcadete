"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import {
  defaultSanctionPeriod,
  IncidentStatusBadge,
  PlaystationHeader,
  type SanctionPeriod,
  SanctionPeriodFields,
  sanctionPeriodToApi,
  usePsCanManage,
  usePsTimeZone,
} from "@/components/playstation/PlaystationShared";
import {
  createIncident,
  createSanction,
  fetchConsoles,
  fetchIncidents,
  updateIncident,
} from "@/lib/playstation/client";
import {
  COMPENSATION_STATUS_LABEL,
  errorMessage,
  formatKz,
  formatLuanda,
  INCIDENT_TYPE_LABEL,
  INVALID_LOGIN_MESSAGE,
  isValidLogin,
} from "@/lib/playstation/format";
import type {
  PsCompensationStatus,
  PsConsole,
  PsIncident,
  PsIncidentStatus,
  PsIncidentType,
  PsPagination,
  PsSanctionSeverity,
  PsSanctionType,
} from "@/lib/playstation/types";

export default function IncidentesPage() {
  const canManage = usePsCanManage();
  const timeZone = usePsTimeZone();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const [incidents, setIncidents] = useState<PsIncident[]>([]);
  const [consoles, setConsoles] = useState<PsConsole[]>([]);
  const [pagination, setPagination] = useState<PsPagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal Registar Incidente
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createType, setCreateType] = useState<PsIncidentType>("DAMAGE");
  const [createDesc, setCreateDesc] = useState("");
  const [createConsoleId, setCreateConsoleId] = useState("");
  const [createLogin, setCreateLogin] = useState("");
  const [createCost, setCreateCost] = useState("");
  // "" = a API decide (PENDING se houver custo, NOT_APPLICABLE caso contrário)
  const [createCompStatus, setCreateCompStatus] = useState<PsCompensationStatus | "">("");
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Modal Actualizar Incidente
  const [incidentToUpdate, setIncidentToUpdate] = useState<PsIncident | null>(null);
  const [updateStatus, setUpdateStatus] = useState<PsIncidentStatus>("OPEN");
  const [updateCost, setUpdateCost] = useState("");
  const [updateCompStatus, setUpdateCompStatus] = useState<PsCompensationStatus>("PENDING");
  const [updateResolutionNote, setUpdateResolutionNote] = useState("");
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  // Modal Criar Medida a partir do Incidente
  const [sanctionModalOpen, setSanctionModalOpen] = useState(false);
  const [sanctionLogin, setSanctionLogin] = useState("");
  const [sanctionType, setSanctionType] = useState<PsSanctionType>("COMPENSATION");
  const [sanctionSeverity, setSanctionSeverity] = useState<PsSanctionSeverity>("MINOR");
  const [sanctionReason, setSanctionReason] = useState("");
  const [sanctionArticle, setSanctionArticle] = useState("Art. 7.º");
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

  const loadIncidents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [incRes, consData] = await Promise.all([
        fetchIncidents({
          status: statusFilter || undefined,
          page,
          perPage: 20,
        }),
        fetchConsoles().catch(() => []),
      ]);
      setIncidents(incRes.data);
      setPagination(incRes.pagination);
      setConsoles(consData);
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar lista de incidentes."));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadIncidents();
    });
    return () => {
      cancelled = true;
    };
  }, [loadIncidents]);

  const handleCreateIncident = async () => {
    if (!createDesc.trim()) {
      setCreateError("A descrição do incidente é obrigatória.");
      return;
    }

    setIsSubmittingCreate(true);
    setCreateError(null);
    try {
      const res = await createIncident({
        type: createType,
        description: createDesc.trim(),
        consoleId: createConsoleId || undefined,
        responsibleLogin: createLogin.trim() || undefined,
        estimatedCost: createCost ? Number(createCost) : undefined,
        compensationStatus: createCompStatus || undefined,
      });

      setToastMessage({
        title: res.message || "Incidente registado com sucesso.",
        variant: "success",
      });
      setIsCreateModalOpen(false);
      void loadIncidents();
    } catch (err) {
      setCreateError(errorMessage(err, "Falha ao criar incidente."));
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleUpdateIncident = async () => {
    if (!incidentToUpdate) return;
    if (updateStatus === "RESOLVED" && !updateResolutionNote.trim()) {
      setUpdateError("É obrigatório indicar a nota de resolução para marcar como Resolvido.");
      return;
    }

    // Custo vazio = limpar (null); caso contrário tem de ser um valor válido
    const costText = updateCost.trim();
    const estimatedCost = costText === "" ? null : Number(costText);
    if (estimatedCost !== null && (Number.isNaN(estimatedCost) || estimatedCost < 0)) {
      setUpdateError("O custo estimado tem de ser um valor igual ou superior a 0.");
      return;
    }

    setIsSubmittingUpdate(true);
    setUpdateError(null);
    try {
      const res = await updateIncident(incidentToUpdate.id, {
        status: updateStatus,
        estimatedCost,
        compensationStatus: updateCompStatus,
        // Nota vazia = limpar (a API recusa-o num incidente resolvido)
        resolutionNote: updateResolutionNote.trim() || null,
      });

      setToastMessage({
        title: res.message || "Incidente actualizado com sucesso.",
        variant: "success",
      });
      setIncidentToUpdate(null);
      void loadIncidents();
    } catch (err) {
      setUpdateError(errorMessage(err, "Falha ao actualizar incidente."));
    } finally {
      setIsSubmittingUpdate(false);
    }
  };

  const openSanctionFromIncident = (inc: PsIncident) => {
    const login = inc.responsible?.login || "";
    setSanctionLogin(login);
    setSanctionType("COMPENSATION");
    setSanctionSeverity("MINOR");
    setSanctionPeriod(defaultSanctionPeriod());
    setSanctionReason(
      `Na sequência do incidente #${inc.id.slice(-6)}: ${inc.description.slice(0, 100)}`,
    );
    setSanctionArticle("Art. 7.º");
    setSanctionCommission(false);
    setSanctionError(null);
    setSanctionModalOpen(true);
  };

  const handleCreateSanction = async () => {
    if (!sanctionLogin.trim() || !sanctionReason.trim()) {
      setSanctionError("O login e o motivo são obrigatórios.");
      return;
    }
    if (!isValidLogin(sanctionLogin.trim())) {
      setSanctionError(INVALID_LOGIN_MESSAGE);
      return;
    }
    const { startsAt, endsAt, error: periodError } = sanctionPeriodToApi(sanctionPeriod, timeZone);
    if (periodError) {
      setSanctionError(periodError);
      return;
    }

    setIsSubmittingSanction(true);
    setSanctionError(null);
    try {
      const res = await createSanction({
        login: sanctionLogin.trim(),
        type: sanctionType,
        severity: sanctionSeverity,
        reason: sanctionReason.trim(),
        articleViolated: sanctionArticle.trim() || undefined,
        startsAt,
        endsAt,
        approvedByCommission: sanctionCommission,
        incidentId: incidentToUpdate?.id,
      });

      setToastMessage({ title: res.message || "Medida registada.", variant: "success" });
      setSanctionModalOpen(false);
    } catch (err) {
      setSanctionError(errorMessage(err, "Falha ao aplicar medida disciplinar."));
    } finally {
      setIsSubmittingSanction(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Incidentes & Danos (Art. 7.º)"
        description="Registo de avarias, danos materiais, cálculo de indemnizações em Kwanzas e acompanhamento técnico."
        actions={
          canManage ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setCreateType("DAMAGE");
                setCreateDesc("");
                setCreateConsoleId("");
                setCreateLogin("");
                setCreateCost("");
                setCreateCompStatus("");
                setCreateError(null);
                setIsCreateModalOpen(true);
              }}
              iconLeft="Plus"
            >
              Registar Incidente
            </Button>
          ) : undefined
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
            <option value="OPEN">Abertos</option>
            <option value="IN_PROGRESS">Em Tratamento</option>
            <option value="RESOLVED">Resolvidos</option>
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

      {/* Tabela de Incidentes */}
      <div className="border-border bg-surface overflow-x-auto border shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-border border-b-2 bg-[#0F274A] text-white">
              <th className="px-4 py-3 font-black tracking-wider uppercase">Data</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Tipo & Consola</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Responsável</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Custo (Kz)</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Indemnização</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Estado</th>
              <th className="px-4 py-3 text-right font-black tracking-wider uppercase">Acções</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="text-text-muted py-12 text-center">
                  <Icon
                    name="Loader2"
                    size="md"
                    className="mr-2 inline-block animate-spin text-[#2E75FF]"
                  />
                  A carregar incidentes...
                </td>
              </tr>
            ) : incidents.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-text-muted py-12 text-center">
                  Nenhum incidente registado.
                </td>
              </tr>
            ) : (
              incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-secondary/40 transition-colors">
                  <td className="text-text-muted px-4 py-3.5 font-mono whitespace-nowrap">
                    {formatLuanda(inc.createdAt)}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="text-text-primary font-bold">
                      {INCIDENT_TYPE_LABEL[inc.type]}
                    </div>
                    <div className="text-text-muted text-[11px]">
                      {inc.console?.name || "Geral"}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {inc.responsible ? (
                      <div className="flex items-center gap-2">
                        <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-sm bg-neutral-200 dark:bg-neutral-800">
                          {inc.responsible.imageUrl ? (
                            <Image
                              src={resolveAvatarUrl(inc.responsible.imageUrl)!}
                              alt={inc.responsible.login}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <div className="text-text-muted flex h-full w-full items-center justify-center">
                              <Icon name="User" size="xs" />
                            </div>
                          )}
                        </div>
                        <div>
                          <span className="text-text-primary block font-bold uppercase">
                            {inc.responsible.displayName || inc.responsible.login}
                          </span>
                          <span className="text-text-muted font-mono text-[10px]">
                            @{inc.responsible.login}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-text-muted italic">Sem responsável</span>
                    )}
                  </td>

                  <td className="text-text-primary px-4 py-3.5 font-mono font-bold whitespace-nowrap">
                    {formatKz(inc.estimatedCost)}
                  </td>

                  <td className="text-text-secondary px-4 py-3.5 whitespace-nowrap">
                    {COMPENSATION_STATUS_LABEL[inc.compensationStatus] || inc.compensationStatus}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <IncidentStatusBadge status={inc.status} />
                  </td>

                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    {canManage && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setIncidentToUpdate(inc);
                          setUpdateStatus(inc.status);
                          setUpdateCost(inc.estimatedCost !== null ? String(inc.estimatedCost) : "");
                          setUpdateCompStatus(inc.compensationStatus);
                          setUpdateResolutionNote(inc.resolutionNote || "");
                          setUpdateError(null);
                        }}
                        iconLeft="Edit"
                      >
                        Gerir
                      </Button>
                    )}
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

      {/* Modal Registar Incidente */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Registar Incidente de Equipamento"
        description="Registo formal de danos, perdas ou problemas técnicos (Art. 7.º)"
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {createError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{createError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Tipo de Incidente *
              </label>
              <select
                value={createType}
                onChange={(e) => setCreateType(e.target.value as PsIncidentType)}
                className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="DAMAGE">Dano Material</option>
                <option value="LOSS">Extravio / Perda</option>
                <option value="MISUSE">Mau Uso</option>
                <option value="TECHNICAL">Avaria Técnica</option>
              </select>
            </div>
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Consola Relacionada
              </label>
              <select
                value={createConsoleId}
                onChange={(e) => setCreateConsoleId(e.target.value)}
                className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="">Geral / Sem consola</option>
                {consoles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Input
              label="Cadete Responsável (Login, opcional)"
              value={createLogin}
              onChange={(e) => setCreateLogin(e.target.value)}
              placeholder="Ex.: jdoe"
            />
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Descrição Pormenorizada dos Danos *
            </label>
            <textarea
              value={createDesc}
              onChange={(e) => setCreateDesc(e.target.value)}
              placeholder="Descreva o estado do equipamento..."
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Custo Estimado (Kz)"
                type="number"
                value={createCost}
                onChange={(e) => setCreateCost(e.target.value)}
                placeholder="Ex.: 25000"
              />
            </div>
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Indemnização
              </label>
              <select
                value={createCompStatus}
                onChange={(e) => setCreateCompStatus(e.target.value as PsCompensationStatus | "")}
                className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="">Automático (Por pagar se houver custo)</option>
                <option value="PENDING">Por Pagar (Pendente)</option>
                <option value="PAID">Paga</option>
                <option value="WAIVED">Dispensada</option>
                <option value="NOT_APPLICABLE">Não Aplicável</option>
              </select>
            </div>
          </div>

          <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsCreateModalOpen(false)}
              disabled={isSubmittingCreate}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleCreateIncident}
              isLoading={isSubmittingCreate}
              iconLeft="Save"
            >
              Gravar Incidente
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Actualizar Incidente */}
      <Modal
        isOpen={Boolean(incidentToUpdate)}
        onClose={() => setIncidentToUpdate(null)}
        title="Gerir Incidente"
        description={
          incidentToUpdate
            ? `Incidente: ${INCIDENT_TYPE_LABEL[incidentToUpdate.type]} · ID: ${incidentToUpdate.id.slice(-8)}`
            : ""
        }
      >
        {incidentToUpdate && (
          <div className="space-y-4 p-4 text-xs sm:p-6">
            {updateError && (
              <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
                <Icon name="AlertCircle" size="sm" />
                <span>{updateError}</span>
              </div>
            )}

            <div className="bg-secondary/30 border-border border p-3">
              <span className="text-text-muted block text-[10px] font-bold uppercase">
                Descrição Original
              </span>
              <p className="text-text-primary mt-1 leading-relaxed">
                {incidentToUpdate.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                  Estado do Incidente *
                </label>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value as PsIncidentStatus)}
                  className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
                >
                  <option value="OPEN">Aberto</option>
                  <option value="IN_PROGRESS">Em Tratamento</option>
                  <option value="RESOLVED">Resolvido</option>
                </select>
              </div>

              <div>
                <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                  Estado da Indemnização
                </label>
                <select
                  value={updateCompStatus}
                  onChange={(e) => setUpdateCompStatus(e.target.value as PsCompensationStatus)}
                  className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
                >
                  <option value="PENDING">Por Pagar</option>
                  <option value="PAID">Paga</option>
                  <option value="WAIVED">Dispensada</option>
                  <option value="NOT_APPLICABLE">Não Aplicável</option>
                </select>
              </div>
            </div>

            <div>
              <Input
                label="Custo Actualizado (Kz)"
                type="number"
                min={0}
                value={updateCost}
                onChange={(e) => setUpdateCost(e.target.value)}
                placeholder="Ex.: 30000"
                helperText="Deixe vazio para limpar o custo estimado."
              />
            </div>

            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Conclusão / Nota de Resolução (Obrigatória para Resolvido) *
              </label>
              <textarea
                value={updateResolutionNote}
                onChange={(e) => setUpdateResolutionNote(e.target.value)}
                placeholder="Ex.: Comando substituído pelo cadete na recepção..."
                rows={3}
                className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
              />
            </div>

            <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-2">
              {incidentToUpdate.responsible && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openSanctionFromIncident(incidentToUpdate)}
                  iconLeft="Gavel"
                >
                  Registar Medida Disciplinar
                </Button>
              )}

              <div className="ml-auto flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIncidentToUpdate(null)}
                  disabled={isSubmittingUpdate}
                >
                  Cancelar
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleUpdateIncident}
                  isLoading={isSubmittingUpdate}
                  iconLeft="Save"
                >
                  Actualizar Incidente
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Aplicar Medida a Partir do Incidente */}
      <Modal
        isOpen={sanctionModalOpen}
        onClose={() => setSanctionModalOpen(false)}
        title="Registar Medida pelo Incidente"
        description="Medida disciplinar com base no dano registado"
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
                label="Cadete *"
                value={sanctionLogin}
                onChange={(e) => setSanctionLogin(e.target.value)}
              />
            </div>
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Tipo *
              </label>
              <select
                value={sanctionType}
                onChange={(e) => setSanctionType(e.target.value as PsSanctionType)}
                className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="COMPENSATION">Indemnização por Danos</option>
                <option value="ACCESS_SUSPENSION">Suspensão de Acesso</option>
                <option value="WARNING">Advertência</option>
                <option value="OTHER">Outra Medida</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Gravidade *
            </label>
            <select
              value={sanctionSeverity}
              onChange={(e) => setSanctionSeverity(e.target.value as PsSanctionSeverity)}
              className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
            >
              <option value="MINOR">Leve</option>
              <option value="SERIOUS">Grave (impede o acesso até ser revogada)</option>
            </select>
          </div>

          <SanctionPeriodFields
            value={sanctionPeriod}
            onChange={setSanctionPeriod}
            timeZone={timeZone}
          />

          <div>
            <Input
              label="Artigo Violado"
              value={sanctionArticle}
              onChange={(e) => setSanctionArticle(e.target.value)}
            />
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Motivo *
            </label>
            <textarea
              value={sanctionReason}
              onChange={(e) => setSanctionReason(e.target.value)}
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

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
