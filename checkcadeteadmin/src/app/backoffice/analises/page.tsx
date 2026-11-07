"use client";

import React, { useCallback, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import { Grid, Col } from "@/components/layout/Grid";
import {
  buildAnalysisSummary,
  EMPTY_ANALYTICS_METRICS,
  fetchAnalyticsOverview,
  type AnalyticsMetrics,
} from "@/lib/analytics/client";
import { downloadCsv, toCsv } from "@/lib/reports/csv";
import {
  downloadBlob,
  drawPdfHeader,
  drawPdfSectionTitle,
  drawPdfStatBoxes,
  drawPdfTable,
  ensureSpace,
  loadPdfBrand,
  savePdf,
  PDF_MARGIN,
  PDF_TABLE_WIDTH,
} from "@/lib/reports/pdf-kit";

type TabType = "overview" | "events" | "meals" | "users";

type AnalysisPeriod =
  | "today"
  | "yesterday"
  | "last7days"
  | "last30days"
  | "thisWeek"
  | "lastWeek"
  | "thisMonth"
  | "lastMonth"
  | "thisQuarter"
  | "lastQuarter"
  | "thisSemester"
  | "thisYear";

const PERIOD_OPTIONS: { value: AnalysisPeriod; label: string }[] = [
  { value: "today", label: "Hoje" },
  { value: "yesterday", label: "Ontem" },
  { value: "last7days", label: "Últimos 7 dias" },
  { value: "last30days", label: "Últimos 30 dias" },
  { value: "thisWeek", label: "Esta semana" },
  { value: "lastWeek", label: "Semana passada" },
  { value: "thisMonth", label: "Este mês" },
  { value: "lastMonth", label: "Mês passado" },
  { value: "thisQuarter", label: "Este trimestre" },
  { value: "lastQuarter", label: "Trimestre passado" },
  { value: "thisSemester", label: "Este semestre" },
  { value: "thisYear", label: "Este ano" },
];

export default function AnalisesPage() {
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [isGenerating, setIsGenerating] = useState(false);
  const [reportProgress, setReportProgress] = useState(100);
  // Sem análise gerada não há números para mostrar: nada de valores de exemplo.
  const [hasData, setHasData] = useState(false);
  const [period, setPeriod] = useState<AnalysisPeriod>("last30days");
  const periodLabel = PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? "";
  const [aiAnalysisType, setAiAnalysisType] = useState<TabType>("overview");
  const [metrics, setMetrics] = useState<AnalyticsMetrics>(EMPTY_ANALYTICS_METRICS);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  /**
   * Recolhe as métricas reais do período: totais de GET /reports/events e
   * GET /reports/meals, actividade por utilizador de GET /reports/users/activity.
   */
  const handleGenerateAIReport = useCallback(
    async (type: TabType = "overview") => {
      setIsGenerating(true);
      setReportProgress(0);
      setAiAnalysisType(type);
      setAnalysisError(null);

      const result = await fetchAnalyticsOverview(period, Date.now(), (done, total) => {
        setReportProgress(total > 0 ? Math.round((done / total) * 100) : 100);
      });

      setMetrics(result.metrics);
      setAnalysisError(result.error);
      setReportProgress(100);
      setHasData(true);
      setIsGenerating(false);
    },
    [period],
  );

  const getAIAnalysisText = () => buildAnalysisSummary(aiAnalysisType, metrics, periodLabel);

  const handleExportJson = () => {
    const payload = {
      geradoEm: new Date().toISOString(),
      periodo: periodLabel,
      metrics,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    downloadBlob(blob, `analise-42luanda-${period}.json`);
  };

  const handleExportCsv = () => {
    const csv = toCsv(
      ["Métrica", "Valor"],
      [
        ["Total de Eventos", metrics.totalEvents],
        ["Inscritos em Eventos", metrics.totalParticipants],
        ["Taxa de Presença (%)", metrics.engagementRate],
        ["Total de Refeições", metrics.totalMeals],
        ["Levantamentos de Refeições", metrics.totalSubscriptions],
        ["Avaliação Média", metrics.averageRating.toFixed(1).replace(".", ",")],
        ["Refeições sem Avaliação", metrics.unratedMealsCount],
        ["Usuários Ativos", metrics.activeUsers],
        ["Usuários que Avaliam Refeições", metrics.usersWithRatings],
        [],
        ["Refeições Mais Populares"],
        ["Nome", "Tipo", "Levantamentos", "Avaliação"],
        ...metrics.topMeals.map((meal) => [
          meal.name,
          meal.type,
          meal.subscriptions,
          meal.rating.toFixed(1).replace(".", ","),
        ]),
        [],
        ["Usuários Mais Ativos"],
        ["Nome", "Eventos (check-in)", "Avaliações", "Levantamentos"],
        ...metrics.activeUsersList.map((user) => [
          user.name,
          user.activities,
          user.ratings,
          user.subscriptions,
        ]),
      ],
    );
    downloadCsv(`analise-42luanda-${period}.csv`, csv);
  };

  const [isPdfExporting, setIsPdfExporting] = useState(false);

  const handleExportPdf = async () => {
    setIsPdfExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const brand = await loadPdfBrand();
      const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "mm" });
      const redrawHeader = () =>
        drawPdfHeader(pdf, brand, "Análise Inteligente", `Período: ${periodLabel}`);

      let y = redrawHeader();

      y = drawPdfStatBoxes(pdf, y, [
        { label: "TOTAL DE EVENTOS", value: String(metrics.totalEvents) },
        { label: "INSCRITOS EM EVENTOS", value: String(metrics.totalParticipants) },
        { label: "TOTAL DE REFEIÇÕES", value: String(metrics.totalMeals) },
        { label: "TAXA DE PRESENÇA", value: `${metrics.engagementRate}%` },
      ]);

      y = drawPdfSectionTitle(pdf, y, "Refeições Mais Populares");
      y = drawPdfTable(
        pdf,
        y,
        ["NOME", "TIPO", "LEVANTAMENTOS", "AVALIAÇÃO"],
        [80, 40, 30, PDF_TABLE_WIDTH - 150],
        metrics.topMeals.map((meal) => [
          meal.name,
          meal.type,
          String(meal.subscriptions),
          meal.rating.toFixed(1),
        ]),
        redrawHeader,
      );

      y = ensureSpace(pdf, y, 30, redrawHeader);
      y = drawPdfSectionTitle(pdf, y, "Usuários Mais Ativos");
      y = drawPdfTable(
        pdf,
        y,
        ["NOME", "EVENTOS", "AVALIAÇÕES", "LEVANTAMENTOS"],
        [70, 35, 35, PDF_TABLE_WIDTH - 140],
        metrics.activeUsersList.map((user) => [
          user.name,
          String(user.activities),
          String(user.ratings),
          String(user.subscriptions),
        ]),
        redrawHeader,
      );

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      const analysisLines: string[] = pdf.splitTextToSize(getAIAnalysisText(), PDF_TABLE_WIDTH);
      y = ensureSpace(pdf, y, 9 + analysisLines.length * 4, redrawHeader);
      y = drawPdfSectionTitle(pdf, y, "Análise da IA");
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(85, 85, 85);
      pdf.text(analysisLines, PDF_MARGIN, y);

      savePdf(pdf, brand, `analise-42luanda-${period}.pdf`);
    } finally {
      setIsPdfExporting(false);
    }
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* 42 Luanda Watermark */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-[32rem] w-[32rem] opacity-[0.08] sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
      </svg>

      {/* Hero Banner 42 Luanda */}
      <div
        className="relative overflow-hidden border border-[#3E1C7E] bg-[#1B0B3F] p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="absolute top-0 bottom-0 left-0 w-2 bg-[#14E8C4]" />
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
              <Badge variant="brand" icon="Brain">
                Inteligência Artificial
              </Badge>
              <span className="text-xs font-extrabold tracking-widest text-[#14E8C4] uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-[#14E8C4]">_</span>ANÁLISES INTELIGENTES
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Insights e cruzamento de dados gerados por IA para apoiar a tomada de decisões no
              campus.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Button
              variant="outline"
              iconLeft="Download"
              size="sm"
              disabled={!hasData}
              onClick={handleExportJson}
            >
              Exportar JSON
            </Button>
            <Button
              variant="brand"
              iconLeft={isGenerating ? "Loader" : "Brain"}
              size="sm"
              onClick={() => void handleGenerateAIReport("overview")}
              disabled={isGenerating}
              className={isGenerating ? "animate-pulse" : ""}
            >
              {isGenerating ? "Processando..." : "Gerar Relatório IA"}
            </Button>
          </div>
        </div>
      </div>

      {/* Period Selection */}
      <Card elevation="sm" radius="lg" className="bg-secondary/10 border-border/50">
        <CardContent className="flex flex-col items-center gap-4 p-4 sm:flex-row">
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Icon name="Calendar" size="sm" className="text-[#14E8C4]" />
            <span className="text-text-muted text-sm font-bold uppercase">Período de Análise:</span>
          </div>
          <Select
            value={period}
            onChange={(value) => {
              // Os números mostrados são do período anterior: obriga a gerar de novo.
              setPeriod(value as AnalysisPeriod);
              setHasData(false);
              setAnalysisError(null);
            }}
            options={PERIOD_OPTIONS}
            className="w-full sm:w-56"
          />
        </CardContent>
      </Card>

      {analysisError && (
        <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm font-bold text-red-400">
          {analysisError}
        </div>
      )}

      {/* Progress Bar */}
      {isGenerating && (
        <Card
          elevation="sm"
          radius="lg"
          className="border-[#14E8C4]/50 shadow-[0_0_15px_rgba(20,232,196,0.2)]"
        >
          <CardContent className="space-y-4 p-6">
            <div className="text-text-primary flex items-center justify-between text-sm font-bold uppercase">
              <span className="flex items-center gap-2">
                <Icon name="Brain" size="sm" className="animate-pulse text-[#14E8C4]" />A IA ESTÁ
                PROCESSANDO OS DADOS E GERANDO INSIGHTS...
              </span>
              <span className="text-[#14E8C4]">{reportProgress}%</span>
            </div>
            <div className="bg-secondary/30 h-2 w-full overflow-hidden rounded">
              <div
                className="h-full bg-[#14E8C4] shadow-[0_0_10px_#14E8C4] transition-all duration-500"
                style={{ width: `${reportProgress}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Content Area */}
      {!hasData && !isGenerating ? (
        <Card
          elevation="sm"
          radius="lg"
          className="border-border/50 border-2 border-dashed bg-transparent"
        >
          <CardContent className="flex items-center justify-center py-16">
            <div className="space-y-4 text-center">
              <Icon name="BrainCircuit" size="xl" className="text-text-muted mx-auto" />
              <div>
                <p className="text-text-primary text-lg font-black uppercase">
                  NENHUMA ANÁLISE GERADA
                </p>
                <p className="text-text-secondary text-sm">
                  Clique no botão &quot;Gerar Relatório IA&quot; para analisar os dados do período
                  selecionado.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : hasData && !isGenerating ? (
        <div className="animate-fade-in space-y-6">
          {/* Custom Tabs */}
          <div className="flex flex-col items-start justify-between gap-4 border-b border-[#3E1C7E] pb-px sm:flex-row sm:items-end">
            <div className="flex max-w-full items-center gap-2 overflow-x-auto">
              <button
                onClick={() => {
                  setActiveTab("overview");
                  setAiAnalysisType("overview");
                }}
                className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                  activeTab === "overview"
                    ? "text-brand-on-surface border-b-2 border-[#14E8C4]"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Visão Geral
              </button>
              <button
                onClick={() => setActiveTab("events")}
                className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                  activeTab === "events"
                    ? "text-brand-on-surface border-b-2 border-[#14E8C4]"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Eventos
              </button>
              <button
                onClick={() => setActiveTab("meals")}
                className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                  activeTab === "meals"
                    ? "text-brand-on-surface border-b-2 border-[#14E8C4]"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Refeições
              </button>
              <button
                onClick={() => setActiveTab("users")}
                className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                  activeTab === "users"
                    ? "text-brand-on-surface border-b-2 border-[#14E8C4]"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Usuários
              </button>
            </div>
          </div>

          {/* Overview Tab Content */}
          {activeTab === "overview" && (
            <Grid cols={12} gap="lg">
              <Col span={12} mdSpan={6} lgSpan={3}>
                <Card elevation="sm" radius="lg" className="h-full border-l-4 border-l-[#14E8C4]">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-text-primary text-xs font-black uppercase">
                      Total de Eventos
                    </CardTitle>
                    <Icon name="Calendar" size="sm" className="text-[#14E8C4]" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                      {metrics.totalEvents}
                    </div>
                    <p className="text-text-secondary mt-1 text-xs">
                      {metrics.totalParticipants} participantes
                    </p>
                  </CardContent>
                </Card>
              </Col>

              <Col span={12} mdSpan={6} lgSpan={3}>
                <Card elevation="sm" radius="lg" className="h-full border-l-4 border-l-[#14E8C4]">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-text-primary text-xs font-black uppercase">
                      Total de Refeições
                    </CardTitle>
                    <Icon name="Coffee" size="sm" className="text-[#14E8C4]" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                      {metrics.totalMeals}
                    </div>
                    <p className="text-text-secondary mt-1 text-xs">
                      {metrics.totalSubscriptions} levantamentos
                    </p>
                  </CardContent>
                </Card>
              </Col>

              <Col span={12} mdSpan={6} lgSpan={3}>
                <Card elevation="sm" radius="lg" className="h-full border-l-4 border-l-[#14E8C4]">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-text-primary text-xs font-black uppercase">
                      Usuários Ativos
                    </CardTitle>
                    <Icon name="Users" size="sm" className="text-[#14E8C4]" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                      {metrics.activeUsers}
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-xs font-bold text-green-500">
                      <Icon name="TrendingUp" size="xs" /> {metrics.engagementRate}% presença em
                      eventos
                    </p>
                  </CardContent>
                </Card>
              </Col>

              <Col span={12} mdSpan={6} lgSpan={3}>
                <Card elevation="sm" radius="lg" className="h-full border-l-4 border-l-[#14E8C4]">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-text-primary text-xs font-black uppercase">
                      Avaliação Média
                    </CardTitle>
                    <Icon name="Star" size="sm" className="text-[#14E8C4]" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                      {metrics.averageRating.toFixed(1)}
                    </div>
                    <p className="text-text-secondary mt-1 text-xs">
                      {metrics.unratedMealsCount} sem avaliação
                    </p>
                  </CardContent>
                </Card>
              </Col>

              {/* AI Analysis Block */}
              <Col span={12}>
                <Card
                  elevation="md"
                  radius="lg"
                  className="border-[#14E8C4]/30 bg-[#1B0B3F] shadow-[0_0_15px_rgba(20,232,196,0.1)]"
                >
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-[#14E8C4]">
                      <Icon name="Brain" size="md" />
                      ANÁLISE INTELIGENTE DA IA
                    </CardTitle>
                    <CardDescription className="text-[#E2D9F3]/70">
                      Insights gerados baseados nos dados coletados.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-background/80 rounded-md border border-[#3E1C7E] p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap text-[#14E8C4]">
                      {getAIAnalysisText()}
                    </div>
                  </CardContent>
                </Card>
              </Col>

              {/* Top Meals */}
              <Col span={12} mdSpan={6}>
                <Card elevation="sm" radius="lg" className="h-full">
                  <CardHeader>
                    <CardTitle className="text-sm font-black uppercase">
                      Refeições Mais Populares
                    </CardTitle>
                    <CardDescription>Baseado em levantamentos e avaliações.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {metrics.topMeals.length === 0 && (
                      <p className="text-text-secondary text-sm">Nenhuma refeição no período.</p>
                    )}
                    {metrics.topMeals.map((meal, index) => (
                      <div
                        key={meal.id}
                        className="bg-secondary/10 border-border/50 flex items-center justify-between gap-3 rounded-md border p-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Badge variant="outline" className="border-[#14E8C4] text-[#14E8C4]">
                            #{index + 1}
                          </Badge>
                          <div className="min-w-0">
                            <p className="text-text-primary text-sm font-bold break-words">
                              {meal.name}
                            </p>
                            <p className="text-text-secondary text-xs">{meal.type}</p>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-bold text-[#5B21C4]">
                            {meal.subscriptions} levant.
                          </p>
                          <p className="flex items-center justify-end gap-1 text-xs font-bold text-[#14E8C4]">
                            <Icon name="Star" size="xs" />{" "}
                            {meal.rating > 0 ? meal.rating.toFixed(1) : "—"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </Col>

              {/* Top Users */}
              <Col span={12} mdSpan={6}>
                <Card elevation="sm" radius="lg" className="h-full">
                  <CardHeader>
                    <CardTitle className="text-sm font-black uppercase">
                      Usuários Mais Ativos
                    </CardTitle>
                    <CardDescription>Baseado em atividades totais no campus.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {metrics.activeUsersList.length === 0 && (
                      <p className="text-text-secondary text-sm">
                        Nenhuma actividade registada no período.
                      </p>
                    )}
                    {metrics.activeUsersList.map((user, index) => (
                      <div
                        key={user.id}
                        className="bg-secondary/10 border-border/50 flex items-center justify-between gap-3 rounded-md border p-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Badge variant="outline" className="border-[#5B21C4] text-[#5B21C4]">
                            #{index + 1}
                          </Badge>
                          <div className="min-w-0">
                            <p className="text-text-primary text-sm font-bold break-words">
                              {user.name}
                            </p>
                            <p className="text-text-secondary text-xs">
                              {user.activities} evento(s) com check-in
                            </p>
                          </div>
                        </div>
                        <div className="text-text-muted shrink-0 text-right text-xs">
                          <p>{user.ratings} avaliações</p>
                          <p>{user.subscriptions} levantamentos</p>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </Col>
            </Grid>
          )}

          {/* Events Tab Content */}
          {activeTab === "events" && (
            <Grid cols={12} gap="lg">
              <Col span={12}>
                <Card elevation="sm" radius="lg">
                  <CardHeader>
                    <CardTitle className="font-black uppercase">Análise de Eventos</CardTitle>
                    <CardDescription>
                      {metrics.totalEvents} eventos com {metrics.totalParticipants} participantes.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="border-border/50 mb-6 grid gap-4 border-b pb-6 md:grid-cols-3">
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                          {metrics.totalEvents}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Total de Eventos
                        </p>
                      </div>
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                          {metrics.totalParticipants}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Participantes
                        </p>
                      </div>
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#14E8C4]">
                          {metrics.totalEvents > 0
                            ? (metrics.totalParticipants / metrics.totalEvents).toFixed(1)
                            : "0"}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Média por Evento
                        </p>
                      </div>
                    </div>

                    <Button
                      onClick={() => void handleGenerateAIReport("events")}
                      variant="outline"
                      className="mb-4 border-[#14E8C4] text-[#14E8C4] hover:bg-[#14E8C4]/10"
                    >
                      <Icon name="Brain" size="sm" className="mr-2" />
                      Análise Detalhada de Eventos
                    </Button>

                    {aiAnalysisType === "events" && (
                      <div className="rounded-md border border-[#14E8C4]/30 bg-[#1B0B3F] p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap text-[#14E8C4] shadow-[0_0_10px_rgba(20,232,196,0.1)]">
                        {getAIAnalysisText()}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Col>
            </Grid>
          )}

          {/* Meals Tab Content */}
          {activeTab === "meals" && (
            <Grid cols={12} gap="lg">
              <Col span={12}>
                <Card elevation="sm" radius="lg">
                  <CardHeader>
                    <CardTitle className="font-black uppercase">Análise de Refeições</CardTitle>
                    <CardDescription>
                      {metrics.totalMeals} refeições servidas com {metrics.totalSubscriptions}{" "}
                      levantamentos.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="border-border/50 mb-6 grid gap-4 border-b pb-6 md:grid-cols-4">
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                          {metrics.totalMeals}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Total de Refeições
                        </p>
                      </div>
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                          {metrics.totalSubscriptions}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Levantamentos
                        </p>
                      </div>
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#14E8C4]">
                          {metrics.averageRating.toFixed(1)}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Avaliação Média
                        </p>
                      </div>
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-red-400">
                          {metrics.unratedMealsCount}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Sem Avaliação
                        </p>
                      </div>
                    </div>

                    <Button
                      onClick={() => void handleGenerateAIReport("meals")}
                      variant="outline"
                      className="mb-4 border-[#14E8C4] text-[#14E8C4] hover:bg-[#14E8C4]/10"
                    >
                      <Icon name="Brain" size="sm" className="mr-2" />
                      Análise Detalhada de Refeições
                    </Button>

                    {aiAnalysisType === "meals" && (
                      <div className="rounded-md border border-[#14E8C4]/30 bg-[#1B0B3F] p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap text-[#14E8C4] shadow-[0_0_10px_rgba(20,232,196,0.1)]">
                        {getAIAnalysisText()}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Col>
            </Grid>
          )}

          {/* Users Tab Content */}
          {activeTab === "users" && (
            <Grid cols={12} gap="lg">
              <Col span={12}>
                <Card elevation="sm" radius="lg">
                  <CardHeader>
                    <CardTitle className="font-black uppercase">Análise de Usuários</CardTitle>
                    <CardDescription>
                      {metrics.activeUsers} usuários mantendo uma taxa de engajamento de{" "}
                      {metrics.engagementRate}%.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="border-border/50 mb-6 grid gap-4 border-b pb-6 md:grid-cols-3">
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                          {metrics.activeUsers}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Usuários Ativos
                        </p>
                      </div>
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#14E8C4]">
                          {metrics.engagementRate}%
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Engajamento
                        </p>
                      </div>
                      <div className="bg-secondary/10 rounded-lg p-4 text-center">
                        <div className="text-3xl font-black text-[#5B21C4] dark:text-[#14E8C4]">
                          {metrics.usersWithRatings}
                        </div>
                        <p className="text-text-secondary text-sm font-bold uppercase">
                          Que avaliam refeições
                        </p>
                      </div>
                    </div>

                    <Button
                      onClick={() => void handleGenerateAIReport("users")}
                      variant="outline"
                      className="mb-4 border-[#14E8C4] text-[#14E8C4] hover:bg-[#14E8C4]/10"
                    >
                      <Icon name="Brain" size="sm" className="mr-2" />
                      Análise Detalhada de Usuários
                    </Button>

                    {aiAnalysisType === "users" && (
                      <div className="rounded-md border border-[#14E8C4]/30 bg-[#1B0B3F] p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap text-[#14E8C4] shadow-[0_0_10px_rgba(20,232,196,0.1)]">
                        {getAIAnalysisText()}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Col>
            </Grid>
          )}

          {/* Export Actions Box */}
          <Grid cols={12} gap="lg" className="mt-8 border-t border-[#3E1C7E] pt-8">
            <Col span={12}>
              <Card elevation="md" radius="lg">
                <CardHeader>
                  <CardTitle className="text-sm font-black uppercase">
                    Ações do Relatório de Análise
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      iconLeft="FileCode"
                      onClick={handleExportJson}
                    >
                      Exportar JSON
                    </Button>
                    <Button variant="outline" size="sm" iconLeft="Table" onClick={handleExportCsv}>
                      Exportar CSV
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      iconLeft={isPdfExporting ? "Loader" : "FileText"}
                      onClick={handleExportPdf}
                      disabled={isPdfExporting}
                      className={isPdfExporting ? "animate-pulse" : ""}
                    >
                      Exportar PDF
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </Col>
          </Grid>
        </div>
      ) : null}
    </div>
  );
}
