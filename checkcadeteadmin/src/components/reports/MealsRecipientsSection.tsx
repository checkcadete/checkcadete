"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Toast, type ToastVariant } from "@/components/ui/Toast";
import { Avatar } from "@/components/ui/Avatar";
import { ApiError } from "@/lib/http/errors";
import { fetchMealsRecipientsReport, fetchMealsReceptions } from "@/lib/reports/client";
import {
  exportMealsRecipientsPdf,
  exportMealsRecipientsSummaryCsv,
  exportMealsReceptionsDetailCsv,
  formatSituation,
  formatMonthLabel,
  monthsSpanYears,
  MEALS_RECIPIENT_TYPE_LABELS,
} from "@/lib/reports/meals-recipients-export";
import type {
  MealsRecipientsReport,
  MealsRecipientStudent,
} from "@/lib/reports/types";
import { MEAL_TYPE_LABELS, type MealType } from "@/lib/meals/types";
import type { Course } from "@/lib/courses/types";

interface MealsRecipientsSectionProps {
  courses?: Course[];
}

const MEAL_TYPES_OPTIONS: { value: string; label: string }[] = [
  { value: "ALL", label: "Todos os tipos" },
  { value: "BREAKFAST", label: "Pequeno-almoço" },
  { value: "MORNING_SNACK", label: "Lanche da manhã" },
  { value: "LUNCH", label: "Almoço" },
  { value: "AFTERNOON_SNACK", label: "Lanche da tarde" },
  { value: "DINNER", label: "Jantar" },
];

function pad2(num: number): string {
  return String(num).padStart(2, "0");
}

function formatDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function MealsRecipientsSection({ courses = [] }: MealsRecipientsSectionProps) {
  // Preset calculations
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed

  // Initial range: últimos 2 meses
  const initialStartDate = new Date(year, month - 1, 1);
  const initialEndDate = new Date(year, month + 1, 0); // last day of this month

  const [startDate, setStartDate] = useState(formatDateInput(initialStartDate));
  const [endDate, setEndDate] = useState(formatDateInput(initialEndDate));
  const [selectedCursusId, setSelectedCursusId] = useState<number>(21);
  const [selectedType, setSelectedType] = useState<string>("ALL");

  // Report Data
  const [report, setReport] = useState<MealsRecipientsReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingDetail, setIsExportingDetail] = useState(false);

  // Student Filter
  const [studentSearch, setStudentSearch] = useState("");

  // Toast
  const [toast, setToast] = useState<{ title: string; message?: string; variant: ToastVariant } | null>(null);

  const showToast = (title: string, message?: string, variant: ToastVariant = "info") => {
    setToast({ title, message, variant });
  };

  // Preset Handlers
  const applyPreset = (preset: "thisMonth" | "lastMonth" | "last2Months") => {
    const current = new Date();
    const currYear = current.getFullYear();
    const currMonth = current.getMonth();

    if (preset === "thisMonth") {
      const from = new Date(currYear, currMonth, 1);
      const to = new Date(currYear, currMonth + 1, 0);
      setStartDate(formatDateInput(from));
      setEndDate(formatDateInput(to));
    } else if (preset === "lastMonth") {
      const from = new Date(currYear, currMonth - 1, 1);
      const to = new Date(currYear, currMonth, 0);
      setStartDate(formatDateInput(from));
      setEndDate(formatDateInput(to));
    } else if (preset === "last2Months") {
      // Mês passado + mês corrente, igual ao intervalo inicial.
      const from = new Date(currYear, currMonth - 1, 1);
      const to = new Date(currYear, currMonth + 1, 0);
      setStartDate(formatDateInput(from));
      setEndDate(formatDateInput(to));
    }
  };

  // Load Report
  const loadRecipientsReport = useCallback(async () => {
    if (!startDate || !endDate) return;

    if (startDate > endDate) {
      showToast("Data inválida", "A data de início deve ser anterior ou igual à data de fim.", "warning");
      return;
    }

    setIsLoading(true);
    try {
      const fromIso = `${startDate}T00:00:00.000+01:00`;
      const toIso = `${endDate}T23:59:59.999+01:00`;

      const data = await fetchMealsRecipientsReport({
        from: fromIso,
        to: toIso,
        cursusId: selectedCursusId,
        type: selectedType === "ALL" ? undefined : (selectedType as MealType),
      });

      setReport(data);
    } catch (err) {
      // Não deixa no ecrã (nem nas exportações) o relatório de outro período.
      setReport(null);
      const msg = err instanceof ApiError ? err.message : "Erro ao gerar relatório de refeições recebidas.";
      showToast("Erro ao carregar", msg, "error");
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate, selectedCursusId, selectedType]);

  useEffect(() => {
    void loadRecipientsReport();
  }, [loadRecipientsReport]);

  // Handle Export Summary CSV
  const handleExportSummaryCsv = () => {
    if (!report) return;
    try {
      exportMealsRecipientsSummaryCsv(report);
      showToast("Exportação concluída", "CSV de resumo gerado com sucesso.", "success");
    } catch (err) {
      showToast("Erro na exportação", "Não foi possível gerar o CSV de resumo.", "error");
    }
  };

  // Handle Export Detail CSV
  const handleExportDetailCsv = async () => {
    if (!startDate || !endDate) return;
    setIsExportingDetail(true);
    try {
      const fromIso = `${startDate}T00:00:00.000+01:00`;
      const toIso = `${endDate}T23:59:59.999+01:00`;

      const receptions = await fetchMealsReceptions({
        from: fromIso,
        to: toIso,
        cursusId: selectedCursusId,
        type: selectedType === "ALL" ? undefined : (selectedType as MealType),
      });

      exportMealsReceptionsDetailCsv(receptions);
      showToast("Exportação concluída", `CSV de detalhe com ${receptions.total} levantamentos gerado com sucesso.`, "success");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erro ao descarregar detalhe de refeições.";
      showToast("Erro na exportação", msg, "error");
    } finally {
      setIsExportingDetail(false);
    }
  };

  // Handle Export PDF
  const handleExportPdf = async () => {
    if (!report) return;
    setIsExportingPdf(true);
    try {
      await exportMealsRecipientsPdf(report);
      showToast("Exportação concluída", "Relatório PDF em formato A4 horizontal gerado com sucesso.", "success");
    } catch (err) {
      showToast("Erro na exportação", "Não foi possível gerar o PDF.", "error");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Filtered Students
  const filteredStudents = useMemo(() => {
    if (!report?.students) return [];
    const term = studentSearch.trim().toLowerCase();
    if (!term) return report.students;
    return report.students.filter(
      (s) =>
        s.login.toLowerCase().includes(term) ||
        s.displayName.toLowerCase().includes(term) ||
        s.email.toLowerCase().includes(term),
    );
  }, [report, studentSearch]);

  const monthsWithYear = report ? monthsSpanYears(report.months) : false;
  // Nº, Cadete, Email, Nível, Situação + tipos + meses + Total
  const tableColSpan = 6 + (report?.mealTypes.length ?? 0) + (report?.months.length ?? 0);

  const situationBadgeVariant = (situation: string | null) => {
    switch (situation) {
      case "ACTIVE":
        return "primary";
      case "STAFF":
        return "info";
      case "INACTIVE":
        return "warning";
      default:
        return "secondary";
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <Toast
          title={toast.title}
          message={toast.message}
          variant={toast.variant}
          onClose={() => setToast(null)}
        />
      )}

      {/* Control Panel Card */}
      <Card className="border border-border bg-surface">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="text-brand-turquoise">_</span>
                <span>Relatório de Refeições Recebidas</span>
              </CardTitle>
              <CardDescription>
                Consulta nominal de cadetes que levantaram refeições no período, com contagem por tipo e por mês.
              </CardDescription>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-black uppercase text-text-muted mr-1">Atalhos:</span>
              <button
                type="button"
                onClick={() => applyPreset("thisMonth")}
                className="rounded bg-surface-secondary px-2.5 py-1 text-xs font-bold text-text-muted hover:text-text-primary transition-colors border border-border"
              >
                Este Mês
              </button>
              <button
                type="button"
                onClick={() => applyPreset("lastMonth")}
                className="rounded bg-surface-secondary px-2.5 py-1 text-xs font-bold text-text-muted hover:text-text-primary transition-colors border border-border"
              >
                Mês Passado
              </button>
              <button
                type="button"
                onClick={() => applyPreset("last2Months")}
                className="rounded bg-surface-secondary px-2.5 py-1 text-xs font-bold text-text-muted hover:text-text-primary transition-colors border border-border"
              >
                Últimos 2 Meses
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-0">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-text-muted">
                Data Início (00:00)
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-text-muted">
                Data Fim (23:59)
              </label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-text-muted">
                Cursus
              </label>
              <Select
                value={String(selectedCursusId)}
                onChange={(val) => setSelectedCursusId(Number(val))}
                options={[
                  { value: "21", label: "42 Cursus (21)" },
                  ...courses
                    .filter((c) => c.id !== 21)
                    .map((c) => ({ value: String(c.id), label: `${c.name} (${c.id})` })),
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-text-muted">
                Tipo de Refeição
              </label>
              <Select
                value={selectedType}
                onChange={(val) => setSelectedType(val)}
                options={MEAL_TYPES_OPTIONS}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-2 border-t border-border/60 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-text-muted">
              Fuso horário fixo: <span className="font-mono font-bold text-text-primary">Africa/Luanda (+01:00)</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                iconLeft="RefreshCw"
                onClick={() => void loadRecipientsReport()}
                disabled={isLoading}
              >
                {isLoading ? "A Actualizar..." : "Filtrar"}
              </Button>

              <Button
                variant="secondary"
                iconLeft="Printer"
                onClick={() => void handleExportPdf()}
                disabled={isLoading || !report || isExportingPdf}
              >
                {isExportingPdf ? "A Gerar PDF..." : "Exportar PDF"}
              </Button>

              <Button
                variant="secondary"
                iconLeft="FileSpreadsheet"
                onClick={handleExportSummaryCsv}
                disabled={isLoading || !report}
              >
                CSV Resumo
              </Button>

              <Button
                variant="secondary"
                iconLeft="Download"
                onClick={() => void handleExportDetailCsv()}
                disabled={isLoading || isExportingDetail}
              >
                {isExportingDetail ? "A Descarregar..." : "CSV Detalhe"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Intra Status Warning */}
      {report && !report.intra.available && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-300">
          <Icon name="AlertTriangle" size="sm" className="shrink-0 text-amber-400" />
          <div className="flex-1">
            <span className="font-bold">Aviso Intra:</span> Nível e situação indisponíveis no momento —{" "}
            {report.intra.message || "sessão de staff expirada na Intra. Volte a entrar e gere de novo."}
          </div>
        </div>
      )}

      {/* Totals KPI Cards */}
      {report && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Card className="border border-border bg-surface/50">
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
                <span>Estudantes</span>
                <Icon name="Users" size="xs" />
              </div>
              <div className="mt-1 text-2xl font-black text-text-primary">
                {report.totals.students.toLocaleString("pt-AO")}
              </div>
              <p className="text-[10px] text-text-muted">Cadetes que receberam refeições</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-surface/50">
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
                <span>Refeições Servidas</span>
                <Icon name="Coffee" size="xs" />
              </div>
              <div className="mt-1 text-2xl font-black text-[#1BA0DC]">
                {report.totals.mealsServed.toLocaleString("pt-AO")}
              </div>
              <p className="text-[10px] text-text-muted">Eventos de refeição criados</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-surface/50">
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
                <span>Preparadas</span>
                <Icon name="Utensils" size="xs" />
              </div>
              <div className="mt-1 text-2xl font-black text-text-primary">
                {report.totals.quantity.toLocaleString("pt-AO")}
              </div>
              <p className="text-[10px] text-text-muted">Quantidade total confeccionada</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-surface/50">
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
                <span>Total Recebidas</span>
                <Icon name="CheckCircle2" size="xs" className="text-emerald-400" />
              </div>
              <div className="mt-1 text-2xl font-black text-emerald-400">
                {report.totals.receptions.toLocaleString("pt-AO")}
              </div>
              <p className="text-[10px] text-text-muted">Levantamentos validados</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-surface/50">
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
                <span>Sobraram</span>
                <Icon name="PieChart" size="xs" className="text-amber-400" />
              </div>
              <div className="mt-1 text-2xl font-black text-amber-400">
                {report.totals.remaining.toLocaleString("pt-AO")}
              </div>
              <p className="text-[10px] text-text-muted">Preparadas − recebidas</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Monthly & Meal Types Breakdown Chips */}
      {report && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* By Type Breakdown */}
          <Card className="border border-border bg-surface">
            <CardHeader className="py-3 px-4 border-b border-border">
              <div className="text-xs font-black uppercase tracking-wider text-text-muted">
                Distribuição por Tipo de Refeição
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {report.mealTypes.map((t) => {
                  const count = report.totals.byType[t] ?? 0;
                  const remaining = report.totals.remainingByType?.[t] ?? 0;
                  const label = MEAL_TYPE_LABELS[t] || t;
                  return (
                    <div
                      key={t}
                      className="rounded border border-border/80 bg-surface-secondary/40 p-2.5 text-xs"
                    >
                      <div className="font-bold text-text-primary truncate">{label}</div>
                      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-1">
                        <span className="text-base font-black text-brand-turquoise">{count}</span>
                        <span className="text-[10px] text-text-muted">sobras: {remaining}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* By Month Breakdown */}
          <Card className="border border-border bg-surface">
            <CardHeader className="py-3 px-4 border-b border-border">
              <div className="text-xs font-black uppercase tracking-wider text-text-muted">
                Evolução por Mês
              </div>
            </CardHeader>
            <CardContent className="p-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {report.months.map((m) => {
                  const count = report.totals.byMonth[m] ?? 0;
                  const remaining = report.totals.remainingByMonth?.[m] ?? 0;
                  return (
                    <div
                      key={m}
                      className="rounded border border-border/80 bg-surface-secondary/40 p-2.5 text-xs"
                    >
                      <div className="font-bold text-text-primary capitalize">
                        {formatMonthLabel(m, { withYear: monthsWithYear })}
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-1">
                        <span className="text-base font-black text-[#E040FB]">{count}</span>
                        <span className="text-[10px] text-text-muted">sobras: {remaining}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Students Nominal Table */}
      <Card className="overflow-hidden border border-border bg-surface">
        <div className="p-4 border-b border-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black uppercase text-text-muted tracking-wider">
              Lista Nominal de Destinatários
            </span>
            {report && (
              <Badge variant="secondary" size="sm">
                {filteredStudents.length} {filteredStudents.length === 1 ? "estudante" : "estudantes"}
              </Badge>
            )}
          </div>

          <div className="relative max-w-xs flex-1">
            <Input
              placeholder="Pesquisar por login ou nome..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              iconLeft="Search"
            />
            {studentSearch && (
              <button
                onClick={() => setStudentSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              >
                <Icon name="X" size="xs" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface/80 text-[10px] font-black uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-3 py-3 w-10 text-center">Nº</th>
                <th className="px-3 py-3">Cadete</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3 text-center">Nível</th>
                <th className="px-3 py-3 text-center">Situação</th>

                {/* Colunas dos tipos */}
                {report?.mealTypes.map((t) => (
                  <th key={t} className="px-2.5 py-3 text-center whitespace-nowrap">
                    {MEALS_RECIPIENT_TYPE_LABELS[t]?.pdf || t}
                  </th>
                ))}

                {/* Colunas dos meses */}
                {report?.months.map((m) => (
                  <th key={m} className="px-2.5 py-3 text-center whitespace-nowrap capitalize">
                    {formatMonthLabel(m, { withYear: monthsWithYear, short: true })}
                  </th>
                ))}

                <th className="px-3 py-3 text-center font-black text-text-primary bg-surface-secondary/40">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={tableColSpan} className="py-16 text-center text-text-muted">
                    <div className="inline-flex items-center gap-2">
                      <Icon name="Loader2" size="sm" className="animate-spin text-brand-turquoise" />
                      <span>A carregar lista nominal de cadetes...</span>
                    </div>
                  </td>
                </tr>
              ) : !report || filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={tableColSpan} className="py-16 text-center text-text-muted">
                    <Icon name="Inbox" size="lg" className="mx-auto mb-2 opacity-50" />
                    {report && report.students.length > 0 ? (
                      <p className="font-semibold">Nenhum estudante corresponde a &quot;{studentSearch}&quot;</p>
                    ) : (
                      <>
                        <p className="font-semibold">Nenhum registo de refeições no período</p>
                        <p className="text-[11px] mt-0.5">Tente expandir o intervalo de datas ou alterar os filtros.</p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student: MealsRecipientStudent) => (
                  <tr
                    key={student.userId}
                    className="transition-colors hover:bg-surface-secondary/30"
                  >
                    <td className="px-3 py-2.5 text-center font-mono text-text-muted">
                      {student.position}
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          src={student.imageUrl || undefined}
                          alt={student.displayName}
                          fallback={student.displayName}
                          size="sm"
                        />
                        <div>
                          <div className="font-bold text-text-primary">{student.displayName}</div>
                          <div className="font-mono text-[10px] text-brand-turquoise">@{student.login}</div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px] text-text-muted">
                      {student.email}
                    </td>

                    <td className="px-3 py-2.5 text-center font-mono font-bold whitespace-nowrap text-text-primary">
                      {student.level != null ? student.level.toFixed(2) : "—"}
                    </td>

                    <td className="px-3 py-2.5 text-center whitespace-nowrap">
                      <Badge variant={situationBadgeVariant(student.situation)} size="sm">
                        {formatSituation(student.situation)}
                      </Badge>
                    </td>

                    {/* Meal Types columns */}
                    {report.mealTypes.map((t) => {
                      const count = student.byType[t] ?? 0;
                      return (
                        <td
                          key={t}
                          className={`px-2.5 py-2.5 text-center font-mono font-bold ${
                            count > 0 ? "text-text-primary" : "text-text-muted/40"
                          }`}
                        >
                          {count}
                        </td>
                      );
                    })}

                    {/* Months columns */}
                    {report.months.map((m) => {
                      const count = student.byMonth[m] ?? 0;
                      return (
                        <td
                          key={m}
                          className={`px-2.5 py-2.5 text-center font-mono font-bold ${
                            count > 0 ? "text-[#E040FB]" : "text-text-muted/40"
                          }`}
                        >
                          {count}
                        </td>
                      );
                    })}

                    <td className="px-3 py-2.5 text-center font-mono font-black text-sm text-emerald-400 bg-surface-secondary/30">
                      {student.total}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
