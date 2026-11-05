"use client";

// ---------------------------------------------------------------------------
// Tabela de eventos do separador Avaliações (42Ping, âmbito geral).
//
// Os eventos vêm paginados de `GET /visit-feedback/events` (permissão
// VISIT_FEEDBACK, a mesma do resto do 42Ping), com os filtros que o backend
// aceita (pesquisa, estado, tipo e intervalo de datas). Os números de
// avaliação de cada linha são contados sobre as avaliações já carregadas, que
// chegam com os filtros de pesquisa/interesse/sector aplicados.
// ---------------------------------------------------------------------------

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ESTADO_POR_STATUS } from "@/lib/managed-events/mapper";
import { MANAGED_EVENT_STATUSES, type ManagedEventStatus } from "@/lib/managed-events/types";
import { fetchVisitFeedbackEvents } from "@/lib/visit-feedback/client";
import type {
  VisitFeedbackEvent,
  VisitFeedbackEventListResponse,
} from "@/lib/visit-feedback/types";
import { EVENT_TYPES } from "@/lib/managed-events/constants";
import { analisarFeedback, formatarData, type AvaliacaoVisita } from "@/lib/feedback-visitas";
import { ApiError } from "@/lib/http/errors";

const PER_PAGE = 10;

const STATUS_VARIANT: Record<ManagedEventStatus, BadgeVariant> = {
  PLANNED: "info",
  ACTIVE: "success",
  CONCLUDED: "secondary",
  CANCELLED: "error",
};

const npsVariant = (score: number): BadgeVariant =>
  score >= 50 ? "success" : score >= 0 ? "warning" : "error";

const mensagemDeErro = (erro: unknown) => {
  if (erro instanceof ApiError) {
    const msg = erro.payload?.message;
    if (Array.isArray(msg)) return msg.join(" · ");
    return msg || erro.message;
  }
  return erro instanceof Error ? erro.message : "Não foi possível carregar os eventos.";
};

/** Data do input (AAAA-MM-DD, hora local) para o ISO que o DTO espera. */
const inicioDoDia = (d: string) => (d ? new Date(`${d}T00:00:00`).toISOString() : undefined);
const fimDoDia = (d: string) => (d ? new Date(`${d}T23:59:59.999`).toISOString() : undefined);

interface NumerosDoEvento {
  total: number;
  mediaNotaGeral: number;
  nps: { score: number; respostas: number };
  interessados: number;
  ultima: string;
}

export interface EventosAvaliadosTableProps {
  avaliacoes: AvaliacaoVisita[];
  onAbrirEvento: (eventoId: string) => void;
}

