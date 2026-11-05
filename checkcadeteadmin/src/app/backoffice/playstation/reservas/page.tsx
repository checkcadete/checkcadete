"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import {
  CancelModal,
  CheckOutModal,
  ExtendModal,
  NoShowModal,
  PlaystationHeader,
  ReservationBadge,
  ReturnModal,
  usePsCanManage,
} from "@/components/playstation/PlaystationShared";
import { fetchStaffReservation, fetchStaffReservations } from "@/lib/playstation/client";
import {
  errorMessage,
  formatLuanda,
  formatLuandaDate,
  formatLuandaTime,
  INCIDENT_STATUS_LABEL,
  INCIDENT_TYPE_LABEL,
  INVALID_LOGIN_MESSAGE,
  isValidLogin,
  RETURN_CONDITION_LABEL,
  todayLuanda,
} from "@/lib/playstation/format";
import type {
  PsPagination,
  PsStaffReservation,
  PsStaffReservationDetail,
} from "@/lib/playstation/types";

export default function ReservationsPage() {
  const canManage = usePsCanManage();
  const [dateFilter, setDateFilter] = useState(todayLuanda());
  const [statusFilter, setStatusFilter] = useState<string>("");
  // Texto escrito no filtro; o filtro aplicado só muda 300 ms depois e se o login for válido
  const [loginInput, setLoginInput] = useState("");
  const [loginFilter, setLoginFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const [reservations, setReservations] = useState<PsStaffReservation[]>([]);
  const [pagination, setPagination] = useState<PsPagination | null>(null);
  // Momento da última leitura (para decidir se já se pode marcar falta)
  const [loadedAtMs, setLoadedAtMs] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modais de operação
  const [selectedResForCheckOut, setSelectedResForCheckOut] = useState<PsStaffReservation | null>(
    null,
  );
  const [selectedResForReturn, setSelectedResForReturn] = useState<PsStaffReservation | null>(null);
  const [selectedResForExtend, setSelectedResForExtend] = useState<PsStaffReservation | null>(null);
  const [selectedResForCancel, setSelectedResForCancel] = useState<PsStaffReservation | null>(null);
  const [selectedResForNoShow, setSelectedResForNoShow] = useState<PsStaffReservation | null>(null);

  const [detailModalResId, setDetailModalResId] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const loadReservations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchStaffReservations({
        date: dateFilter || undefined,
        status: statusFilter || undefined,
        login: loginFilter || undefined,
        page,
        perPage: 20,
      });
      setReservations(res.data);
      setPagination(res.pagination);
      setLoadedAtMs(Date.now());
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar lista de reservas."));
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, statusFilter, loginFilter, page]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadReservations();
    });
    return () => {
      cancelled = true;
    };
  }, [loadReservations]);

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

  const handleSuccess = (msg: string) => {
    setToastMessage({ title: msg, variant: "success" });
    void loadReservations();
  };

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Histórico de Reservas"
        description="Consulte e gira todas as reservas da PlayStation por data, estado ou login de cadete."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadReservations()}
            isLoading={isLoading}
            iconLeft="RefreshCw"
          >
            Actualizar
          </Button>
        }
      />

      {/* Barra de Filtros */}
      <Card className="border-border bg-surface border p-4">
        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
              Data (Luanda)
            </label>
            <div className="flex gap-1.5">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter("");
                    setPage(1);
                  }}
                  className="bg-secondary text-text-secondary hover:text-text-primary border-border border px-2.5"
                  title="Ver todas as datas"
                >
                  <Icon name="X" size="xs" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
              Estado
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
              <option value="RESERVED">Reservada (Pendente)</option>
              <option value="CHECKED_OUT">Em curso</option>
              <option value="RETURNED">Devolvida</option>
              <option value="CANCELLED">Cancelada</option>
              <option value="NO_SHOW">Falta (Não compareceu)</option>
            </select>
          </div>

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

          <div className="flex items-end">
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              onClick={() => {
                setDateFilter(todayLuanda());
                setStatusFilter("");
                setLoginInput("");
                setLoginFilter("");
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

      {/* Tabela de Reservas */}
      <div className="border-border bg-surface overflow-x-auto border shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-border border-b-2 bg-[#0F274A] text-white">
              <th className="px-4 py-3 font-black tracking-wider uppercase">Horário</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Cadete</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Consola & Jogo</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Estado</th>
              <th className="px-4 py-3 font-black tracking-wider uppercase">Indicadores</th>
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
                  A carregar reservas...
                </td>
              </tr>
            ) : reservations.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-text-muted py-12 text-center">
                  Nenhuma reserva encontrada para os filtros selecionados.
                </td>
              </tr>
            ) : (
              reservations.map((r) => (
                <tr key={r.id} className="hover:bg-secondary/40 transition-colors">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="text-text-primary font-mono font-bold">
                      {formatLuandaTime(r.startsAt)} – {formatLuandaTime(r.endsAt)}
                    </div>
                    <div className="text-text-muted text-[10px]">
                      {formatLuandaDate(r.startsAt)}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-sm bg-neutral-200 dark:bg-neutral-800">
                        {r.user?.imageUrl ? (
                          <Image
                            src={resolveAvatarUrl(r.user.imageUrl)!}
                            alt={r.user.login}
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
                          {r.user?.displayName || r.user?.login}
                        </div>
                        <div className="text-text-muted font-mono text-[11px]">
                          @{r.user?.login}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="text-text-primary font-semibold">
                      {r.console?.name || "Consola"}
                    </div>
                    <div className="text-text-secondary text-[11px]">
                      {r.game?.title || "Sem jogo especificado"}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <ReservationBadge status={r.status} />
                  </td>

                  <td className="space-y-1 px-4 py-3.5 whitespace-nowrap">
                    {r.overdue && (
                      <span className="mr-1 inline-block border border-red-500/30 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-black text-red-600 uppercase">
                        Atraso
                      </span>
                    )}
                    {r.extendedMin > 0 && (
                      <span className="mr-1 inline-block border border-blue-500/30 bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-black text-[#2E75FF] uppercase">
                        +{r.extendedMin}m
                      </span>
                    )}
                    {r.returnCondition === "DAMAGED" && (
                      <span className="inline-block border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-black text-amber-700 uppercase dark:text-amber-400">
                        Danos
                      </span>
                    )}
                    {!r.overdue && r.extendedMin === 0 && !r.returnCondition && (
                      <span className="text-text-muted text-[11px]">—</span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      {canManage && r.status === "RESERVED" && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setSelectedResForCheckOut(r)}
                            iconLeft="CheckSquare"
                          >
                            Entregar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedResForCancel(r)}
                          >
                            Cancelar
                          </Button>
                          {new Date(r.startsAt).getTime() <= loadedAtMs && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setSelectedResForNoShow(r)}
                              iconLeft="UserX"
                            >
                              Falta
                            </Button>
                          )}
                        </>
                      )}

                      {canManage && r.status === "CHECKED_OUT" && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setSelectedResForReturn(r)}
                            iconLeft="Check"
                          >
                            Devolver
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelectedResForExtend(r)}
                            iconLeft="Clock"
                          >
                            Prolongar
                          </Button>
                        </>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDetailModalResId(r.id)}
                        iconLeft="Eye"
                      >
                        Detalhes
                      </Button>
                    </div>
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
            <strong>{pagination.totalPages}</strong> (total de {pagination.total} reservas)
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

      {/* Modal de Detalhe da Reserva */}
      {detailModalResId && (
        <ReservationDetailModal
          reservationId={detailModalResId}
          onClose={() => setDetailModalResId(null)}
        />
      )}

      {/* Modais de Operação */}
      <CheckOutModal
        reservation={selectedResForCheckOut}
        isOpen={Boolean(selectedResForCheckOut)}
        onClose={() => setSelectedResForCheckOut(null)}
        onSuccess={handleSuccess}
      />

      <ReturnModal
        reservation={selectedResForReturn}
        isOpen={Boolean(selectedResForReturn)}
        onClose={() => setSelectedResForReturn(null)}
        onSuccess={handleSuccess}
      />

      <ExtendModal
        reservation={selectedResForExtend}
        isOpen={Boolean(selectedResForExtend)}
        onClose={() => setSelectedResForExtend(null)}
        onSuccess={handleSuccess}
      />

      <CancelModal
        reservation={selectedResForCancel}
        isOpen={Boolean(selectedResForCancel)}
        onClose={() => setSelectedResForCancel(null)}
        onSuccess={handleSuccess}
      />

      <NoShowModal
        reservation={selectedResForNoShow}
        isOpen={Boolean(selectedResForNoShow)}
        onClose={() => setSelectedResForNoShow(null)}
        onSuccess={handleSuccess}
      />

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

