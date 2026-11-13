"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Table } from "@/components/ui/Table";
import { Toast } from "@/components/ui/Toast";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  ErrorBox,
  PACE_COLOR,
  PaceHeader,
  RuleStateBadge,
  SafetyLimitAlert,
  errorMessage,
  useCanManagePace,
} from "@/components/pace/PaceShared";
import { PaceRuleFormModal } from "@/components/pace/PaceRuleFormModal";
import {
  ExemptionModal,
  describeExemptionResult,
  type ExemptionTarget,
} from "@/components/pace/ExemptionModal";
import {
  enforcePaceRule,
  fetchPaceRule,
  fetchPaceRulePreview,
  readExpectedSuspensionsConflict,
  setPaceRuleDryRun,
  updatePaceRule,
} from "@/lib/pace/client";
import {
  PACE_SOURCE_LABEL,
  SKIP_REASON_LABEL,
  describeEnforcement,
  evaluationFailed,
  formatCohort,
  formatDay,
  formatLuanda,
  isStale,
  ruleState,
  studentLabel,
} from "@/lib/pace/format";
import type {
  EnforcementSummary,
  PaceRulePreview,
  PaceWouldSuspend,
  SkipReason,
} from "@/lib/pace/types";

type ToastState = { title: string; message?: string; variant: "success" | "error" | "warning" };
type SortKey = "login" | "pace" | "milestone" | "deadline";

