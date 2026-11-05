"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import {
  defaultSanctionPeriod,
  PlaystationHeader,
  type SanctionPeriod,
  SanctionPeriodFields,
  sanctionPeriodToApi,
  SanctionSeverityBadge,
  usePsCanManage,
  usePsTimeZone,
} from "@/components/playstation/PlaystationShared";
import { createSanction, fetchSanctions, revokeSanction } from "@/lib/playstation/client";
import {
  errorMessage,
  formatLuanda,
  INVALID_LOGIN_MESSAGE,
  isValidLogin,
  SANCTION_TYPE_LABEL,
} from "@/lib/playstation/format";
import type {
  PsPagination,
  PsSanction,
  PsSanctionSeverity,
  PsSanctionType,
} from "@/lib/playstation/types";

export default function MedidasPage() {
  const canManage = usePsCanManage();
  const timeZone = usePsTimeZone();
  // Texto escrito no filtro; o filtro aplicado só muda 300 ms depois e se o login for válido
  const [loginInput, setLoginInput] = useState("");
  const [loginFilter, setLoginFilter] = useState("");
  const [inForceFilter, setInForceFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);

  const [sanctions, setSanctions] = useState<PsSanction[]>([]);
  const [pagination, setPagination] = useState<PsPagination | null>(null);
  // Momento da última leitura (para distinguir medidas agendadas das terminadas)
  const [loadedAtMs, setLoadedAtMs] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal Registar Medida
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createLogin, setCreateLogin] = useState("");
  const [createType, setCreateType] = useState<PsSanctionType>("ACCESS_SUSPENSION");
  const [createSeverity, setCreateSeverity] = useState<PsSanctionSeverity>("MINOR");
  const [createReason, setCreateReason] = useState("");
  const [createArticle, setCreateArticle] = useState("");
  const [createPeriod, setCreatePeriod] = useState<SanctionPeriod>(() => defaultSanctionPeriod());
  const [createCommission, setCreateCommission] = useState(false);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Modal Revogar Medida
  const [sanctionToRevoke, setSanctionToRevoke] = useState<PsSanction | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [isSubmittingRevoke, setIsSubmittingRevoke] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const loadSanctions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchSanctions({
        login: loginFilter || undefined,
        inForce: inForceFilter === "" ? undefined : inForceFilter === "true",
        page,
        perPage: 20,
      });
      setSanctions(res.data);
      setPagination(res.pagination);
      setLoadedAtMs(Date.now());
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar lista de medidas disciplinares."));
    } finally {
      setIsLoading(false);
    }
  }, [loginFilter, inForceFilter, page]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadSanctions();
    });
    return () => {
      cancelled = true;
    };
  }, [loadSanctions]);

  // Debounce de 300 ms no filtro por login; um login inválido não chega a ser pedido à API
  const normalizedLoginInput = loginInput.trim().toLowerCase();
  const loginInputInvalid = normalizedLoginInput !== "" && !isValidLogin(normalizedLoginInput);
  useEffect(() => {
    if (loginInputInvalid) return;
    const timer = setTimeout(() => {
      setLoginFilter(normalizedLoginInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [normalizedLoginInput, loginInputInvalid]);

  const handleCreateSanction = async () => {
    if (!createLogin.trim() || !createReason.trim()) {
      setCreateError("O login do cadete e o motivo são obrigatórios.");
      return;
    }
    if (!isValidLogin(createLogin.trim())) {
      setCreateError(INVALID_LOGIN_MESSAGE);
      return;
    }

    setIsSubmittingCreate(true);
    setCreateError(null);
    try {
      const { startsAt, endsAt, error: periodError } = sanctionPeriodToApi(createPeriod, timeZone);
      if (periodError) {
        setCreateError(periodError);
        return;
      }

      const res = await createSanction({
        login: createLogin.trim(),
        type: createType,
        severity: createSeverity,
        reason: createReason.trim(),
        articleViolated: createArticle.trim() || undefined,
        startsAt,
        endsAt,
        approvedByCommission: createCommission,
      });

      setToastMessage({ title: res.message || "Medida registada.", variant: "success" });
      setIsCreateModalOpen(false);
      void loadSanctions();
    } catch (err) {
      setCreateError(errorMessage(err, "Falha ao registar medida disciplinar."));
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleRevokeSanction = async () => {
    if (!sanctionToRevoke) return;
    if (!revokeReason.trim()) {
      setRevokeError("O motivo da revogação é obrigatório.");
      return;
    }

    setIsSubmittingRevoke(true);
    setRevokeError(null);
    try {
      const res = await revokeSanction(sanctionToRevoke.id, { reason: revokeReason.trim() });
      setToastMessage({ title: res.message || "Medida disciplinar revogada.", variant: "success" });
      setSanctionToRevoke(null);
      void loadSanctions();
    } catch (err) {
      setRevokeError(errorMessage(err, "Falha ao revogar medida."));
    } finally {
      setIsSubmittingRevoke(false);
    }
  };

  const willBlockAccess = createType === "ACCESS_SUSPENSION" || createSeverity === "SERIOUS";

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Medidas Disciplinares (Art. 9.º)"
        description="Gestão de suspensões de acesso, advertências formais e indemnizações aprovadas pela Comissão de Gestão."
        actions={
          canManage ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setCreateLogin("");
                setCreateType("ACCESS_SUSPENSION");
                setCreateSeverity("MINOR");
                setCreateReason("");
                setCreateArticle("");
                setCreatePeriod(defaultSanctionPeriod());
                setCreateCommission(false);
                setCreateError(null);
                setIsCreateModalOpen(true);
              }}
              iconLeft="Plus"
            >
              Registar Medida
            </Button>
          ) : undefined
        }
      />

      {/* Filtros */}
      <Card className="border-border bg-surface border p-4">
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div>
            <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
              Filtrar por Cadete (Login)
            </label>
            <Input
              value={loginInput}
              onChange={(e) => setLoginInput(e.target.value)}
              error={loginInputInvalid ? INVALID_LOGIN_MESSAGE : undefined}
              placeholder="Ex.: jdoe"
              showPrefix={false}
              iconLeft="Search"
            />
          </div>

          <div>
            <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
              Vigência
            </label>
            <select
              value={inForceFilter}
              onChange={(e) => {
                setInForceFilter(e.target.value as "" | "true" | "false");
                setPage(1);
              }}
              className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
            >
              <option value="">Todas as Medidas</option>
              <option value="true">Apenas Em Vigor</option>
              <option value="false">Fora de Vigor (Terminadas / Revogadas / Agendadas)</option>
            </select>
          </div>

          <div className="flex items-end">
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              onClick={() => {
                setLoginInput("");
                setLoginFilter("");
                setInForceFilter("");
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

      {/* Tabela de Medidas */}
      <div className="border-border bg-surface overflow-x-auto border shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-border border-b-2 bg-[#0F274A] text-white">
              <th className="px-4 py-3 font-black tracking-wider uppercase">Cadete</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Tipo & Gravidade</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Motivo & Artigo</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Período</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Estado</th>
              <th className="px-4 py-3 text-right font-black tracking-wider uppercase">Acções</th>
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
                  A carregar medidas disciplinares...
                </td>
              </tr>
            ) : sanctions.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-text-muted py-12 text-center">
                  Nenhuma medida disciplinar encontrada.
                </td>
              </tr>
            ) : (
              sanctions.map((s) => {
                const isRevoked = Boolean(s.revokedAt);
                const isScheduled =
                  !isRevoked && !s.inForce && new Date(s.startsAt).getTime() > loadedAtMs;
                return (
                  <tr key={s.id} className="hover:bg-secondary/40 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-sm bg-neutral-200 dark:bg-neutral-800">
                          {s.user?.imageUrl ? (
                            <Image
                              src={resolveAvatarUrl(s.user.imageUrl)!}
                              alt={s.user.login}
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
                          <div className="text-text-primary font-bold uppercase">
                            {s.user?.displayName || s.user?.login}
                          </div>
                          <div className="text-text-muted font-mono text-[11px]">
                            @{s.user?.login}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="text-text-primary font-bold">
                        {SANCTION_TYPE_LABEL[s.type]}
                      </div>
                      <div className="mt-1">
                        <SanctionSeverityBadge severity={s.severity} />
                      </div>
                    </td>

                    <td className="max-w-xs px-4 py-3.5">
                      <div className="text-text-primary truncate font-medium">{s.reason}</div>
                      {s.articleViolated && (
                        <span className="text-text-muted font-mono text-[10px]">
                          {s.articleViolated}
                        </span>
                      )}
                      {s.approvedByCommission && (
                        <span className="block text-[10px] font-bold text-emerald-600">
                          ✔ Comissão de Gestão
                        </span>
                      )}
                    </td>

                    <td className="text-text-secondary px-4 py-3.5 whitespace-nowrap">
                      <div>De: {formatLuanda(s.startsAt)}</div>
                      <div>Até: {s.endsAt ? formatLuanda(s.endsAt) : "Indeterminado"}</div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {isRevoked ? (
                        <Badge variant="outline" size="sm">
                          Revogada
                        </Badge>
                      ) : s.inForce ? (
                        <Badge variant="error" size="sm">
                          Em Vigor
                        </Badge>
                      ) : isScheduled ? (
                        <Badge variant="warning" size="sm">
                          Agendada
                        </Badge>
                      ) : (
                        <Badge variant="secondary" size="sm">
                          Terminada
                        </Badge>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      {canManage && !isRevoked && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSanctionToRevoke(s);
                            setRevokeReason("");
                            setRevokeError(null);
                          }}
                          iconLeft="RotateCcw"
                        >
                          Revogar
                        </Button>
                      )}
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

      {/* Modal Registar Medida */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Registar Medida Disciplinar"
        description="Aplicação de sanção disciplinar conforme Art. 9.º da Política PlayStation"
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {createError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{createError}</span>
            </div>
          )}

          {/* Avisos Dinâmicos de Efeito de Acesso */}
          {willBlockAccess && (
            <div className="space-y-1 border border-red-500/30 bg-red-500/10 p-3 text-red-600 dark:text-red-400">
              <p className="flex items-center gap-1.5 font-bold">
                <Icon name="AlertTriangle" size="xs" />
                Esta medida impede o cadete de reservar e cancela as reservas abrangidas.
              </p>
              {createSeverity === "SERIOUS" && (
                <p className="text-[11px]">
                  Uma medida de gravidade GRAVE conta como histórico disciplinar grave mesmo depois
                  de terminar o período, até ser formalmente revogada.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Input
                label="Cadete (Login) *"
                value={createLogin}
                onChange={(e) => setCreateLogin(e.target.value)}
                placeholder="Ex.: jdoe"
              />
            </div>
            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Tipo de Medida *
              </label>
              <select
                value={createType}
                onChange={(e) => setCreateType(e.target.value as PsSanctionType)}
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
                value={createSeverity}
                onChange={(e) => setCreateSeverity(e.target.value as PsSanctionSeverity)}
                className="border-input bg-surface text-text-primary h-11 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="MINOR">Leve (Não afeta histórico pós-prazo)</option>
                <option value="SERIOUS">Grave (Histórico permanente até revogação)</option>
              </select>
            </div>
            <div>
              <Input
                label="Artigo Violado (Opcional)"
                value={createArticle}
                onChange={(e) => setCreateArticle(e.target.value)}
                placeholder="Ex.: Art. 4.º-a"
              />
            </div>
          </div>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Motivo e Justificação *
            </label>
            <textarea
              value={createReason}
              onChange={(e) => setCreateReason(e.target.value)}
              placeholder="Descreva o facto que motivou a medida..."
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <SanctionPeriodFields value={createPeriod} onChange={setCreatePeriod} timeZone={timeZone} />

          <div className="bg-secondary/50 border-border border p-3">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={createCommission}
                onChange={(e) => setCreateCommission(e.target.checked)}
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
              onClick={() => setIsCreateModalOpen(false)}
              disabled={isSubmittingCreate}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCreateSanction}
              isLoading={isSubmittingCreate}
              iconLeft="Gavel"
            >
              Aplicar Medida
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Revogar Medida */}
      <Modal
        isOpen={Boolean(sanctionToRevoke)}
        onClose={() => setSanctionToRevoke(null)}
        title="Revogar Medida Disciplinar"
        description={
          sanctionToRevoke
            ? `Cadete: ${sanctionToRevoke.user?.login} · Medida: ${SANCTION_TYPE_LABEL[sanctionToRevoke.type]}`
            : ""
        }
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {revokeError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{revokeError}</span>
            </div>
          )}

          <p className="text-text-secondary leading-relaxed">
            A revogação liberta imediatamente os efeitos da medida disciplinar sobre o histórico do
            cadete. O motivo é obrigatório para fins de auditoria.
          </p>

          <div>
            <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
              Motivo da Revogação *
            </label>
            <textarea
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Ex.: Decisão da Comissão de Gestão após análise de recurso..."
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSanctionToRevoke(null)}
              disabled={isSubmittingRevoke}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleRevokeSanction}
              isLoading={isSubmittingRevoke}
              iconLeft="Check"
            >
              Confirmar Revogação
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