function ReservationDetailModal({
  reservationId,
  onClose,
}: {
  reservationId: string;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<PsStaffReservationDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(async () => {
      try {
        const data = await fetchStaffReservation(reservationId);
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, "Erro ao carregar detalhes da reserva."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [reservationId]);

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Detalhes da Reserva"
      description="Ficha completa com participantes, levantamento, devolução e histórico"
    >
      <div className="space-y-4 p-4 text-xs sm:p-6">
        {error ? (
          <div className="border border-red-500/40 bg-red-500/10 p-4 font-semibold text-red-500">
            {error}
          </div>
        ) : isLoading || !detail ? (
          <div className="text-text-muted py-8 text-center">
            <Icon
              name="Loader2"
              size="md"
              className="mr-2 inline-block animate-spin text-[#2E75FF]"
            />
            A carregar detalhes...
          </div>
        ) : (
          <>
            <div className="border-border flex items-center justify-between gap-2 border-b pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-sm bg-neutral-200 dark:bg-neutral-800">
                  {detail.user?.imageUrl ? (
                    <Image
                      src={resolveAvatarUrl(detail.user.imageUrl)!}
                      alt={detail.user.login}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="text-text-muted flex h-full w-full items-center justify-center">
                      <Icon name="User" size="sm" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-text-primary block text-sm font-black break-words uppercase">
                    {detail.user?.displayName || detail.user?.login}
                  </span>
                  <span className="text-text-muted font-mono text-[11px]">
                    @{detail.user?.login}
                  </span>
                </div>
              </div>
              <ReservationBadge status={detail.status} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface border-border border p-2.5">
                <span className="text-text-muted block text-[10px] font-bold uppercase">
                  Horário
                </span>
                <span className="text-text-primary font-bold">
                  {formatLuanda(detail.startsAt)} – {formatLuandaTime(detail.endsAt)}
                </span>
              </div>
              <div className="bg-surface border-border border p-2.5">
                <span className="text-text-muted block text-[10px] font-bold uppercase">
                  Consola
                </span>
                <span className="text-text-primary font-bold">{detail.console?.name}</span>
              </div>
              <div className="bg-surface border-border border p-2.5">
                <span className="text-text-muted block text-[10px] font-bold uppercase">
                  Jogo Selecionado
                </span>
                <span className="text-text-primary font-bold">{detail.game?.title || "Livre"}</span>
              </div>
              <div className="bg-surface border-border border p-2.5">
                <span className="text-text-muted block text-[10px] font-bold uppercase">
                  Prolongamento
                </span>
                <span className="text-text-primary font-bold">
                  {detail.extendedMin > 0 ? `+${detail.extendedMin} min` : "Nenhum"}
                </span>
              </div>
            </div>

            {/* Participantes */}
            {detail.participants && detail.participants.length > 0 && (
              <div className="border-border bg-secondary/30 space-y-2 border p-3">
                <span className="text-text-primary block font-black tracking-wider uppercase">
                  Jogadores Presentes ({detail.participants.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {detail.participants.map((p) => (
                    <div
                      key={p.id}
                      className="bg-surface border-border flex items-center gap-1.5 border px-2 py-1 text-[11px]"
                    >
                      <span className="text-text-primary font-bold">
                        {p.user.displayName || p.user.login}
                      </span>
                      <span className="text-text-muted font-mono">(@{p.user.login})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Cancelamento */}
            {detail.cancelReason && (
              <div className="border border-red-500/30 bg-red-500/10 p-3 text-red-500">
                <span className="block text-[10px] font-bold tracking-wider uppercase">
                  Motivo do Cancelamento:
                </span>
                <p className="mt-1">{detail.cancelReason}</p>
              </div>
            )}

            {/* Devolução */}
            {detail.returnCondition && (
              <div className="bg-surface border-border space-y-1 border p-3">
                <div className="flex justify-between gap-2">
                  <span className="text-text-muted text-[10px] font-bold uppercase">
                    Condição na Devolução:
                  </span>
                  <span className="text-text-primary font-black">
                    {RETURN_CONDITION_LABEL[detail.returnCondition] || detail.returnCondition}
                  </span>
                </div>
                {detail.returnNotes && (
                  <p className="text-text-secondary mt-1">{detail.returnNotes}</p>
                )}
              </div>
            )}

            {/* Levantamento / Devolução / Cancelamento */}
            {(detail.checkedOutAt || detail.returnedAt || detail.cancelledAt) && (
              <div className="bg-surface border-border space-y-1 border p-3">
                {detail.checkedOutAt && (
                  <div className="flex justify-between gap-2">
                    <span className="text-text-muted text-[10px] font-bold uppercase">
                      Levantada em:
                    </span>
                    <span className="text-text-primary font-bold">
                      {formatLuanda(detail.checkedOutAt)}
                      {detail.identityVerified ? " · Passe verificado" : ""}
                    </span>
                  </div>
                )}
                {detail.returnedAt && (
                  <div className="flex justify-between gap-2">
                    <span className="text-text-muted text-[10px] font-bold uppercase">
                      Devolvida em:
                    </span>
                    <span className="text-text-primary font-bold">
                      {formatLuanda(detail.returnedAt)}
                    </span>
                  </div>
                )}
                {detail.cancelledAt && (
                  <div className="flex justify-between gap-2">
                    <span className="text-text-muted text-[10px] font-bold uppercase">
                      Cancelada em:
                    </span>
                    <span className="text-text-primary font-bold">
                      {formatLuanda(detail.cancelledAt)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Incidentes associados */}
            {detail.incidents && detail.incidents.length > 0 && (
              <div className="space-y-1 border border-amber-500/30 bg-amber-500/10 p-3">
                <span className="text-text-primary block font-black tracking-wider uppercase">
                  Incidentes ({detail.incidents.length})
                </span>
                {detail.incidents.map((inc) => (
                  <div key={inc.id} className="flex justify-between gap-2 text-[11px]">
                    <span className="text-text-primary font-bold">
                      {INCIDENT_TYPE_LABEL[inc.type] || inc.type}
                    </span>
                    <span className="text-text-secondary">
                      {INCIDENT_STATUS_LABEL[inc.status] || inc.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Link para Histórico de Auditoria */}
            <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-2">
              <Link
                href={`/backoffice/playstation/historico?entityType=PsReservation&entityId=${detail.id}`}
                className="flex items-center gap-1 text-xs font-bold text-[#2E75FF] hover:underline"
              >
                <Icon name="History" size="xs" />
                Ver registo de auditoria desta reserva &rarr;
              </Link>

              <Button variant="ghost" size="sm" onClick={onClose}>
                Fechar
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