/** CSV gerado no cliente com a lista "a suspender" (separador ";", como o resto do painel). */
function downloadCsv(preview: PaceRulePreview) {
  const header = [
    "login",
    "intraId",
    "pace",
    "milestone",
    "prazo_milestone",
    "origem",
    "dados_de",
    "ja_suspenso",
  ];
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = preview.wouldSuspend.map((s) =>
    [
      s.login,
      s.intraId,
      s.pace,
      s.milestone,
      s.deadline ? formatDay(s.deadline) : "",
      s.paceSource ? PACE_SOURCE_LABEL[s.paceSource] : "",
      s.paceUpdatedAt ? formatLuanda(s.paceUpdatedAt) : "",
      s.currentlySuspended ? "sim" : "não",
    ]
      .map(escape)
      .join(";"),
  );
  const blob = new Blob(["﻿" + [header.join(";"), ...rows].join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pace-${preview.rule.name.replace(/[^\w-]+/g, "_")}-a-suspender.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** "06/11/2026 às 00:00" a partir do formato curto de Luanda. */
const luandaWithAt = (iso: string) => formatLuanda(iso).replace(", ", " às ");

export default function PaceRuleReportPage() {
  const { id: ruleId } = useParams<{ id: string }>();
  const router = useRouter();
  const canManage = useCanManagePace();

  const [preview, setPreview] = useState<PaceRulePreview | null>(null);
  /** Suspensos por esta regra (GET /rules/:id); null se o pedido falhar. */
  const [suspendedByRule, setSuspendedByRule] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "pace", dir: -1 });

  const [isEnforceOpen, setIsEnforceOpen] = useState(false);
  const [typedCount, setTypedCount] = useState("");
  const [isDryRunOpen, setIsDryRunOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [exemptionTarget, setExemptionTarget] = useState<ExemptionTarget | null>(null);

  const [lastSummary, setLastSummary] = useState<EnforcementSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadPreview = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        // As contagens são um complemento: se falharem, o relatório continua a abrir.
        const [data, detail] = await Promise.all([
          fetchPaceRulePreview(ruleId),
          fetchPaceRule(ruleId).catch(() => null),
        ]);
        if (!isCancelled()) {
          setPreview(data);
          setSuspendedByRule(detail?.counts.suspended ?? null);
        }
      } catch (error) {
        if (!isCancelled())
          setLoadError(errorMessage(error, "Não foi possível carregar o relatório."));
      } finally {
        if (!isCancelled()) setIsLoading(false);
      }
    },
    [ruleId],
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadPreview(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [loadPreview]);

  const rows = useMemo(() => {
    if (!preview) return [];
    const term = search.trim().toLowerCase();
    const filtered = term
      ? preview.wouldSuspend.filter((s) => studentLabel(s).toLowerCase().includes(term))
      : preview.wouldSuspend;
    const value = (s: PaceWouldSuspend): string | number =>
      sort.key === "login" ? studentLabel(s) : (s[sort.key] ?? (sort.key === "deadline" ? "" : -1));
    return [...filtered].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
  }, [preview, search, sort]);

  const rule = preview?.rule;
  const state = rule ? ruleState(rule) : null;
  const currentlySuspended = preview?.wouldSuspend.filter((s) => s.currentlySuspended).length ?? 0;
  // Quem recupera os benefícios ao voltar à simulação: todos os suspensos por esta regra,
  // incluindo os que já não aparecem em "a suspender" (ex.: pace melhorou desde a última avaliação).
  const suspendedToRestore = suspendedByRule ?? currentlySuspended;
  const skippedEntries = Object.entries(preview?.totals.skipped ?? {}) as [SkipReason, number][];
  const transcenders = preview?.totals.transcenders ?? 0;
  const skippedTotal = skippedEntries.reduce((sum, [, n]) => sum + n, 0) + transcenders;
  // Sem estudantes na turma não há dados a avaliar (oldestPaceData vem null).
  const dataIsStale = preview
    ? preview.totals.students > 0 && isStale(preview.oldestPaceData)
    : false;

  const toggleSort = (key: SortKey) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: 1 }));
  const sortHeader = (key: SortKey, label: string) =>
    `${label}${sort.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}`;

  /* ---------------- Acções ---------------- */

  const confirmEnforce = async () => {
    if (!preview || Number(typedCount) !== preview.expectedSuspensions) return;
    setIsActing(true);
    setActionError(null);
    try {
      const result = await enforcePaceRule(ruleId, Number(typedCount));
      setIsEnforceOpen(false);
      setLastSummary(result.enforcement ?? null);
      const when =
        new Date(result.data.enforceFrom).getTime() > Date.now()
          ? `As suspensões são aplicadas a partir de ${luandaWithAt(result.data.enforceFrom)} (hora de Luanda).`
          : "Regra em vigor: as suspensões foram aplicadas.";
      setToast(
        evaluationFailed(result)
          ? { title: "Regra activada.", message: result.message, variant: "warning" }
          : {
              title: "Regra activada.",
              message: `${when} ${describeEnforcement(result.enforcement)}`,
              variant: "success",
            },
      );
      await loadPreview();
    } catch (error) {
      // Os dados mudaram entre o relatório e a confirmação: nunca reenviar com o
      // número novo. Recarrega e obriga a ler e escrever outra vez.
      if (readExpectedSuspensionsConflict(error) !== null) {
        setIsEnforceOpen(false);
        setNotice(
          errorMessage(
            error,
            "Os dados mudaram desde que abriu o relatório. Reveja os números e confirme de novo.",
          ),
        );
        await loadPreview();
      } else {
        setActionError(errorMessage(error, "Não foi possível activar a regra."));
        // O backend garante que um erro (ex.: 409 "avaliação em curso") não altera a regra;
        // recarregar é inofensivo e mostra sempre o estado actual.
        void loadPreview();
      }
    } finally {
      setIsActing(false);
    }
  };

  const confirmDryRun = async () => {
    setIsActing(true);
    setActionError(null);
    try {
      const result = await setPaceRuleDryRun(ruleId);
      setIsDryRunOpen(false);
      setLastSummary(result.enforcement ?? null);
      setToast(
        evaluationFailed(result)
          ? { title: "Regra em modo de simulação.", message: result.message, variant: "warning" }
          : {
              title: result.message,
              message: describeEnforcement(result.enforcement),
              variant: "success",
            },
      );
      await loadPreview();
    } catch (error) {
      setActionError(errorMessage(error, "Não foi possível voltar à simulação."));
      // Nada foi alterado em caso de erro; recarregar só mostra o estado actual.
      void loadPreview();
    } finally {
      setIsActing(false);
    }
  };

  const reactivate = async () => {
    setIsActing(true);
    try {
      const result = await updatePaceRule(ruleId, { active: true });
      setLastSummary(result.enforcement ?? null);
      setToast(
        evaluationFailed(result)
          ? { title: "Regra reactivada em simulação.", message: result.message, variant: "warning" }
          : { title: "Regra reactivada em simulação.", variant: "success" },
      );
      await loadPreview();
    } catch (error) {
      setToast({ title: errorMessage(error, "Não foi possível reactivar."), variant: "error" });
    } finally {
      setIsActing(false);
    }
  };

  /* ---------------- Render ---------------- */

  const actions = rule && (
    <>
      <Button
        variant="ghost"
        size="sm"
        iconLeft="RefreshCw"
        className="border border-white/20 text-white hover:bg-white/10"
        onClick={() => void loadPreview()}
        isLoading={isLoading}
      >
        Actualizar relatório
      </Button>
      {canManage && state === "DRY_RUN" && (
        <Button
          variant="outline"
          size="sm"
          iconLeft="ShieldBan"
          disabled={isActing || isLoading}
          onClick={() => {
            setTypedCount("");
            setActionError(null);
            setIsEnforceOpen(true);
          }}
        >
          Activar regra
        </Button>
      )}
      {canManage && (state === "WAITING" || state === "ENFORCED") && (
        <Button
          variant="ghost"
          size="sm"
          iconLeft="FlaskConical"
          className="border border-amber-400/60 !text-amber-300 hover:bg-amber-400/10"
          disabled={isActing}
          onClick={() => {
            setActionError(null);
            setIsDryRunOpen(true);
          }}
        >
          Voltar à simulação
        </Button>
      )}
      {canManage && state === "DISABLED" && (
        <Button
          variant="outline"
          size="sm"
          iconLeft="Power"
          onClick={reactivate}
          isLoading={isActing}
        >
          Reactivar
        </Button>
      )}
    </>
  );

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      <PaceHeader
        title={rule ? rule.name : "Relatório da regra"}
        description="Quem seria suspenso com os dados actuais, quem cumpre e quem fica fora da avaliação. O relatório ignora o prazo: mostra o efeito quando o prazo passar."
        actions={actions}
      />

      <Link
        href="/backoffice/pace"
        className="text-text-secondary hover:text-text-primary inline-flex items-center gap-1 text-xs font-bold uppercase"
      >
        <Icon name="ArrowLeft" size="xs" /> Todas as regras
      </Link>

      {notice && (
        <div className="flex items-start justify-between gap-3 border border-amber-500/50 bg-amber-500/10 p-4 text-sm font-bold text-amber-700 dark:text-amber-400">
          <span className="min-w-0">{notice}</span>
          <button
            type="button"
            className="shrink-0"
            onClick={() => setNotice(null)}
            aria-label="Fechar aviso"
          >
            <Icon name="X" size="sm" />
          </button>
        </div>
      )}
      <SafetyLimitAlert summary={lastSummary} />
      {loadError && <ErrorBox>{loadError}</ErrorBox>}

      {isLoading && !preview ? (
        <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
          A carregar relatório...
        </div>
      ) : preview && rule ? (
        <>
          {/* Cabeçalho da regra */}
          <Card elevation="sm" radius="lg">
            <CardContent className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-5">
              <Info label="Estado">
                <RuleStateBadge rule={rule} />
              </Info>
              <Info label="Turma (início do cursus)">{formatCohort(rule)}</Info>
              <Info label="Pace máximo">{rule.maxPace}</Info>
              <Info label="Prazo (hora de Luanda)">
                {formatLuanda(rule.enforceFrom)}
                <Badge
                  variant={preview.deadlinePassed ? "error" : "secondary"}
                  size="sm"
                  showPrefix={false}
                  className="m-1"
                >
                  {preview.deadlinePassed ? "Prazo ultrapassado" : "Prazo ainda não atingido"}
                </Badge>
              </Info>
              <Info label="Dados mais antigos">{formatLuanda(preview.oldestPaceData)}</Info>
            </CardContent>
          </Card>

          {dataIsStale && (
            <div className="flex items-start gap-3 border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
              <Icon name="Clock" size="md" className="mt-0.5 shrink-0" />
              <p>
                Os dados podem estar desactualizados. Importe um CSV novo do SMT antes de activar.{" "}
                <Link href="/backoffice/pace/importar" className="font-black underline">
                  Importar CSV
                </Link>
              </p>
            </div>
          )}

          {/* Totais */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Estudantes" value={preview.totals.students} icon="Users" />
            <StatCard
              label="A suspender"
              value={preview.totals.wouldSuspend}
              icon="ShieldBan"
              tone="red"
            />
            <StatCard
              label="Cumprem"
              value={preview.totals.compliant}
              icon="CheckCircle2"
              tone="green"
            />
            <StatCard label="Fora da avaliação" value={skippedTotal} icon="UserMinus">
              {skippedTotal > 0 && (
                <ul className="text-text-secondary mt-2 space-y-0.5 text-xs">
                  {transcenders > 0 && (
                    <li
                      className="flex justify-between gap-2"
                      title="Sem pace no CSV: perdem os benefícios por serem Transcender, independentemente desta regra."
                    >
                      <span>Transcender (já sem benefícios)</span>
                      <strong>{transcenders}</strong>
                    </li>
                  )}
                  {skippedEntries.map(([reason, count]) => (
                    <li key={reason} className="flex justify-between gap-2">
                      <span>{SKIP_REASON_LABEL[reason] ?? reason}</span>
                      <strong>{count}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </StatCard>
          </div>

          {/* A suspender */}
          <Card elevation="md" radius="lg" cutCorner>
            <CardHeader className="border-border/50 flex flex-col justify-between gap-4 border-b sm:flex-row sm:items-center">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-red-500">
                  <Icon name="ShieldBan" size="md" /> A suspender
                </CardTitle>
                <CardDescription>
                  {preview.wouldSuspend.length} estudante(s) acima do pace {rule.maxPace}
                  {currentlySuspended > 0 && ` · ${currentlySuspended} já suspenso(s)`}.
                </CardDescription>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <Input
                  placeholder="Pesquisar login..."
                  iconLeft="Search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="sm:w-56"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  iconLeft="Download"
                  className="border-border h-11 border"
                  disabled={preview.wouldSuspend.length === 0}
                  onClick={() => downloadCsv(preview)}
                >
                  CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {rows.length === 0 ? (
                <div className="text-text-secondary py-12 text-center text-sm font-bold uppercase">
                  {preview.wouldSuspend.length === 0
                    ? "Ninguém seria suspenso por esta regra."
                    : "Sem resultados para a pesquisa."}
                </div>
              ) : (
                <>
                  <div className="text-text-muted flex flex-wrap gap-2 px-4 pt-3 text-xs">
                    Ordenar:
                    {(
                      [
                        ["login", "Login"],
                        ["pace", "Pace"],
                        ["milestone", "Milestone"],
                        ["deadline", "Prazo"],
                      ] as [SortKey, string][]
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleSort(key)}
                        className={`font-bold uppercase ${sort.key === key ? "text-text-primary underline" : "hover:text-text-primary"}`}
                      >
                        {sortHeader(key, label)}
                      </button>
                    ))}
                  </div>
                  <Table
                    data={rows}
                    keyExtractor={(s) => s.statusId}
                    columns={[
                      {
                        key: "login",
                        header: "Login",
                        render: (s) => <span className="font-black">{studentLabel(s)}</span>,
                      },
                      {
                        key: "pace",
                        header: "Pace",
                        render: (s) => (
                          <span className="font-black text-red-500">{s.pace ?? "—"}</span>
                        ),
                      },
                      { key: "milestone", header: "Milestone", render: (s) => s.milestone ?? "—" },
                      {
                        key: "deadline",
                        header: "Prazo milestone",
                        render: (s) => formatDay(s.deadline),
                      },
                      {
                        key: "source",
                        header: "Origem dos dados",
                        render: (s) => (
                          <span className="text-xs">
                            {s.paceSource ? PACE_SOURCE_LABEL[s.paceSource] : "—"}
                            <span className="text-text-muted block">
                              {formatLuanda(s.paceUpdatedAt)}
                            </span>
                          </span>
                        ),
                      },
                      {
                        key: "suspended",
                        header: "Já suspenso",
                        render: (s) =>
                          s.currentlySuspended ? (
                            <Icon name="Check" size="sm" className="text-red-500" ariaLabel="Sim" />
                          ) : (
                            "—"
                          ),
                      },
                      {
                        key: "actions",
                        header: "Ação",
                        render: (s) =>
                          canManage && (
                            <Button
                              variant="ghost"
                              size="sm"
                              iconLeft="ShieldCheck"
                              className="border-border border"
                              onClick={() =>
                                setExemptionTarget({
                                  statusId: s.statusId,
                                  label: studentLabel(s),
                                  exempt: true,
                                })
                              }
                            >
                              Isentar
                            </Button>
                          ),
                      },
                    ]}
                  />
                </>
              )}
            </CardContent>
          </Card>

          {!canManage || state === "DRY_RUN" || state === "DISABLED" ? null : (
            <p className="text-text-muted text-xs">
              Para alterar os critérios, volte à simulação primeiro.
            </p>
          )}
          {canManage && (state === "DRY_RUN" || state === "DISABLED") && (
            <div>
              <Button
                variant="ghost"
                size="sm"
                iconLeft="Edit"
                className="border-border border"
                onClick={() => setIsEditOpen(true)}
              >
                Editar regra
              </Button>
            </div>
          )}
          {canManage && (state === "WAITING" || state === "ENFORCED") && (
            <Tooltip content="Passe a regra para simulação para a poder alterar">
              <span className="inline-block">
                <Button
                  variant="ghost"
                  size="sm"
                  iconLeft="Edit"
                  className="border-border border"
                  disabled
                >
                  Editar regra
                </Button>
              </span>
            </Tooltip>
          )}
        </>
      ) : null}

      {/* Activar */}
      {preview && rule && (
        <Modal
          isOpen={isEnforceOpen}
          onClose={() => !isActing && setIsEnforceOpen(false)}
          title="Activar regra"
          description="Esta acção suspende benefícios. Leia o número e escreva-o para confirmar."
          footer={
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEnforceOpen(false)}
                disabled={isActing}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={confirmEnforce}
                isLoading={isActing}
                disabled={
                  typedCount.trim() === "" || Number(typedCount) !== preview.expectedSuspensions
                }
              >
                Activar
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            <p className="text-text-primary text-sm leading-relaxed">
              Vai activar a regra «{rule.name}».{" "}
              <strong className="text-red-500">{preview.expectedSuspensions} estudante(s)</strong>{" "}
              perderão os benefícios{" "}
              {preview.deadlinePassed ? (
                <strong>imediatamente</strong>
              ) : (
                <>
                  a partir de <strong>{luandaWithAt(rule.enforceFrom)}</strong> (hora de Luanda)
                </>
              )}
              .
            </p>
            {dataIsStale && (
              <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                Atenção: os dados têm mais de 3 dias ({formatLuanda(preview.oldestPaceData)}).
              </p>
            )}
            <Input
              id="pace-enforce-count"
              label="Escreva o número de estudantes a suspender"
              inputMode="numeric"
              autoComplete="off"
              value={typedCount}
              onChange={(e) => {
                setTypedCount(e.target.value.replace(/\D/g, ""));
                setActionError(null);
              }}
              error={
                typedCount !== "" && Number(typedCount) !== preview.expectedSuspensions
                  ? "O número não corresponde ao relatório."
                  : undefined
              }
            />
            {actionError && <ErrorBox>{actionError}</ErrorBox>}
          </div>
        </Modal>
      )}

      {/* Voltar à simulação */}
      <Modal
        isOpen={isDryRunOpen}
        onClose={() => !isActing && setIsDryRunOpen(false)}
        title="Voltar à simulação"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsDryRunOpen(false)}
              disabled={isActing}
            >
              Cancelar
            </Button>
            <Button variant="destructive" size="sm" onClick={confirmDryRun} isLoading={isActing}>
              Voltar à simulação
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-text-primary text-sm leading-relaxed">
            {suspendedToRestore > 0 ? (
              <>
                Os <strong>{suspendedToRestore}</strong> estudante(s) suspensos por esta regra vão
                recuperar os benefícios imediatamente.
              </>
            ) : (
              "Nenhum estudante está suspenso por esta regra neste momento."
            )}{" "}
            Para voltar a aplicar a regra, terá de a activar e confirmar de novo.
          </p>
          {actionError && <ErrorBox>{actionError}</ErrorBox>}
        </div>
      </Modal>

      <PaceRuleFormModal
        isOpen={isEditOpen}
        rule={rule}
        onClose={() => setIsEditOpen(false)}
        onSaved={(result) => {
          setIsEditOpen(false);
          setLastSummary(result.enforcement ?? null);
          setToast({
            title: result.message,
            message: describeEnforcement(result.enforcement),
            variant: evaluationFailed(result) ? "warning" : "success",
          });
          void loadPreview();
        }}
      />

      <ExemptionModal
        target={exemptionTarget}
        onClose={() => setExemptionTarget(null)}
        onDone={(result) => {
          setExemptionTarget(null);
          setLastSummary(result.enforcement);
          setToast({ title: describeExemptionResult(result), variant: "success" });
          void loadPreview();
        }}
      />

      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}

      {/* Sem preview e sem erro (id inválido já cai no loadError) */}
      {!isLoading && !preview && !loadError && (
        <Button variant="ghost" size="sm" onClick={() => router.push("/backoffice/pace")}>
          Voltar às regras
        </Button>
      )}
    </div>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="text-text-muted text-[11px] font-black tracking-wider uppercase">
        {label}
      </span>
      <span className="text-text-primary text-sm font-bold break-words">{children}</span>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  tone,
  children,
}: {
  label: string;
  value: number;
  icon: string;
  tone?: "red" | "green";
  children?: React.ReactNode;
}) {
  const color = tone === "red" ? "#ef4444" : tone === "green" ? PACE_COLOR : undefined;
  return (
    <Card elevation="sm" radius="lg" className="relative overflow-hidden">
      {color && (
        <div className="absolute top-0 bottom-0 left-0 w-1.5" style={{ background: color }} />
      )}
      <CardContent className="p-5">
        <div className="text-text-muted flex items-center gap-2 text-[11px] font-black tracking-wider uppercase">
          <Icon name={icon} size="sm" style={color ? { color } : undefined} />
          {label}
        </div>
        <div
          className={`mt-2 text-3xl font-black ${tone === "red" ? "text-red-500" : tone === "green" ? "text-emerald-600 dark:text-emerald-400" : "text-text-primary"}`}
        >
          {value}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}