export function EventosAvaliadosTable({ avaliacoes, onAbrirEvento }: EventosAvaliadosTableProps) {
  const [page, setPage] = useState(1);
  const [pesquisa, setPesquisa] = useState("");
  const [pesquisaAplicada, setPesquisaAplicada] = useState("");
  const [estado, setEstado] = useState<ManagedEventStatus | "all">("all");
  const [tipo, setTipo] = useState("all");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");

  const [resposta, setResposta] = useState<VisitFeedbackEventListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Pesquisa com atraso, para não disparar um pedido por tecla.
  useEffect(() => {
    const t = setTimeout(() => {
      setPesquisaAplicada(pesquisa.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [pesquisa]);

  const carregar = useCallback(async () => {
    setIsLoading(true);
    setErro(null);
    try {
      setResposta(
        await fetchVisitFeedbackEvents({
          page,
          perPage: PER_PAGE,
          search: pesquisaAplicada || undefined,
          status: estado === "all" ? undefined : estado,
          type: tipo === "all" ? undefined : tipo,
          dateFrom: inicioDoDia(de),
          dateTo: fimDoDia(ate),
        }),
      );
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setIsLoading(false);
    }
  }, [page, pesquisaAplicada, estado, tipo, de, ate]);

  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) void carregar();
    });
    return () => {
      cancelado = true;
    };
  }, [carregar]);

  const numerosPorEvento = useMemo(() => {
    const grupos = new Map<string, AvaliacaoVisita[]>();
    avaliacoes.forEach((a) => {
      const lista = grupos.get(a.eventoId) ?? [];
      lista.push(a);
      grupos.set(a.eventoId, lista);
    });
    const mapa = new Map<string, NumerosDoEvento>();
    grupos.forEach((lista, id) => {
      const analise = analisarFeedback(lista);
      mapa.set(id, {
        total: lista.length,
        mediaNotaGeral: analise.mediaNotaGeral,
        nps: analise.nps,
        interessados: analise.parceria.interessados,
        ultima: lista.reduce((max, a) => (a.submetidoEm > max ? a.submetidoEm : max), ""),
      });
    });
    return mapa;
  }, [avaliacoes]);

  const semEvento = numerosPorEvento.get("");

  const temFiltro =
    pesquisa.trim() !== "" || estado !== "all" || tipo !== "all" || de !== "" || ate !== "";

  const limpar = () => {
    setPesquisa("");
    setPesquisaAplicada("");
    setEstado("all");
    setTipo("all");
    setDe("");
    setAte("");
    setPage(1);
  };

  const mudar =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  const eventos: VisitFeedbackEvent[] = resposta?.data ?? [];
  const pagination = resposta?.pagination;

  return (
    <Card elevation="md" radius="lg" cutCorner className="border-border/60 bg-surface/90 shadow-sm">
      <CardHeader className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>EVENTOS{pagination ? ` (${pagination.total})` : ""}</CardTitle>
            <CardDescription>
              Clique num evento para abrir as informações específicas dele — resumo, avaliações,
              oportunidades e relatório.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            iconLeft={isLoading ? "Loader" : "RefreshCw"}
            onClick={() => void carregar()}
            disabled={isLoading}
          >
            Actualizar
          </Button>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="min-w-0 flex-1 lg:min-w-[16rem]">
            <Input
              iconLeft="Search"
              placeholder="Pesquisar por nome, organização ou local…"
              value={pesquisa}
              onChange={(e) => setPesquisa(e.target.value)}
            />
          </div>
          <div className="w-full lg:w-44">
            <Select
              value={estado}
              onChange={mudar((v: string) => setEstado(v as ManagedEventStatus | "all"))}
              options={[
                { value: "all", label: "Todos os estados" },
                ...MANAGED_EVENT_STATUSES.map((s) => ({ value: s, label: ESTADO_POR_STATUS[s] })),
              ]}
              variant="underlined"
            />
          </div>
          <div className="w-full lg:w-52">
            <Select
              value={tipo}
              onChange={mudar(setTipo)}
              options={[
                { value: "all", label: "Todos os tipos" },
                ...EVENT_TYPES.map((t) => ({ value: t, label: t })),
              ]}
              variant="underlined"
            />
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 sm:flex">
            <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
              De
            </span>
            <Input
              type="date"
              value={de}
              max={ate || undefined}
              onChange={(e) => mudar(setDe)(e.target.value)}
              aria-label="Data inicial"
            />
            <span className="text-text-muted text-[10px] font-black tracking-wider uppercase">
              até
            </span>
            <Input
              type="date"
              value={ate}
              min={de || undefined}
              onChange={(e) => mudar(setAte)(e.target.value)}
              aria-label="Data final"
            />
          </div>
          {temFiltro && (
            <Button variant="ghost" size="sm" iconLeft="X" onClick={limpar}>
              Limpar
            </Button>
          )}
        </div>

        {erro && (
          <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-3">
            <Icon name="XCircle" size="sm" className="mt-0.5 shrink-0 text-red-500" />
            <p className="text-text-primary text-sm">{erro}</p>
          </div>
        )}
      </CardHeader>

      <CardContent className="border-border/50 overflow-x-auto border-t p-0">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-secondary/30 text-text-secondary border-border/60 border-b text-xs font-black tracking-wider uppercase">
            <tr>
              <th className="px-5 py-3.5">Evento</th>
              <th className="px-5 py-3.5">Data</th>
              <th className="px-5 py-3.5">Estado</th>
              <th className="px-5 py-3.5">Avaliações</th>
              <th className="px-5 py-3.5">Nota geral</th>
              <th className="px-5 py-3.5">NPS</th>
              <th className="px-5 py-3.5">Interessados</th>
              <th className="px-5 py-3.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-border/40 divide-y">
            {isLoading && eventos.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-text-muted px-5 py-10 text-center text-sm">
                  <span className="inline-flex items-center gap-2">
                    <Icon name="Loader" size="sm" className="text-module-accent animate-spin" />A
                    carregar eventos…
                  </span>
                </td>
              </tr>
            ) : eventos.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-text-muted px-5 py-10 text-center text-sm">
                  {temFiltro
                    ? "Nenhum evento corresponde aos filtros."
                    : "Nenhum evento registado."}
                </td>
              </tr>
            ) : (
              eventos.map((e) => {
                const n = numerosPorEvento.get(e.id);
                return (
                  <tr
                    key={e.id}
                    onClick={() => onAbrirEvento(e.id)}
                    className={`hover:bg-secondary/25 cursor-pointer transition-colors duration-150 ${
                      isLoading ? "opacity-60" : ""
                    } text-text-secondary`}
                  >
                    <td className="text-text-primary px-5 py-3.5 font-bold">
                      {e.name}
                      <span className="text-text-muted block text-xs font-normal">
                        {e.type} · {e.organizer}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{formatarData(e.date)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_VARIANT[e.status]} size="sm">
                        {ESTADO_POR_STATUS[e.status]}
                      </Badge>
                    </td>
                    <td className="text-text-primary px-4 py-3 font-bold">{n?.total ?? 0}</td>
                    <td className="px-4 py-3 text-xs">
                      {n && n.mediaNotaGeral > 0 ? `${n.mediaNotaGeral.toFixed(1)}/5` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {n && n.nps.respostas > 0 ? (
                        <Badge variant={npsVariant(n.nps.score)} size="sm">
                          {n.nps.score}
                        </Badge>
                      ) : (
                        <span className="text-text-muted text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{n?.interessados ?? 0}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2"
                        iconRight="ArrowRight"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onAbrirEvento(e.id);
                        }}
                      >
                        Ver evento
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </CardContent>

      {(pagination && pagination.totalPages > 1) || semEvento ? (
        <div className="border-border/50 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            {pagination && (
              <span className="text-text-muted text-xs">
                Página {pagination.page} de {Math.max(1, pagination.totalPages)} ·{" "}
                {pagination.total} evento(s)
              </span>
            )}
            {semEvento && (
              <Button
                variant="ghost"
                size="sm"
                iconLeft="Inbox"
                onClick={() => onAbrirEvento("")}
                title="Avaliações cujo evento já não existe ou não foi associado"
              >
                {semEvento.total} avaliação(ões) sem evento associado
              </Button>
            )}
          </div>
          {pagination && pagination.totalPages > 1 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                iconLeft="ChevronLeft"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!pagination.hasPreviousPage || isLoading}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                iconRight="ChevronRight"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.hasNextPage || isLoading}
              >
                Seguinte
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </Card>
  );
}
