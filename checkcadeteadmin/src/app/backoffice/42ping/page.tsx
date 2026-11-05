"use client";

import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { FeedbackVisitas, type EventoResumo } from "@/components/events/FeedbackVisitas";
import {
  deleteVisitFeedback,
  fetchAllVisitFeedbackEvents,
  fetchAllVisitFeedbacksWithDetails,
  fetchVisitFeedbackSummary,
  paraAvaliacaoVisita,
  syncVisitFeedbacks,
} from "@/lib/visit-feedback/client";
import type { VisitFeedbackInviteStats, VisitFeedbackSyncResult } from "@/lib/visit-feedback/types";
import type { AvaliacaoVisita } from "@/lib/feedback-visitas";
import { can } from "@/lib/auth/permissions";
import { ApiError } from "@/lib/http/errors";
import { useAuthStore } from "@/store/auth-store";

type ModuleTab = "feedback";

const TABS: { id: ModuleTab; label: string; icon: string }[] = [
  { id: "feedback", label: "Feedback dos Convidados", icon: "MessageSquare" },
];

const mensagemDeErro = (erro: unknown, alternativa: string) => {
  if (erro instanceof ApiError) {
    const msg = erro.payload?.message;
    if (Array.isArray(msg)) return msg.join(" · ");
    return msg || erro.message;
  }
  return erro instanceof Error ? erro.message : alternativa;
};

/**
 * Módulo 42ping — o que chega do site público de parcerias.
 *
 * Vivia dentro da gestão de eventos, mas são coisas diferentes: ali gerem-se
 * eventos e participantes; aqui lê-se o que as organizações visitantes
 * escreveram no formulário do 42ping. Separá-lo deixa a gestão de eventos
 * focada na operação e dá a este módulo espaço para crescer.
 *
 * As avaliações vêm do backend, que as sincroniza do 42Ping de hora a hora
 * (ou a pedido, pelo botão "Sincronizar", para quem pode gerir o 42ping).
 */
