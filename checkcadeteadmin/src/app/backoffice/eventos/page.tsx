"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Col, Grid } from "@/components/layout/Grid";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table } from "@/components/ui/Table";
import { ViewToggle, type ListView } from "@/components/ui/ViewToggle";
import { fetchEvents } from "@/lib/events/client";
import { buildEventRangeBegin, type Event } from "@/lib/events/types";
import type { PaginatedResponse } from "@/lib/http/pagination";

const PER_PAGE = 12;

const EVENT_KIND_LABELS: Record<string, string> = {
  event: "Evento",
  workshop: "Workshop",
  competition: "Competição",
  meeting: "Reunião",
  exam: "Exame",
  conference: "Conferência",
  rush: "Rush",
  association: "Associação",
  other: "Outro",
};

function getKindLabel(kind: string): string {
  return EVENT_KIND_LABELS[kind] || kind;
}

// Datas da Intra vêm em UTC; mostram-se sempre na hora de Luanda.
const TIME_ZONE = "Africa/Luanda";

function formatDateTime(beginAt: string, endAt: string): { date: string; time: string } {
  const begin = new Date(beginAt);
  const end = new Date(endAt);
  const timeOptions: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  };
  return {
    date: begin.toLocaleDateString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: TIME_ZONE,
    }),
    time: `${begin.toLocaleTimeString("pt-PT", timeOptions)} - ${end.toLocaleTimeString("pt-PT", timeOptions)}`,
  };
}

