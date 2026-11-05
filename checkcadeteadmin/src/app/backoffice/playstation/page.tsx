"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Toast } from "@/components/ui/Toast";
import {
  CancelModal,
  CheckOutModal,
  ConsoleBadge,
  ExtendModal,
  NoShowModal,
  PlaystationHeader,
  ReservationBadge,
  ReturnModal,
  usePsCanManage,
} from "@/components/playstation/PlaystationShared";
import { fetchConsoles, fetchDashboard, fetchSettings } from "@/lib/playstation/client";
import { errorMessage, formatLuandaTime } from "@/lib/playstation/format";
import type {
  PsConsole,
  PsDashboard,
  PsSettings,
  PsStaffReservation,
} from "@/lib/playstation/types";

export default function PlaystationTodayPage() {
  const canManage = usePsCanManage();
  const [dashboard, setDashboard] = useState<PsDashboard | null>(null);
  const [settings, setSettings] = useState<PsSettings | null>(null);
  const [consoles, setConsoles] = useState<PsConsole[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modais
  const [selectedResForCheckOut, setSelectedResForCheckOut] = useState<PsStaffReservation | null>(
    null,
  );
  const [selectedResForReturn, setSelectedResForReturn] = useState<PsStaffReservation | null>(null);
  const [selectedResForExtend, setSelectedResForExtend] = useState<PsStaffReservation | null>(null);
  const [selectedResForCancel, setSelectedResForCancel] = useState<PsStaffReservation | null>(null);
  const [selectedResForNoShow, setSelectedResForNoShow] = useState<PsStaffReservation | null>(null);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const loadData = useCallback(async (showLoading = false) => {
    if (showLoading) setIsLoading(true);
    setError(null);
    try {
      const [dashData, settData, consData] = await Promise.all([
        fetchDashboard(),
        fetchSettings().catch(() => null),
        fetchConsoles().catch(() => []),
      ]);
      setDashboard(dashData);
      if (settData) setSettings(settData);
      setConsoles(consData || []);
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar o painel do dia."));
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadData(true);
    });
    // Actualização automática a cada 60 segundos
    const timer = setInterval(() => {
      if (!cancelled) void loadData(false);
    }, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [loadData]);

  const handleSuccess = (msg: string) => {
    setToastMessage({ title: msg, variant: "success" });
    void loadData(false);
  };

  const nowMs = dashboard?.now ? new Date(dashboard.now).getTime() : 0;

  // Avalia se o levantamento está dentro da janela (de 10 min antes até tolerância)
  const isCheckOutWindowOpen = (startsAt: string) => {
    if (!nowMs || !settings) return true;
    const start = new Date(startsAt).getTime();
    const tenMinBefore = start - 10 * 60 * 1000;
    const toleranceEnd = start + settings.noShowGraceMin * 60 * 1000;
    return nowMs >= tenMinBefore && nowMs <= toleranceEnd;
  };

  const hasEmptyOrbits = settings && settings.requiredProjectSlugs.length === 0;
  const hasNoActiveConsole = consoles.length > 0 && !consoles.some((c) => c.active);

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Visão Geral do Dia"
        description="Acompanhamento em tempo real da recepção: consolas em uso, devoluções, entregas e faltas."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData(true)}
            isLoading={isLoading}
            iconLeft="RefreshCw"
          >
            Actualizar
          </Button>
        }
      />

      {error && (
        <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-4 text-xs font-semibold text-red-500">
          <Icon name="AlertCircle" size="sm" />
          <span>{error}</span>
        </div>
      )}

      {/* Alertas de Configuração Inicial Obrigatória */}
      {hasEmptyOrbits && (
        <div className="flex flex-col items-start justify-between gap-3 border-2 border-amber-500 bg-amber-500/10 p-4 text-amber-700 sm:flex-row sm:items-center dark:text-amber-400">
          <div className="flex items-center gap-2.5">
            <Icon name="AlertTriangle" size="md" className="shrink-0 text-amber-500" />
            <div className="text-xs">
              <span className="block font-black tracking-wider uppercase">
                Configuração Pedagógica Pendente
              </span>
              <span>
                As órbitas do Holy Graph ainda não foram configuradas. Enquanto a lista estiver
                vazia, nenhum cadete é elegível para reservar.
              </span>
            </div>
          </div>
          <Link href="/backoffice/playstation/configuracao">
            <Button variant="primary" size="sm" iconRight="ArrowRight">
              Configurar Órbitas
            </Button>
          </Link>
        </div>
      )}

      {hasNoActiveConsole && (
        <div className="flex flex-col items-start justify-between gap-3 border-2 border-red-500 bg-red-500/10 p-4 text-red-600 sm:flex-row sm:items-center dark:text-red-400">
          <div className="flex items-center gap-2.5">
            <Icon name="AlertCircle" size="md" className="shrink-0 text-red-500" />
            <div className="text-xs">
              <span className="block font-black tracking-wider uppercase">
                Nenhuma Consola Activa
              </span>
              <span>
                Não existem consolas activas no catálogo. Todas as novas tentativas de reserva serão
                recusadas.
              </span>
            </div>
          </div>
          <Link href="/backoffice/playstation/catalogo">
            <Button variant="destructive" size="sm" iconRight="ArrowRight">
              Gerir Catálogo
            </Button>
          </Link>
        </div>
      )}

      {/* Contadores Rápidos de Ocorrências Abertas */}
      {dashboard && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-border bg-surface flex items-center justify-between border p-4">
            <div>
              <span className="text-text-muted block text-[11px] font-black tracking-wider uppercase">
                Consolas em Uso
              </span>
              <span className="text-text-primary text-2xl font-black">
                {dashboard.consoles.filter((c) => c.status === "IN_USE").length} /{" "}
                {dashboard.consoles.length}
              </span>
            </div>
            <div className="flex h-10 w-10 items-center justify-center bg-blue-500/15 text-[#2E75FF]">
              <Icon name="Gamepad2" size="md" />
            </div>
          </Card>

          <Card className="border-border bg-surface flex items-center justify-between border p-4">
            <div>
              <span className="text-text-muted block text-[11px] font-black tracking-wider uppercase">
                Devoluções em Atraso
              </span>
              <span
                className={`text-2xl font-black ${
                  dashboard.overdueReturns.length > 0 ? "text-red-500" : "text-text-primary"
                }`}
              >
                {dashboard.overdueReturns.length}
              </span>
            </div>
            <div className="flex h-10 w-10 items-center justify-center bg-red-500/15 text-red-500">
              <Icon name="Clock" size="md" />
            </div>
          </Card>

          <Link href="/backoffice/playstation/denuncias" className="group">
            <Card className="border-border bg-surface flex items-center justify-between border p-4 transition-colors group-hover:border-[#2E75FF]">
              <div>
                <span className="text-text-muted block text-[11px] font-black tracking-wider uppercase">
                  Denúncias Abertas
                </span>
                <span className="text-text-primary text-2xl font-black">
                  {dashboard.openReports}
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center bg-amber-500/15 text-amber-500">
                <Icon name="Flag" size="md" />
              </div>
            </Card>
          </Link>

          <Link href="/backoffice/playstation/incidentes" className="group">
            <Card className="border-border bg-surface flex items-center justify-between border p-4 transition-colors group-hover:border-[#2E75FF]">
              <div>
                <span className="text-text-muted block text-[11px] font-black tracking-wider uppercase">
                  Incidentes Abertos
                </span>
                <span className="text-text-primary text-2xl font-black">
                  {dashboard.openIncidents}
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center bg-purple-500/15 text-purple-500">
                <Icon name="Wrench" size="md" />
              </div>
            </Card>
          </Link>
        </div>
      )}

      {/* Devoluções em Atraso (Secção em Destaque Vermelho) */}
      {dashboard && dashboard.overdueReturns.length > 0 && (
        <Card className="space-y-3 border-2 border-red-500 bg-red-500/5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-black text-red-600 uppercase dark:text-red-400">
              <Icon name="AlertTriangle" size="sm" />
              <span>Devoluções em Atraso ({dashboard.overdueReturns.length})</span>
            </div>
            <span className="text-text-muted text-xs">
              A consola tem de ser devolvida e registada na recepção
            </span>
          </div>

          <div className="bg-surface divide-y divide-red-500/20 border border-red-500/30">
            {dashboard.overdueReturns.map((res) => (
              <div
                key={res.id}
                className="flex flex-col justify-between gap-3 p-3.5 text-xs sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-sm bg-neutral-200 dark:bg-neutral-800">
                    {res.user?.imageUrl ? (
                      <Image
                        src={resolveAvatarUrl(res.user.imageUrl)!}
                        alt={res.user.login}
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
                    <div className="text-text-primary font-black break-words uppercase">
                      {res.user?.displayName || res.user?.login} (@{res.user?.login})
                    </div>
                    <div className="text-text-muted text-[11px]">
                      Consola: {res.console?.name} · Fim previsto: {formatLuandaTime(res.endsAt)}
                    </div>
                  </div>
                </div>

                {canManage && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setSelectedResForReturn(res)}
                      iconLeft="Check"
                    >
                      Registar Devolução
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Estado das Consolas */}
      <div className="space-y-3">
        <h2 className="text-text-primary flex items-center gap-2 text-base font-black tracking-wider uppercase">
          <span className="text-[#2E75FF]">_</span>
          Estado das Consolas
        </h2>

        {dashboard && dashboard.consoles.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dashboard.consoles.map((c) => {
              const res = c.currentReservation;
              return (
                <Card
                  key={c.id}
                  className="border-border bg-surface flex flex-col justify-between space-y-4 border p-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Icon name="Gamepad2" size="sm" className="text-[#2E75FF]" />
                        <span className="text-text-primary font-black tracking-wide uppercase">
                          {c.name}
                        </span>
                      </div>
                      <ConsoleBadge status={c.status} />
                    </div>

                    {c.status === "IN_USE" && res ? (
                      <div className="bg-secondary/50 border-border/60 space-y-2 border p-3 text-xs">
                        <div className="flex items-center gap-3">
                          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-sm bg-neutral-200 dark:bg-neutral-800">
                            {res.user?.imageUrl ? (
                              <Image
                                src={resolveAvatarUrl(res.user.imageUrl)!}
                                alt={res.user.login}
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
                          <div className="min-w-0">
                            <div className="text-text-primary truncate font-bold">
                              {res.user?.displayName || res.user?.login}
                            </div>
                            <div className="text-text-muted truncate text-[11px]">
                              @{res.user?.login}
                            </div>
                          </div>
                        </div>

                        <div className="text-text-secondary border-border/40 flex justify-between border-t pt-1 text-[11px]">
                          <span>
                            Jogo: <strong>{res.game?.title || "Geral"}</strong>
                          </span>
                          <span>
                            Fim: <strong>{formatLuandaTime(res.endsAt)}</strong>
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-text-muted py-6 text-center text-xs">
                        Consola livre e disponível para levantamento
                      </div>
                    )}
                  </div>

                  {canManage && c.status === "IN_USE" && res && (
                    <div className="border-border grid grid-cols-2 gap-2 border-t pt-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedResForExtend(res)}
                        iconLeft="Clock"
                      >
                        Prolongar
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setSelectedResForReturn(res)}
                        iconLeft="Check"
                      >
                        Devolução
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
        {dashboard && dashboard.consoles.length === 0 && (
          <div className="border-border bg-surface text-text-muted border p-8 text-center text-xs">
            Nenhuma consola registada.
          </div>
        )}
        {!dashboard && !isLoading && (
          <div className="border-border bg-surface text-text-muted border p-8 text-center text-xs">
            Nenhum dado do painel disponível.
          </div>
        )}
      </div>

      {/* Reservas Agendadas para Hoje */}
      <div className="space-y-3 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-text-primary flex items-center gap-2 text-base font-black tracking-wider uppercase">
            <span className="text-[#2E75FF]">_</span>
            Reservas de Hoje ({dashboard?.upcomingToday.length ?? 0})
          </h2>
          <Link
            href="/backoffice/playstation/reservas"
            className="text-xs font-bold text-[#2E75FF] hover:underline"
          >
            Ver todas as reservas &rarr;
          </Link>
        </div>

        {dashboard && (
          <div className="border-border bg-surface overflow-hidden border">
            {dashboard.upcomingToday.length === 0 ? (
              <div className="text-text-muted p-8 text-center text-xs">
                Nenhuma reserva prevista para o dia de hoje.
              </div>
            ) : (
              <div className="divide-border divide-y">
                {dashboard.upcomingToday.map((res) => {
                  const canCheckOut = isCheckOutWindowOpen(res.startsAt);
                  return (
                    <div
                      key={res.id}
                      className="flex flex-col justify-between gap-3 p-3.5 text-xs sm:p-4 md:flex-row md:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="bg-secondary border-border min-w-[70px] shrink-0 border px-2.5 py-1.5 text-center">
                          <span className="text-text-primary block font-mono text-sm font-black">
                            {formatLuandaTime(res.startsAt)}
                          </span>
                          <span className="text-text-muted block text-[10px]">
                            até {formatLuandaTime(res.endsAt)}
                          </span>
                        </div>

                        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-sm bg-neutral-200 dark:bg-neutral-800">
                          {res.user?.imageUrl ? (
                            <Image
                              src={resolveAvatarUrl(res.user.imageUrl)!}
                              alt={res.user.login}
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
                          <div className="text-text-primary flex flex-wrap items-center gap-x-2 font-black uppercase">
                            <span>{res.user?.displayName || res.user?.login}</span>
                            <span className="text-text-muted font-mono font-normal">
                              @{res.user?.login}
                            </span>
                          </div>
                          <div className="text-text-secondary text-[11px]">
                            {res.console?.name} · Jogo: {res.game?.title || "Livre"}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <ReservationBadge status={res.status} />
                        {canManage && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedResForCancel(res)}
                              iconLeft="X"
                            >
                              Cancelar
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => setSelectedResForCheckOut(res)}
                              disabled={!canCheckOut}
                              title={
                                !canCheckOut
                                  ? "Disponível apenas entre 10 minutos antes do início e até ao fim da tolerância de falta."
                                  : undefined
                              }
                              iconLeft="CheckSquare"
                            >
                              Entregar Consola
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Faltas por Marcar */}
      {dashboard && dashboard.awaitingNoShow.length > 0 && (
        <Card className="space-y-3 border border-amber-500/40 bg-amber-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 font-black text-amber-700 uppercase dark:text-amber-400">
              <Icon name="AlertTriangle" size="xs" />
              Tolerância de Levantamento Expirada ({dashboard.awaitingNoShow.length})
            </span>
            <span className="text-text-muted">
              O sistema também marca automaticamente a cada 5 min
            </span>
          </div>

          <div className="divide-border bg-surface border-border divide-y border">
            {dashboard.awaitingNoShow.map((res) => (
              <div key={res.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                <div className="min-w-0">
                  <span className="text-text-primary font-black uppercase">
                    {res.user?.displayName || res.user?.login} (@{res.user?.login})
                  </span>
                  <span className="text-text-muted block text-[11px]">
                    Início: {formatLuandaTime(res.startsAt)} · Consola: {res.console?.name}
                  </span>
                </div>
                {canManage && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setSelectedResForNoShow(res)}
                    iconLeft="UserX"
                  >
                    Marcar Falta
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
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

      {/* Toast Feedback */}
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