export default function PingPage() {
  // Sincronizar e remover exigem VISIT_FEEDBACK:MANAGE na API (não só ADMIN).
  const canManage = useAuthStore((s) => can(s.user, "VISIT_FEEDBACK", "MANAGE"));
  const [activeTab, setActiveTab] = useState<ModuleTab>("feedback");

  const [eventos, setEventos] = useState<EventoResumo[]>([]);
  const [isLoadingEventos, setIsLoadingEventos] = useState(true);
  const [eventosError, setEventosError] = useState<string | null>(null);

  const [avaliacoes, setAvaliacoes] = useState<AvaliacaoVisita[]>([]);
  const [isLoadingAvaliacoes, setIsLoadingAvaliacoes] = useState(true);
  const [avaliacoesError, setAvaliacoesError] = useState<string | null>(null);

  const [convites, setConvites] = useState<VisitFeedbackInviteStats | null>(null);

  // Evento aberto a partir da tabela de eventos (separador Avaliações).
  // `null` é a vista geral; `""` são as avaliações sem evento associado.
  const [eventoAberto, setEventoAberto] = useState<string | null>(null);
  const [convitesDoEvento, setConvitesDoEvento] = useState<VisitFeedbackInviteStats | null>(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<VisitFeedbackSyncResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const carregarEventos = useCallback(async () => {
    setIsLoadingEventos(true);
    setEventosError(null);
    try {
      // GET /visit-feedback/events: só exige VISIT_FEEDBACK, como o resto da
      // página (GET /managed-events exigiria também MANAGED_EVENTS).
      const lista = await fetchAllVisitFeedbackEvents();
      setEventos((lista ?? []).map((e) => ({ id: e.id, nome: e.name, data: e.date })));
    } catch (erro) {
      setEventos([]);
      setEventosError(mensagemDeErro(erro, "Não foi possível carregar os eventos."));
    } finally {
      setIsLoadingEventos(false);
    }
  }, []);

  const carregarAvaliacoes = useCallback(async () => {
    setIsLoadingAvaliacoes(true);
    setAvaliacoesError(null);
    try {
      const [detalhes, resumo] = await Promise.all([
        fetchAllVisitFeedbacksWithDetails(),
        // O resumo só serve aqui para a taxa de resposta aos links; se falhar,
        // as avaliações continuam a ser mostradas.
        fetchVisitFeedbackSummary().catch(() => null),
      ]);
      setAvaliacoes((detalhes ?? []).map(paraAvaliacaoVisita));
      setConvites(resumo?.invites ?? null);
    } catch (erro) {
      setAvaliacoes([]);
      setAvaliacoesError(mensagemDeErro(erro, "Não foi possível carregar as avaliações."));
    } finally {
      setIsLoadingAvaliacoes(false);
    }
  }, []);

  useEffect(() => {
    let cancelado = false;
    // Adiado para um microtask para não chamar setState de forma síncrona
    // dentro do efeito (react-hooks/set-state-in-effect), como nas restantes
    // listagens.
    void Promise.resolve().then(() => {
      if (cancelado) return;
      void carregarEventos();
      void carregarAvaliacoes();
    });
    return () => {
      cancelado = true;
    };
  }, [carregarEventos, carregarAvaliacoes]);

  const sincronizar = async () => {
    setIsSyncing(true);
    setSyncError(null);
    setSyncResult(null);
    try {
      const resultado = await syncVisitFeedbacks();
      setSyncResult(resultado);
      if (resultado.synced > 0) void carregarAvaliacoes();
    } catch (erro) {
      setSyncError(mensagemDeErro(erro, "Não foi possível sincronizar com o 42Ping."));
    } finally {
      setIsSyncing(false);
    }
  };

  // A taxa de resposta aos links do evento aberto vem do resumo do servidor,
  // filtrado por esse evento.
  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(async () => {
      if (cancelado) return;
      setConvitesDoEvento(null);
      if (!eventoAberto) return;
      const resumo = await fetchVisitFeedbackSummary({ managedEventId: eventoAberto }).catch(
        () => null,
      );
      if (!cancelado) setConvitesDoEvento(resumo?.invites ?? null);
    });
    return () => {
      cancelado = true;
    };
  }, [eventoAberto]);

  const nomeDoEventoAberto =
    eventoAberto === null
      ? ""
      : eventoAberto === ""
        ? "Sem evento associado"
        : (eventos.find((e) => e.id === eventoAberto)?.nome ?? "Evento");

  const removerAvaliacao = async (avaliacao: AvaliacaoVisita) => {
    try {
      await deleteVisitFeedback(avaliacao.id);
    } catch (erro) {
      throw new Error(mensagemDeErro(erro, "Não foi possível remover a avaliação."));
    }
    setAvaliacoes((prev) => prev.filter((a) => a.id !== avaliacao.id));
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div
        className="border-module-deep-border bg-module-deep relative overflow-hidden border p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="bg-module-deep-accent absolute top-0 bottom-0 left-0 w-2" />
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(ellipse at 85% 20%, var(--color-module-accent) 0%, transparent 60%), linear-gradient(115deg, transparent 40%, var(--color-module-mid) 40%, var(--color-module-mid) 60%, transparent 60%)",
          }}
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="brand" icon="Globe">
                Site de Parcerias
              </Badge>
              <span className="text-module-deep-accent text-xs font-extrabold tracking-widest uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-module-deep-accent">_</span>42PING
            </h1>
            <p className="text-module-deep-fg mt-1 max-w-[52rem] text-xs leading-relaxed sm:mt-2 sm:text-sm">
              O que chega do site público de parcerias — as avaliações que as organizações deixam
              depois de visitarem o campus, com análise e relatório de apoio à decisão.
            </p>

            {/* Quick stats strip */}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-xs">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="bg-module-deep-accent h-2 w-2 rounded-full" />
                <span className="font-bold">{avaliacoes.length}</span> avaliações recebidas
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                <span className="font-bold">{eventos.length}</span> eventos registados
              </div>
              {convites?.responseRate !== undefined && convites.responseRate !== null && (
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/90 backdrop-blur-xs">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="font-bold">{convites.responseRate}%</span> taxa de resposta
                </div>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button
              variant="outline"
              size="sm"
              iconLeft={isLoadingAvaliacoes ? "Loader" : "RefreshCw"}
              onClick={() => void carregarAvaliacoes()}
              disabled={isLoadingAvaliacoes}
              className={isLoadingAvaliacoes ? "animate-pulse" : ""}
            >
              Actualizar
            </Button>
            {canManage && (
              <Button
                variant="brand"
                size="sm"
                iconLeft={isSyncing ? "Loader" : "Download"}
                onClick={() => void sincronizar()}
                disabled={isSyncing}
                className={
                  isSyncing
                    ? "shadow-module-accent/20 animate-pulse shadow-lg"
                    : "shadow-module-accent/20 shadow-lg"
                }
                title="Importa já as avaliações novas do 42Ping (corre também de hora a hora)."
              >
                {isSyncing ? "A sincronizar…" : "Sincronizar com 42Ping"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {(syncResult || syncError) && (
        <div
          className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 shadow-sm backdrop-blur-md ${
            syncError || (syncResult && syncResult.failed > 0)
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          <div className="flex min-w-0 items-start gap-3">
            <Icon
              name={syncError ? "XCircle" : "CheckCircle2"}
              size="md"
              className={`mt-0.5 shrink-0 ${syncError ? "text-red-400" : "text-emerald-400"}`}
            />
            <div>
              <p className="text-text-primary text-sm font-bold">
                {syncError ??
                  (syncResult!.found === 0
                    ? "Sincronização concluída com sucesso"
                    : `Sincronização concluída: ${syncResult!.synced} de ${syncResult!.found} avaliação(ões) importada(s)`)}
              </p>
              {!syncError && syncResult && (
                <p className="text-text-secondary mt-0.5 text-xs">
                  {syncResult.found === 0
                    ? "Não havia avaliações novas pendentes no 42Ping."
                    : syncResult.failed > 0
                      ? `${syncResult.failed} avaliação(ões) falharam ao importar.`
                      : "Todas as novas avaliações foram sincronizadas e integradas no painel."}
                </p>
              )}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            iconLeft="X"
            onClick={() => {
              setSyncResult(null);
              setSyncError(null);
            }}
            className="shrink-0"
          >
            Fechar
          </Button>
        </div>
      )}

      {/* Navegação do módulo */}
      <div className="border-border/60 flex flex-wrap items-center gap-2 border-b pb-px">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-black tracking-wider uppercase transition-colors ${
              activeTab === tab.id
                ? "text-brand-on-surface dark:text-module-accent border-module-accent border-b-2"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Icon name={tab.icon} size="xs" />
            {tab.label}
            <span
              className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${
                activeTab === tab.id
                  ? "bg-module-accent/15 text-brand-on-surface dark:text-module-accent"
                  : "bg-secondary/40 text-text-muted"
              }`}
            >
              {avaliacoes.length}
            </span>
          </button>
        ))}
      </div>

      {eventosError && (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <div className="flex min-w-0 items-start gap-3">
            <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
            <p className="text-text-primary text-sm">
              <span className="font-bold">{eventosError}</span>
              <span className="text-text-secondary mt-0.5 block text-xs">
                O filtro por evento fica indisponível, mas as avaliações continuam a ser mostradas.
              </span>
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            iconLeft={isLoadingEventos ? "Loader" : "RefreshCw"}
            onClick={() => void carregarEventos()}
            disabled={isLoadingEventos}
            className={`shrink-0 ${isLoadingEventos ? "animate-pulse" : ""}`}
          >
            Tentar de novo
          </Button>
        </div>
      )}

      {activeTab === "feedback" && (
        <>
          {eventoAberto !== null && (
            <Card
              elevation="sm"
              radius="lg"
              className="border-border/60 bg-surface/90 border-l-module-accent border-l-4 shadow-sm"
            >
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="bg-module-accent/15 ring-module-accent/30 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1">
                    <Icon name="Calendar" size="sm" className="text-module-on-surface" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-module-on-surface text-[10px] font-black tracking-wider uppercase">
                      Filtro de Evento Ativo
                    </p>
                    <p className="text-text-primary truncate text-lg font-black tracking-tight">
                      {nomeDoEventoAberto}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="ArrowLeft"
                  onClick={() => setEventoAberto(null)}
                  className="hover:border-module-accent/50"
                >
                  Voltar a todos os eventos
                </Button>
              </CardContent>
            </Card>
          )}

          <ResumoDosLinks stats={eventoAberto === null ? convites : convitesDoEvento} />

          {avaliacoesError ? (
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
                <p className="text-text-primary text-sm font-bold">{avaliacoesError}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                iconLeft="RefreshCw"
                onClick={() => void carregarAvaliacoes()}
                className="shrink-0"
              >
                Tentar de novo
              </Button>
            </div>
          ) : isLoadingAvaliacoes && avaliacoes.length === 0 ? (
            <Card elevation="md" radius="lg" cutCorner className="border-border/60">
              <CardContent className="flex flex-col items-center gap-3 p-16 text-center">
                <Icon name="Loader2" size="xl" className="text-module-accent animate-spin" />
                <p className="text-text-secondary text-sm font-bold">A carregar as avaliações…</p>
                <p className="text-text-muted text-xs">A ler dados sincronizados do 42Ping</p>
              </CardContent>
            </Card>
          ) : eventoAberto === null ? (
            <FeedbackVisitas
              key="geral"
              avaliacoes={avaliacoes}
              eventos={eventos}
              escopo="geral"
              nomeDoAmbito="Todos os eventos — 42 Luanda"
              onRemover={canManage ? removerAvaliacao : undefined}
              onAbrirEvento={setEventoAberto}
            />
          ) : (
            <FeedbackVisitas
              key={`evento-${eventoAberto}`}
              avaliacoes={avaliacoes.filter((a) => a.eventoId === eventoAberto)}
              eventos={eventos}
              escopo="evento"
              nomeDoAmbito={nomeDoEventoAberto}
              onRemover={canManage ? removerAvaliacao : undefined}
            />
          )}
        </>
      )}
    </div>
  );
}

/** Faixa com o estado dos links de avaliação (gerados, respondidos, taxa). */
function ResumoDosLinks({ stats }: { stats: VisitFeedbackInviteStats | null }) {
  if (!stats || stats.sent === 0) return null;
  return (
    <Card elevation="sm" radius="lg" className="border-border/60 bg-surface/90 shadow-sm">
      <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-module-accent/15 ring-module-accent/30 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1">
            <Icon name="Link2" size="sm" className="text-module-on-surface" />
          </div>
          <div>
            <span className="text-module-on-surface text-[10px] font-black tracking-widest uppercase">
              Links de Avaliação
            </span>
            <p className="text-text-primary text-sm font-bold">
              Desempenho dos convites enviados aos visitantes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="border-border/50 bg-secondary/20 rounded-lg border px-3 py-1.5">
            <span className="text-text-muted block text-[10px] font-bold uppercase">Gerados</span>
            <span className="text-text-primary text-sm font-black">{stats.sent}</span>
          </div>
          <div className="border-border/50 bg-secondary/20 rounded-lg border px-3 py-1.5">
            <span className="text-text-muted block text-[10px] font-bold uppercase">
              Respondidos
            </span>
            <span className="text-sm font-black text-emerald-400">{stats.answered}</span>
          </div>
          <div className="border-border/50 bg-secondary/20 rounded-lg border px-3 py-1.5">
            <span className="text-text-muted block text-[10px] font-bold uppercase">
              A aguardar
            </span>
            <span className="text-sm font-black text-amber-400">{stats.pending}</span>
          </div>
          <div className="border-border/50 bg-secondary/20 rounded-lg border px-3 py-1.5">
            <span className="text-text-muted block text-[10px] font-bold uppercase">Expirados</span>
            <span className="text-sm font-black text-red-400">{stats.expired}</span>
          </div>
          <div className="border-border/50 bg-secondary/30 rounded-lg border px-3 py-1.5">
            <span className="text-text-muted block text-[10px] font-bold uppercase">
              Taxa de resposta
            </span>
            <span className="text-module-on-surface text-sm font-black">
              {stats.responseRate !== null ? `${stats.responseRate}%` : "—"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
