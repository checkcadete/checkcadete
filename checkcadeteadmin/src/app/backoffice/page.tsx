"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Grid, Col } from "@/components/layout/Grid";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { fetchEvents } from "@/lib/events/client";
import type { Event } from "@/lib/events/types";
import {
  TimeLineChartFirst,
  TimeLineChartSecond,
  BarChartMeal,
  UserPieChart,
} from "@/components/dashboard/OverviewCharts";
import { MealRatings } from "@/components/dashboard/MealRatings";
import { fetchMealsRatings, fetchMealsReport, fetchMealsTimeline } from "@/lib/reports/client";
import { toReportRange } from "@/lib/reports/events-report";
import type { MealsRatings, MealsReport, MealsTimeline } from "@/lib/reports/types";
import { MEAL_TYPE_LABELS } from "@/lib/meals/types";
import { useNavigationReady } from "@/lib/navigation-context";

/** Janela de "Próximos Eventos": os eventos que começam nos próximos 90 dias. */
const UPCOMING_EVENTS_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

/** Janela do painel para as refeições: os últimos 30 dias, todos os cursos. */
const DASHBOARD_MEALS_PERIOD = "last30days" as const;

export default function BackofficePage() {
  const { ready } = useNavigationReady();
  const [activeTab, setActiveTab] = useState<"overview" | "events">("overview");
  const [events, setEvents] = useState<Event[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<Event[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  // "Atualizar Dados" volta a pedir eventos e refeições.
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    void Promise.resolve()
      .then(() => {
        setIsLoadingEvents(true);
        setEventsError(null);
        // "Próximos Eventos" pede à Intra só os que começam a partir de agora
        // (a Intra exige as duas pontas do intervalo); o separador "Eventos 42"
        // continua com os mais recentes, sem filtro.
        const now = Date.now();
        const rangeBegin = `${new Date(now).toISOString()},${new Date(now + UPCOMING_EVENTS_WINDOW_MS).toISOString()}`;
        return Promise.all([
          fetchEvents({ page: 1, perPage: 20 }),
          fetchEvents({ page: 1, perPage: 100, rangeBegin }),
        ]);
      })
      .then(([latest, upcoming]) => {
        setEvents(latest.data);

        // Ordenados pela data mais próxima primeiro.
        const now = Date.now();
        setUpcomingEvents(
          upcoming.data
            .filter((event) => new Date(event.beginAt).getTime() > now)
            .sort((a, b) => new Date(a.beginAt).getTime() - new Date(b.beginAt).getTime())
            .slice(0, 6),
        );
      })
      .catch((err: Error) => setEventsError(err.message))
      .finally(() => {
        setIsLoadingEvents(false);
        ready();
      });
  }, [ready, refreshKey]);

  // ---------------------------------------------------------------------
  // Refeições dos últimos 30 dias, já agregadas pelo servidor:
  // GET /reports/meals (insights e tipos), /reports/meals/timeline (um ponto
  // por refeição para os gráficos) e /reports/meals/ratings (avaliações).
  // ---------------------------------------------------------------------
  const [mealsReport, setMealsReport] = useState<MealsReport | null>(null);
  const [mealsTimeline, setMealsTimeline] = useState<MealsTimeline | null>(null);
  const [mealsRatings, setMealsRatings] = useState<MealsRatings | null>(null);
  const [isLoadingMeals, setIsLoadingMeals] = useState(true);
  const [mealsError, setMealsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(async () => {
      setIsLoadingMeals(true);
      setMealsError(null);
      try {
        const range = toReportRange(DASHBOARD_MEALS_PERIOD, Date.now());
        const [report, timeline, ratings] = await Promise.all([
          fetchMealsReport(range),
          fetchMealsTimeline(range, "meal"),
          fetchMealsRatings(range, 5),
        ]);
        if (!cancelled) {
          setMealsReport(report);
          setMealsTimeline(timeline);
          setMealsRatings(ratings);
        }
      } catch (error) {
        if (!cancelled) {
          setMealsError(
            error instanceof Error ? error.message : "Não foi possível carregar as refeições.",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingMeals(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const mealsByType = useMemo(
    () =>
      (mealsReport?.byType ?? [])
        .filter((t) => t.meals > 0)
        .map((t) => ({
          type: MEAL_TYPE_LABELS[t.type] ?? t.type,
          received: t.received,
          percentage: t.percentage,
        })),
    [mealsReport],
  );

  const chartMeals = useMemo(
    () =>
      (mealsTimeline?.points ?? []).map((point) => ({
        id: point.mealId,
        name: point.name,
        type: point.type ? MEAL_TYPE_LABELS[point.type] : "",
        createdDate: point.date,
        quantity: point.quantity,
        receivedCount: point.received,
      })),
    [mealsTimeline],
  );

  const ratedMeals = useMemo(
    () =>
      (mealsRatings?.ranking ?? []).map((meal) => ({
        id: meal.id,
        name: meal.name,
        type: MEAL_TYPE_LABELS[meal.type] ?? meal.type,
        quantity: meal.quantity,
        averageRating: meal.averageRating,
        ratingCount: meal.ratingCount,
      })),
    [mealsRatings],
  );

  // O gráfico de adesão mostra a fatia de cada tipo nos levantamentos.
  const adherenceSlices = useMemo(
    () =>
      mealsByType
        .filter((t) => t.received > 0)
        .map((t) => ({ name: t.type, type: t.type, receivedCount: t.received })),
    [mealsByType],
  );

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
            <div className="mb-3 flex items-center gap-2">
              <Badge variant="brand" icon="Sparkles">
                CheckCadete Admin v2.0
              </Badge>
              <span className="text-xs font-extrabold tracking-widest text-brand-turquoise uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-brand-turquoise">_</span>PAINEL GERAL DE CONTROLE
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Resumo geral de assiduidade, refeições e eventos no campus em tempo real.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Button
              variant="outline"
              iconLeft="RefreshCw"
              size="sm"
              disabled={isLoadingEvents || isLoadingMeals}
              onClick={() => setRefreshKey((key) => key + 1)}
            >
              Atualizar Dados
            </Button>
          </div>
        </div>
      </div>

      {/* Custom Tabs */}
      <div className="flex items-center gap-2 border-b border-[#3E1C7E] pb-px">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
            activeTab === "overview"
              ? "text-brand-on-surface border-b-2 border-brand-turquoise"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Visão Geral
        </button>
        <button
          onClick={() => setActiveTab("events")}
          className={`px-4 py-2 text-sm font-black tracking-wider uppercase transition-colors ${
            activeTab === "events"
              ? "text-brand-on-surface border-b-2 border-brand-turquoise"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          Eventos 42
        </button>
      </div>

      {/* Overview Tab Content */}
      {activeTab === "overview" && (
        <Grid cols={12} gap="lg">
          {/* Upcoming Events - 4 Cols */}
          <Col span={12} lgSpan={4}>
            <Card elevation="md" radius="lg" cutCorner accentBar className="h-full">
              <CardHeader>
                <CardTitle>PRÓXIMOS EVENTOS</CardTitle>
                <CardDescription>Eventos futuros do campus.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoadingEvents &&
                  Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} height={48} />)}

                {!isLoadingEvents && eventsError && (
                  <p className="text-text-secondary text-xs">{eventsError}</p>
                )}

                {!isLoadingEvents && !eventsError && upcomingEvents.length === 0 && (
                  <p className="text-text-secondary text-xs">Nenhum evento futuro encontrado.</p>
                )}

                {!isLoadingEvents &&
                  !eventsError &&
                  upcomingEvents.map((event) => (
                    <div key={event.id} className="border-l-2 border-brand-turquoise/50 pl-3">
                      <p className="text-text-primary text-sm font-black uppercase">{event.name}</p>
                      <p className="text-text-secondary mt-1 text-xs">
                        {new Date(event.beginAt).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      <p className="text-text-muted mt-0.5 text-xs font-bold">
                        {event.location} • {event.subscribers ?? 0} inscritos
                      </p>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </Col>

          {/* Meals Insights - 4 Cols */}
          <Col span={12} lgSpan={4}>
            <Card elevation="md" radius="lg" cutCorner className="h-full">
              <CardHeader>
                <CardTitle>INSIGHTS DE REFEIÇÕES</CardTitle>
                <CardDescription>Adesão e avaliações dos últimos 30 dias.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoadingMeals ? (
                  <Skeleton height={140} />
                ) : mealsError ? (
                  <p className="text-text-secondary text-xs">{mealsError}</p>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <div className="mt-1 text-brand-turquoise">
                        <Icon name="BarChart2" size="xl" />
                      </div>
                      <div>
                        <p className="text-text-primary text-sm font-bold">Média de Adesão</p>
                        <p className="text-2xl font-black text-brand-turquoise">
                          {mealsReport?.totals.averageReceivedPerMeal ?? 0}
                          <span className="text-text-secondary ml-1 text-xs font-bold">
                            levantamentos por refeição
                          </span>
                        </p>
                        <p className="text-text-secondary mt-1 text-xs">
                          Taxa de utilização: {mealsReport?.totals.adherenceRate ?? 0}% •{" "}
                          {mealsReport?.totals.meals ?? 0} refeição(ões) em 30 dias
                        </p>
                      </div>
                    </div>

                    <div className="border-border mt-4 space-y-3 border-t pt-4">
                      <div>
                        <p className="text-text-muted flex items-center justify-between text-xs font-black uppercase">
                          MAIS ESCOLHIDA <Icon name="Flame" size="sm" className="text-amber-400" />
                        </p>
                        <p className="text-text-primary mt-1 text-sm font-medium">
                          {mealsReport?.highlights.topByReceived?.name ?? "Sem dados"}
                        </p>
                      </div>
                      <div>
                        <p className="text-text-muted flex items-center justify-between text-xs font-black uppercase">
                          MELHOR AVALIADA <Icon name="Star" size="sm" className="text-brand-turquoise" />
                        </p>
                        <p className="text-text-primary mt-1 text-sm font-medium">
                          {mealsReport?.highlights.bestRated
                            ? `${mealsReport.highlights.bestRated.name} (${mealsReport.highlights.bestRated.averageRating.toFixed(1)})`
                            : "Sem dados"}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </Col>

          {/* Type Breakdown - 4 Cols */}
          <Col span={12} lgSpan={4}>
            <Card elevation="md" radius="lg" cutCorner className="h-full">
              <CardHeader>
                <CardTitle>POR TIPO</CardTitle>
                <CardDescription>Breakdown das escolhas.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {isLoadingMeals ? (
                  <Skeleton height={140} />
                ) : mealsByType.length === 0 ? (
                  <p className="text-text-secondary text-xs">Nenhuma refeição encontrada.</p>
                ) : (
                  mealsByType.map((t) => {
                    const percentOfSubs = t.percentage;
                    return (
                      <div key={t.type}>
                        <div className="mb-2 flex items-end justify-between gap-2">
                          <span className="text-text-primary text-sm min-w-0 font-black break-words uppercase">
                            {t.type}
                          </span>
                          <span className="text-text-secondary shrink-0 text-xs font-bold">
                            {t.received} levantamentos ({percentOfSubs}%)
                          </span>
                        </div>
                        <div className="bg-secondary/30 h-2.5 w-full overflow-hidden rounded">
                          <div
                            className="h-full bg-brand-turquoise transition-all duration-500"
                            style={{ width: `${percentOfSubs}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </Col>

          {/* Charts Row */}
          <Col span={12} lgSpan={12} className="mt-4">
            <h2 className="text-text-primary mb-4 flex items-center text-lg font-black tracking-tight uppercase">
              <span className="mr-2 text-brand-turquoise">_</span>MÉTRICAS DETALHADAS
            </h2>
          </Col>

          <Col span={12} lgSpan={4}>
            <Card elevation="sm" radius="lg" className="flex h-full min-h-80 flex-col">
              <CardHeader>
                <CardTitle>AVALIAÇÕES</CardTitle>
                <CardDescription>Mais bem avaliadas (30 dias)</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <MealRatings meals={ratedMeals} />
              </CardContent>
            </Card>
          </Col>
          <Col span={12} lgSpan={4}>
            <Card elevation="sm" radius="lg" className="flex h-full min-h-80 flex-col">
              <CardHeader>
                <CardTitle>PORÇÕES CONSUMIDAS</CardTitle>
                <CardDescription>Evolução no tempo</CardDescription>
              </CardHeader>
              <CardContent className="w-full flex-1 pl-0">
                <TimeLineChartFirst meals={chartMeals} />
              </CardContent>
            </Card>
          </Col>
          <Col span={12} lgSpan={4}>
            <Card elevation="sm" radius="lg" className="flex h-full min-h-80 flex-col">
              <CardHeader>
                <CardTitle>PORÇÕES SOBRANDO</CardTitle>
                <CardDescription>Evolução no tempo</CardDescription>
              </CardHeader>
              <CardContent className="w-full flex-1 pl-0">
                <TimeLineChartSecond meals={chartMeals} />
              </CardContent>
            </Card>
          </Col>

          <Col span={12} lgSpan={6}>
            <Card elevation="sm" radius="lg" className="flex min-h-80 flex-col">
              <CardHeader>
                <CardTitle>ANÁLISE DE ATIVIDADE</CardTitle>
                <CardDescription>Levantamentos por refeição</CardDescription>
              </CardHeader>
              <CardContent className="w-full flex-1">
                <BarChartMeal meals={chartMeals} />
              </CardContent>
            </Card>
          </Col>

          <Col span={12} lgSpan={6}>
            <Card elevation="sm" radius="lg" className="flex min-h-80 flex-col">
              <CardHeader>
                <CardTitle>ADESÃO</CardTitle>
                <CardDescription>Levantamentos por tipo de refeição</CardDescription>
              </CardHeader>
              <CardContent className="flex w-full flex-1 items-center justify-center">
                <UserPieChart meals={adherenceSlices} />
              </CardContent>
            </Card>
          </Col>
        </Grid>
      )}

      {/* Events Tab Content */}
      {activeTab === "events" && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {isLoadingEvents &&
            Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} variant="rectangular" height={160} />
            ))}

          {!isLoadingEvents && eventsError && (
            <p className="text-text-secondary col-span-full text-sm">{eventsError}</p>
          )}

          {!isLoadingEvents && !eventsError && events.length === 0 && (
            <p className="text-text-secondary col-span-full text-sm">Nenhum evento encontrado.</p>
          )}

          {!isLoadingEvents &&
            !eventsError &&
            events.map((event) => (
              <Card key={event.id} elevation="md" radius="lg" cutCorner accentBar>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <Badge variant="brand" icon="Calendar">
                      Evento
                    </Badge>
                    <span className="text-xs font-extrabold text-brand-turquoise uppercase">
                      {event.subscribers ?? 0} inscritos
                    </span>
                  </div>
                  <h3 className="text-text-primary mt-4 text-xl font-black tracking-tight uppercase">
                    {event.name}
                  </h3>
                  <p className="text-text-secondary mt-2 line-clamp-2 text-sm">
                    {event.description}
                  </p>
                  <div className="border-border mt-4 flex flex-col gap-2 border-t pt-4">
                    <div className="text-text-muted flex items-center gap-2 text-xs font-bold uppercase">
                      <Icon name="Clock" size="xs" />
                      {new Date(event.beginAt).toLocaleString("pt-BR")}
                    </div>
                    <div className="text-text-muted flex items-center gap-2 text-xs font-bold uppercase">
                      <Icon name="MapPin" size="xs" />
                      {event.location}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
}
