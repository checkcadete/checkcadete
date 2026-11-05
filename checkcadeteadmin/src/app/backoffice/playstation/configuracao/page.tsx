"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Toast } from "@/components/ui/Toast";
import {
  PlaystationHeader,
  usePsCanEditSettings,
} from "@/components/playstation/PlaystationShared";
import { fetchCursusProjects, fetchSettings, updateSettings } from "@/lib/playstation/client";
import { errorMessage, formatLuanda } from "@/lib/playstation/format";
import type { IntraProjectItem, PsSettings } from "@/lib/playstation/types";

const sortedNumbers = (values: number[]) => [...values].sort((a, b) => a - b);

const WEEKDAYS = [
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
];

export default function ConfiguracaoPage() {
  // PATCH /settings exige o papel ADMIN (ou super admin), não basta entrar no painel
  const isAdmin = usePsCanEditSettings();

  const [settings, setSettings] = useState<PsSettings | null>(null);
  const [cursusProjects, setCursusProjects] = useState<IntraProjectItem[]>([]);
  const [projectSearch, setProjectSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cursusError, setCursusError] = useState<string | null>(null);

  // Form State (preenchido com os valores da API; o formulário só aparece depois de carregar)
  const [timezone, setTimezone] = useState("");
  const [openWeekdays, setOpenWeekdays] = useState<number[]>([]);
  const [openTime, setOpenTime] = useState("");
  const [closeTime, setCloseTime] = useState("");
  const [minAdvanceMin, setMinAdvanceMin] = useState(0);
  const [maxDailyMin, setMaxDailyMin] = useState(0);
  const [slotStepMin, setSlotStepMin] = useState(0);
  const [maxAdvanceDays, setMaxAdvanceDays] = useState(0);
  const [maxUpcomingPerUser, setMaxUpcomingPerUser] = useState(0);
  const [noShowGraceMin, setNoShowGraceMin] = useState(0);
  const [maxExtensionMin, setMaxExtensionMin] = useState(0);
  const [maxPace, setMaxPace] = useState(0);
  const [minEvaluations, setMinEvaluations] = useState(0);
  const [evaluationWindowDays, setEvaluationWindowDays] = useState(0);
  const [checkMilestoneDeadline, setCheckMilestoneDeadline] = useState(false);
  const [intraCacheMinutes, setIntraCacheMinutes] = useState(0);
  const [requiredSlugs, setRequiredSlugs] = useState<string[]>([]);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  // Preenche o formulário com os valores guardados na API
  const fillForm = useCallback((sett: PsSettings) => {
    setSettings(sett);
    setTimezone(sett.timezone);
    setOpenWeekdays(sett.openWeekdays);
    setOpenTime(sett.openTime);
    setCloseTime(sett.closeTime);
    setMinAdvanceMin(sett.minAdvanceMin);
    setMaxDailyMin(sett.maxDailyMin);
    setSlotStepMin(sett.slotStepMin);
    setMaxAdvanceDays(sett.maxAdvanceDays);
    setMaxUpcomingPerUser(sett.maxUpcomingPerUser);
    setNoShowGraceMin(sett.noShowGraceMin);
    setMaxExtensionMin(sett.maxExtensionMin);
    setMaxPace(sett.maxPace);
    setMinEvaluations(sett.minEvaluations);
    setEvaluationWindowDays(sett.evaluationWindowDays);
    setCheckMilestoneDeadline(sett.checkMilestoneDeadline);
    setIntraCacheMinutes(sett.intraCacheMinutes);
    setRequiredSlugs(sett.requiredProjectSlugs);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setCursusError(null);
    try {
      const [sett, projs] = await Promise.all([
        fetchSettings(),
        fetchCursusProjects().catch((err) => {
          setCursusError(errorMessage(err, "Não foi possível obter os projectos do cursus."));
          return [] as IntraProjectItem[];
        }),
      ]);
      fillForm(sett);
      setCursusProjects(projs);
    } catch (err) {
      setError(errorMessage(err, "Falha ao carregar configurações."));
    } finally {
      setIsLoading(false);
    }
  }, [fillForm]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadData();
    });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const toggleWeekday = (day: number) => {
    if (!isAdmin) return;
    setOpenWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  };

  const toggleProjectSlug = (slug: string) => {
    if (!isAdmin) return;
    setRequiredSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  // Valores actuais do formulário, no formato do PATCH /settings
  const formPayload = useMemo(
    () => ({
      timezone,
      openWeekdays: sortedNumbers(openWeekdays),
      openTime,
      closeTime,
      minAdvanceMin: Number(minAdvanceMin),
      maxDailyMin: Number(maxDailyMin),
      slotStepMin: Number(slotStepMin),
      maxAdvanceDays: Number(maxAdvanceDays),
      maxUpcomingPerUser: Number(maxUpcomingPerUser),
      noShowGraceMin: Number(noShowGraceMin),
      maxExtensionMin: Number(maxExtensionMin),
      maxPace: Number(maxPace),
      minEvaluations: Number(minEvaluations),
      evaluationWindowDays: Number(evaluationWindowDays),
      checkMilestoneDeadline,
      intraCacheMinutes: Number(intraCacheMinutes),
      requiredProjectSlugs: requiredSlugs,
    }),
    [
      timezone,
      openWeekdays,
      openTime,
      closeTime,
      minAdvanceMin,
      maxDailyMin,
      slotStepMin,
      maxAdvanceDays,
      maxUpcomingPerUser,
      noShowGraceMin,
      maxExtensionMin,
      maxPace,
      minEvaluations,
      evaluationWindowDays,
      checkMilestoneDeadline,
      intraCacheMinutes,
      requiredSlugs,
    ],
  );

  // Alterações feitas no ecrã que ainda não foram enviadas para a API
  const isDirty = useMemo(() => {
    if (!settings) return false;
    const saved = Object.fromEntries(
      Object.keys(formPayload).map((key) => [key, settings[key as keyof PsSettings]]),
    );
    saved.openWeekdays = sortedNumbers(settings.openWeekdays);
    return JSON.stringify(saved) !== JSON.stringify(formPayload);
  }, [settings, formPayload]);

  // Avisa antes de sair ou recarregar a página com alterações por guardar
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    if (openTime >= closeTime) {
      const message = "O horário de abertura tem de ser inferior ao horário de fecho.";
      setError(message);
      setToastMessage({ title: message, variant: "error" });
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const res = await updateSettings(formPayload);

      // A API normaliza alguns valores (ex.: slugs sem espaços nem repetidos)
      fillForm(res);
      setToastMessage({ title: "Configurações guardadas com sucesso.", variant: "success" });
    } catch (err) {
      const message = errorMessage(err, "Falha ao gravar configurações.");
      setError(message);
      setToastMessage({ title: message, variant: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredProjects = cursusProjects.filter(
    (p) =>
      p.name.toLowerCase().includes(projectSearch.toLowerCase()) ||
      p.slug.toLowerCase().includes(projectSearch.toLowerCase()),
  );

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Configurações do Módulo"
        description="Parâmetros de horários, regras de reserva e critérios pedagógicos definidos na Política PlayStation (Agosto 2025)."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {settings && (
              <span className="text-text-muted text-xs">
                Última actualização: {formatLuanda(settings.updatedAt)}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              isLoading={isLoading}
              iconLeft="RefreshCw"
            >
              Actualizar
            </Button>
          </div>
        }
      />

      {/* Alerta de Permissão para STAFF */}
      {!isAdmin && (
        <div className="flex items-center gap-2.5 border-2 border-amber-500 bg-amber-500/10 p-4 text-xs text-amber-700 dark:text-amber-400">
          <Icon name="ShieldAlert" size="md" className="shrink-0 text-amber-500" />
          <div>
            <span className="block font-bold tracking-wider uppercase">
              Modo de Leitura (Acesso Staff)
            </span>
            <span>
              Apenas administradores podem alterar as configurações do módulo. Os valores abaixo
              refletem a política activa.
            </span>
          </div>
        </div>
      )}

      {/* Erro */}
      {error && (
        <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-4 text-xs font-semibold text-red-500">
          <Icon name="AlertCircle" size="sm" />
          <span>{error}</span>
        </div>
      )}

      {settings && (
        <form onSubmit={handleSave} className="space-y-6">
          {/* GRUPO 1: HORÁRIO & DIAS DE FUNCIONAMENTO */}
          <Card className="border-border bg-surface space-y-4 border p-5">
            <div className="border-border border-b pb-2">
              <h3 className="text-text-primary flex items-center gap-2 text-sm font-black tracking-wider uppercase">
                <Icon name="Clock" size="sm" className="text-[#2E75FF]" />
                Horário & Dias de Abertura (Art. 4.º-a)
              </h3>
              <p className="text-text-muted mt-0.5 text-xs">
                Por defeito: segunda a sexta, 08:00 às 17:00 (Fuso de Luanda).
              </p>
            </div>

            <div className="space-y-3">
              <label className="text-text-primary block text-xs font-black tracking-wider uppercase">
                Dias da Semana Abertos
              </label>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((w) => {
                  const isSelected = openWeekdays.includes(w.value);
                  return (
                    <button
                      key={w.value}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => toggleWeekday(w.value)}
                      className={`border px-3 py-1.5 text-xs font-bold transition-all ${
                        isSelected
                          ? "border-[#2E75FF] bg-[#2E75FF] text-white"
                          : "bg-surface text-text-secondary border-border hover:border-text-primary"
                      } ${!isAdmin ? "cursor-not-allowed opacity-80" : "cursor-pointer"}`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Input
                  label="Abertura (HH:mm)"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  disabled={!isAdmin}
                  placeholder="08:00"
                />
              </div>
              <div>
                <Input
                  label="Fecho (HH:mm)"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  disabled={!isAdmin}
                  placeholder="17:00"
                />
              </div>
              <div>
                <Input
                  label="Fuso Horário IANA"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  disabled={!isAdmin}
                  placeholder="Africa/Luanda"
                />
              </div>
            </div>
          </Card>

          {/* GRUPO 2: REGRAS DE RESERVAS & LIMITES */}
          <Card className="border-border bg-surface space-y-4 border p-5">
            <div className="border-border border-b pb-2">
              <h3 className="text-text-primary flex items-center gap-2 text-sm font-black tracking-wider uppercase">
                <Icon name="Calendar" size="sm" className="text-[#2E75FF]" />
                Regras de Reserva & Tolerâncias (Art. 4.º-c, 4.º-f)
              </h3>
              <p className="text-text-muted mt-0.5 text-xs">
                Controla antecedência, limites diários e tolerância para marcação de faltas.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <div>
                <Input
                  label="Antecedência Mínima (min)"
                  type="number"
                  value={minAdvanceMin}
                  onChange={(e) => setMinAdvanceMin(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText="Art. 4.º-c: 30 minutos"
                />
              </div>
              <div>
                <Input
                  label="Máximo por Dia (min)"
                  type="number"
                  value={maxDailyMin}
                  onChange={(e) => setMaxDailyMin(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText="Art. 4.º-f: 60 minutos"
                />
              </div>
              <div>
                <Input
                  label="Granularidade / Passo (min)"
                  type="number"
                  value={slotStepMin}
                  onChange={(e) => setSlotStepMin(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText={`${slotStepMin} min (5, 10, 15, 20, 30 ou 60)`}
                />
              </div>
              <div>
                <Input
                  label="Tolerância de Falta (min)"
                  type="number"
                  value={noShowGraceMin}
                  onChange={(e) => setNoShowGraceMin(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText={`${noShowGraceMin} min após o início`}
                />
              </div>
              <div>
                <Input
                  label="Máx. Prolongamento (min)"
                  type="number"
                  value={maxExtensionMin}
                  onChange={(e) => setMaxExtensionMin(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText="Art. 4.º-f: até 60 min"
                />
              </div>
              <div>
                <Input
                  label="Antecedência Máx. (dias)"
                  type="number"
                  value={maxAdvanceDays}
                  onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText={`${maxAdvanceDays} dias`}
                />
              </div>
              <div>
                <Input
                  label="Reservas Activas / Cadete"
                  type="number"
                  value={maxUpcomingPerUser}
                  onChange={(e) => setMaxUpcomingPerUser(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText={`${maxUpcomingPerUser} reserva(s) futura(s)`}
                />
              </div>
              <div>
                <Input
                  label="Cache da Intra (min)"
                  type="number"
                  value={intraCacheMinutes}
                  onChange={(e) => setIntraCacheMinutes(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText={`${intraCacheMinutes} minutos`}
                />
              </div>
            </div>
          </Card>

          {/* GRUPO 3: CRITÉRIOS PEDAGÓGICOS */}
          <Card className="border-border bg-surface space-y-4 border p-5">
            <div className="border-border border-b pb-2">
              <h3 className="text-text-primary flex items-center gap-2 text-sm font-black tracking-wider uppercase">
                <Icon name="Gauge" size="sm" className="text-[#2E75FF]" />
                Critérios de Avaliação Pedagógica (Art. 3.º-c, 3.º-d, 3.º-f)
              </h3>
              <p className="text-text-muted mt-0.5 text-xs">
                Validações académicas automáticas executadas pela API antes de permitir a reserva.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Input
                  label="Ritmo Máximo Aceitável"
                  type="number"
                  value={maxPace}
                  onChange={(e) => setMaxPace(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText="Art. 3.º-c: máx 22"
                />
              </div>
              <div>
                <Input
                  label="Avaliações Mínimas"
                  type="number"
                  value={minEvaluations}
                  onChange={(e) => setMinEvaluations(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText="Art. 3.º-d: 4 avaliações ('acima de 3')"
                />
              </div>
              <div>
                <Input
                  label="Janela de Avaliações (dias)"
                  type="number"
                  value={evaluationWindowDays}
                  onChange={(e) => setEvaluationWindowDays(Number(e.target.value))}
                  disabled={!isAdmin}
                  helperText={`Últimos ${evaluationWindowDays} dias`}
                />
              </div>
            </div>

            <div className="bg-secondary/30 border-border border p-3">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={checkMilestoneDeadline}
                  onChange={(e) => setCheckMilestoneDeadline(e.target.checked)}
                  disabled={!isAdmin}
                  className="h-4 w-4"
                />
                <span className="text-text-primary text-xs font-bold">
                  Validar prazo da milestone (Art. 3.º-f): considerar cadetes com atraso de
                  milestone como não elegíveis.
                </span>
              </label>
            </div>
          </Card>

          {/* GRUPO 4: ÓRBITAS DO HOLY GRAPH (Art. 3.º-b) */}
          <Card className="border-border bg-surface space-y-4 border p-5">
            <div className="border-border border-b pb-2">
              <h3 className="text-text-primary flex items-center gap-2 text-sm font-black tracking-wider uppercase">
                <Icon name="Layers" size="sm" className="text-[#2E75FF]" />
                Órbitas do Holy Graph (Art. 3.º-b)
              </h3>
              <p className="text-text-muted mt-0.5 text-xs">
                Projectos necessários para comprovar a conclusão da 2.ª Órbita.
              </p>
            </div>

            {requiredSlugs.length === 0 && (
              <div className="border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-bold text-amber-700 dark:text-amber-400">
                Enquanto a lista estiver vazia, nenhum cadete é elegível para reservar.
              </div>
            )}

            {/* Projectos Seleccionados */}
            <div>
              <span className="text-text-primary mb-2 block text-xs font-black uppercase">
                Projectos Seleccionados ({requiredSlugs.length}):
              </span>
              <div className="flex flex-wrap gap-2">
                {requiredSlugs.map((slug) => (
                  <div
                    key={slug}
                    className="flex items-center gap-1.5 border border-[#2E75FF]/40 bg-[#2E75FF]/15 px-2.5 py-1 font-mono text-xs font-bold text-[#2E75FF]"
                  >
                    <span>{slug}</span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => toggleProjectSlug(slug)}
                        className="ml-1 cursor-pointer hover:text-red-500"
                      >
                        <Icon name="X" size="xs" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Selector com Pesquisa sobre o catálogo de projectos do cursus */}
            <div className="border-border space-y-2 border-t pt-2">
              <span className="text-text-primary block text-xs font-bold">
                Pesquisar e Adicionar Projectos do Cursus ({cursusProjects.length} disponíveis):
              </span>
              <Input
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Digite o nome ou slug do projecto (ex.: libft, printf, get_next_line)..."
                iconLeft="Search"
                showPrefix={false}
                disabled={!isAdmin}
              />

              {cursusError && (
                <div className="border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
                  {cursusError}
                </div>
              )}

              <div className="border-border bg-surface divide-border max-h-48 divide-y overflow-y-auto border text-xs">
                {filteredProjects.slice(0, 50).map((proj) => {
                  const isSelected = requiredSlugs.includes(proj.slug);
                  return (
                    <div
                      key={proj.slug}
                      className="hover:bg-secondary/40 flex items-center justify-between gap-2 p-2.5 transition-colors"
                    >
                      <div className="min-w-0">
                        <span className="text-text-primary font-bold">{proj.name}</span>
                        <span className="text-text-muted block font-mono text-[11px] break-all">
                          {proj.slug}
                        </span>
                      </div>
                      {isAdmin && (
                        <Button
                          type="button"
                          variant={isSelected ? "destructive" : "secondary"}
                          size="sm"
                          onClick={() => toggleProjectSlug(proj.slug)}
                        >
                          {isSelected ? "Remover" : "Adicionar"}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* Botão de Guardar */}
          {isAdmin && (
            <div className="bg-surface/95 border-border sticky bottom-0 z-10 flex flex-col items-stretch justify-between gap-3 border-t py-4 backdrop-blur sm:flex-row sm:items-center">
              <span
                className={`flex items-center gap-2 text-xs font-bold ${
                  isDirty ? "text-amber-500" : "text-text-muted"
                }`}
              >
                <Icon name={isDirty ? "AlertTriangle" : "CheckCircle"} size="sm" />
                {isDirty
                  ? "Tens alterações por guardar. Só ficam gravadas depois de clicares em Guardar."
                  : "Todas as alterações estão guardadas."}
              </span>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSaving}
                iconLeft="Save"
              >
                Guardar Todas as Configurações
              </Button>
            </div>
          )}
        </form>
      )}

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