export default function EventosPage() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PaginatedResponse<Event> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eventView, setEventView] = useState<ListView>("table");
  // Filtro por data de início do evento (`range[begin_at]` do Intra).
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);
  /** Só aplicado quando ambas as pontas estão preenchidas e válidas. */
  const [appliedRange, setAppliedRange] = useState<string | undefined>(undefined);

  const loadEvents = useCallback(() => {
    setIsLoading(true);
    setError(null);

    fetchEvents({ page, perPage: PER_PAGE, rangeBegin: appliedRange })
      .then(setResult)
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [page, appliedRange]);

  useEffect(() => {
    let cancelled = false;
    // Adiado para um microtask para não chamar setState de forma síncrona
    // dentro do efeito (react-hooks/set-state-in-effect), como nas restantes
    // listagens. O guard evita ainda escrever estado depois de desmontar.
    void Promise.resolve().then(() => {
      if (!cancelled) loadEvents();
    });
    return () => {
      cancelled = true;
    };
  }, [loadEvents]);

  const events = result?.data ?? [];
  const pagination = result?.pagination;

  const { mostParticipated, leastParticipated } = useMemo(() => {
    const pageEvents = result?.data ?? [];
    if (pageEvents.length === 0) return { mostParticipated: null, leastParticipated: null };

    let most = pageEvents[0];
    let least = pageEvents[0];

    for (const event of pageEvents) {
      if ((event.subscribers ?? 0) > (most.subscribers ?? 0)) most = event;
      if ((event.subscribers ?? 0) < (least.subscribers ?? 0)) least = event;
    }

    return { mostParticipated: most, leastParticipated: least };
  }, [result]);

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* 42 Luanda Watermark */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-128 w-128 opacity-[0.08] sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
      </svg>

      {/* Hero Banner 42 Luanda */}
      <div
        className="relative overflow-hidden border border-[#3E1C7E] bg-brand-purple p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="absolute top-0 bottom-0 left-0 w-2 bg-brand-turquoise" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="brand" icon="Calendar">
                Agenda Oficial
              </Badge>
              <span className="text-xs font-extrabold tracking-widest text-brand-turquoise uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-brand-turquoise">_</span>EVENTOS
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Eventos do campus sincronizados diretamente do Intra.
            </p>
          </div>
        </div>
      </div>

      <div className="text-text-secondary flex items-center gap-2 text-xs font-bold uppercase">
        <Icon name="Info" size="xs" className="shrink-0 text-brand-turquoise" />
        Participação calculada com base nos eventos desta página ({PER_PAGE} por página)
      </div>

      <Grid cols={12} gap="lg">
        <Col span={12} mdSpan={4}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-text-primary text-sm font-black uppercase">
                Eventos Totais
              </CardTitle>
              <Icon name="Calendar" size="md" className="text-brand-turquoise" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-black text-brand-purple-vibrant dark:text-brand-turquoise">
                {pagination?.total ?? "—"}
              </div>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} mdSpan={4}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-text-primary text-sm font-black uppercase">
                Maior Participação
              </CardTitle>
              <Icon name="TrendingUp" size="md" className="text-brand-turquoise" />
            </CardHeader>
            <CardContent>
              {mostParticipated ? (
                <>
                  <div className="text-3xl font-black text-brand-purple-vibrant dark:text-brand-turquoise">
                    {mostParticipated.subscribers ?? 0} inscritos
                  </div>
                  <p className="text-text-secondary mt-1 truncate text-xs font-bold">
                    {mostParticipated.name}
                  </p>
                </>
              ) : (
                <div className="text-3xl font-black text-brand-purple-vibrant dark:text-brand-turquoise">—</div>
              )}
            </CardContent>
          </Card>
        </Col>

        <Col span={12} mdSpan={4}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-text-primary text-sm font-black uppercase">
                Menor Participação
              </CardTitle>
              <Icon name="TrendingDown" size="md" className="text-brand-turquoise" />
            </CardHeader>
            <CardContent>
              {leastParticipated ? (
                <>
                  <div className="text-3xl font-black text-brand-purple-vibrant dark:text-brand-turquoise">
                    {leastParticipated.subscribers ?? 0} inscritos
                  </div>
                  <p className="text-text-secondary mt-1 truncate text-xs font-bold">
                    {leastParticipated.name}
                  </p>
                </>
              ) : (
                <div className="text-3xl font-black text-brand-purple-vibrant dark:text-brand-turquoise">—</div>
              )}
            </CardContent>
          </Card>
        </Col>
      </Grid>

      {/* Filtro por data de início do evento (range[begin_at] do Intra) */}
      <div className="border-border/50 flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="event-range-from"
            className="text-text-muted text-xs font-black uppercase"
          >
            Eventos de
          </label>
          <Input
            id="event-range-from"
            type="date"
            value={rangeFrom}
            max={rangeTo || undefined}
            onChange={(event) => {
              setRangeFrom(event.target.value);
              setRangeError(null);
            }}
            className="w-full sm:w-44"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="event-range-to" className="text-text-muted text-xs font-black uppercase">
            até
          </label>
          <Input
            id="event-range-to"
            type="date"
            value={rangeTo}
            min={rangeFrom || undefined}
            onChange={(event) => {
              setRangeTo(event.target.value);
              setRangeError(null);
            }}
            className="w-full sm:w-44"
          />
        </div>
        <Button
          variant="primary"
          size="sm"
          iconLeft="Filter"
          onClick={() => {
            const range = buildEventRangeBegin(rangeFrom, rangeTo);
            if (!range) {
              setRangeError(
                !rangeFrom || !rangeTo
                  ? "Preencha as duas datas para aplicar o filtro."
                  : "A data inicial tem de ser anterior à final.",
              );
              return;
            }
            setRangeError(null);
            setAppliedRange(range);
            setPage(1);
          }}
        >
          Aplicar
        </Button>
        {appliedRange && (
          <Button
            variant="ghost"
            size="sm"
            iconLeft="X"
            onClick={() => {
              setRangeFrom("");
              setRangeTo("");
              setAppliedRange(undefined);
              setRangeError(null);
              setPage(1);
            }}
          >
            Limpar
          </Button>
        )}
        <p className="text-text-muted pb-2 text-xs sm:ml-auto">
          Filtra pela data em que o evento começa.
        </p>
      </div>

      {rangeError && (
        <p className="border border-red-500/40 bg-red-500/10 p-3 text-sm font-bold text-red-400">
          {rangeError}
        </p>
      )}

      <Card elevation="md" radius="lg" cutCorner>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>LISTA DE EVENTOS</CardTitle>
            <CardDescription>
              {pagination
                ? `Mostrando ${events.length === 0 ? 0 : (pagination.page - 1) * pagination.perPage + 1} a ${(pagination.page - 1) * pagination.perPage + events.length} de ${pagination.total} eventos`
                : "A carregar eventos..."}
            </CardDescription>
          </div>
          <ViewToggle value={eventView} onChange={setEventView} />
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 flex flex-wrap items-start gap-2 border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#B91C1C]">
              <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1 wrap-break-word">{error}</div>
              <Button variant="outline" size="sm" onClick={loadEvents}>
                Tentar novamente
              </Button>
            </div>
          )}

          {isLoading && (
            <div className="space-y-3 p-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} height={44} />
              ))}
            </div>
          )}

          {!isLoading && !error && events.length === 0 && (
            <p className="text-text-secondary p-8 text-center text-sm">
              {appliedRange
                ? "Nenhum evento no intervalo de datas selecionado."
                : "Nenhum evento encontrado."}
            </p>
          )}

          {!isLoading && !error && events.length > 0 && (
            <>
              {eventView === "cards" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {events.map((event) => {
                    const { date, time } = formatDateTime(event.beginAt, event.endAt);
                    const lotacao =
                      event.maxPeople && event.maxPeople > 0
                        ? Math.min(
                            100,
                            Math.round(((event.subscribers ?? 0) / event.maxPeople) * 100),
                          )
                        : null;
                    return (
                      <div
                        key={event.id}
                        className="border-border/60 bg-secondary/10 flex flex-col gap-3 border p-4 transition-colors hover:border-brand-turquoise"
                        style={{
                          clipPath:
                            "polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)",
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Badge variant="brand" size="sm">
                            {getKindLabel(event.kind)}
                          </Badge>
                          <span className="text-text-muted shrink-0 text-xs font-bold">{date}</span>
                        </div>

                        <div
                          className="text-text-primary line-clamp-2 font-black"
                          title={event.name}
                        >
                          {event.name}
                        </div>

                        <div className="text-text-secondary flex flex-col gap-1 text-xs">
                          <span className="flex items-center gap-2">
                            <Icon name="Clock" size="xs" className="shrink-0 text-brand-turquoise" />
                            {time}
                          </span>
                          <span className="flex items-center gap-2">
                            <Icon name="MapPin" size="xs" className="shrink-0 text-brand-turquoise" />
                            <span className="truncate" title={event.location}>
                              {event.location || "Sem local definido"}
                            </span>
                          </span>
                        </div>

                        <div className="border-border/50 border-t pt-3">
                          <div className="flex items-baseline justify-between">
                            <span className="text-text-muted text-xs font-bold uppercase">
                              Inscritos
                            </span>
                            <span className="text-text-primary text-sm font-black">
                              {event.subscribers ?? 0}
                              <span className="text-text-muted font-normal">
                                {" / "}
                                {event.maxPeople ?? "sem limite"}
                              </span>
                            </span>
                          </div>
                          {lotacao !== null && (
                            <div className="bg-secondary/30 mt-2 h-1.5 w-full overflow-hidden">
                              <div
                                className="h-full bg-brand-turquoise transition-all"
                                style={{ width: `${lotacao}%` }}
                              />
                            </div>
                          )}
                        </div>

                        <Link
                          href={`/backoffice/eventos/${event.id}`}
                          className="border-border/50 mt-auto border-t pt-3"
                        >
                          <Button variant="ghost" size="sm" iconLeft="Eye" className="w-full">
                            Ver detalhes
                          </Button>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="w-full">
                  <Table
                    data={events}
                    keyExtractor={(event) => String(event.id)}
                    columns={[
                      {
                        key: "name",
                        header: "Nome do Evento",
                        render: (event) => (
                          <span className="text-text-primary font-bold">{event.name}</span>
                        ),
                      },
                      {
                        key: "beginAt",
                        header: "Data e Horário",
                        render: (event) => {
                          const { date, time } = formatDateTime(event.beginAt, event.endAt);
                          return (
                            <span>
                              {date} <span className="text-text-secondary">• {time}</span>
                            </span>
                          );
                        },
                      },
                      {
                        key: "location",
                        header: "Local",
                        render: (event) => <span>{event.location || "—"}</span>,
                      },
                      {
                        key: "kind",
                        header: "Tipo",
                        render: (event) => (
                          <Badge variant="brand" size="sm">
                            {getKindLabel(event.kind)}
                          </Badge>
                        ),
                      },
                      {
                        key: "subscribers",
                        header: "Inscritos",
                        render: (event) => (
                          <span className="text-text-primary font-bold">
                            {event.subscribers ?? 0}
                          </span>
                        ),
                      },
                      {
                        key: "maxPeople",
                        header: "Vagas",
                        render: (event) => <span>{event.maxPeople ?? "Sem limite"}</span>,
                      },
                      {
                        key: "id",
                        header: "Ações",
                        render: (event) => (
                          <Link href={`/backoffice/eventos/${event.id}`}>
                            <Button variant="ghost" size="sm" iconLeft="Eye">
                              Ver
                            </Button>
                          </Link>
                        ),
                      },
                    ]}
                  />
                </div>
              )}

              <div className="mt-4 flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="ChevronLeft"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Anterior
                </Button>
                <span className="text-text-secondary text-center text-xs font-bold sm:text-sm">
                  Página {pagination?.page ?? page} de {pagination?.totalPages ?? 1}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  iconRight="ChevronRight"
                  onClick={() => setPage((p) => Math.min(pagination?.totalPages ?? p, p + 1))}
                  disabled={!pagination || page >= pagination.totalPages}
                >
                  Próximo
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
