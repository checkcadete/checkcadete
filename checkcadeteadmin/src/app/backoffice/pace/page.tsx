"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Table } from "@/components/ui/Table";
import { Toast } from "@/components/ui/Toast";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  ErrorBox,
  PaceHeader,
  RuleStateBadge,
  SafetyLimitAlert,
  errorMessage,
  useCanManagePace,
} from "@/components/pace/PaceShared";
import { PaceRuleFormModal } from "@/components/pace/PaceRuleFormModal";
import {
  evaluatePaceNow,
  fetchPaceRule,
  fetchPaceRules,
  updatePaceRule,
} from "@/lib/pace/client";
import {
  describeEnforcement,
  evaluationFailed,
  formatCohort,
  formatLuanda,
} from "@/lib/pace/format";
import type { EnforcementSummary, PaceRule } from "@/lib/pace/types";

type ToastState = { title: string; message?: string; variant: "success" | "error" | "warning" };

export default function PaceRulesPage() {
  const router = useRouter();
  const canManage = useCanManagePace();
  const [rules, setRules] = useState<PaceRule[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formRule, setFormRule] = useState<PaceRule | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [ruleToDisable, setRuleToDisable] = useState<PaceRule | null>(null);
  /** Suspensos pela regra a desactivar; null enquanto carrega, -1 se falhar. */
  const [disableImpact, setDisableImpact] = useState<number | null>(null);
  const [busyRuleId, setBusyRuleId] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);

  const [lastSummary, setLastSummary] = useState<EnforcementSummary | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadRules = useCallback(async (isCancelled: () => boolean = () => false) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await fetchPaceRules();
      if (!isCancelled()) setRules(data || []);
    } catch (err) {
      if (!isCancelled()) {
        setRules([]);
        setLoadError(errorMessage(err, "Não foi possível carregar as regras de pace."));
      }
    } finally {
      if (!isCancelled()) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Adiado para um microtask (react-hooks/set-state-in-effect).
    void Promise.resolve().then(() => {
      if (!cancelled) void loadRules(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [loadRules]);

  const openDisable = async (rule: PaceRule) => {
    setRuleToDisable(rule);
    setDisableImpact(null);
    try {
      // Contagem directa (suspendedByRuleId), sem calcular o relatório completo.
      const detail = await fetchPaceRule(rule.id);
      setDisableImpact(detail.counts.suspended);
    } catch {
      setDisableImpact(-1);
    }
  };

  const confirmDisable = async () => {
    if (!ruleToDisable) return;
    setBusyRuleId(ruleToDisable.id);
    try {
      const result = await updatePaceRule(ruleToDisable.id, { active: false });
      setRuleToDisable(null);
      setLastSummary(result.enforcement ?? null);
      setToast(
        evaluationFailed(result)
          ? { title: "Regra desactivada.", message: result.message, variant: "warning" }
          : {
              title: "Regra desactivada.",
              message: describeEnforcement(result.enforcement),
              variant: "success",
            },
      );
      await loadRules();
    } catch (error) {
      setToast({ title: errorMessage(error, "Não foi possível desactivar."), variant: "error" });
      // O backend garante que um erro (ex.: 409 "avaliação em curso") não altera a regra;
      // recarregar é inofensivo e mostra sempre o estado actual.
      void loadRules();
    } finally {
      setBusyRuleId(null);
    }
  };

  /** Reactivar deixa a regra em simulação: segue para o relatório para a rever. */
  const reactivate = async (rule: PaceRule) => {
    setBusyRuleId(rule.id);
    try {
      await updatePaceRule(rule.id, { active: true });
      router.push(`/backoffice/pace/regras/${rule.id}`);
    } catch (error) {
      setToast({ title: errorMessage(error, "Não foi possível reactivar."), variant: "error" });
      setBusyRuleId(null);
    }
  };

  const evaluate = async () => {
    setIsEvaluating(true);
    try {
      const summary = await evaluatePaceNow();
      setLastSummary(summary);
      setToast({
        title: `${summary.evaluated} estudante(s) avaliado(s).`,
        message: describeEnforcement(summary),
        variant: "success",
      });
    } catch (error) {
      setToast({ title: errorMessage(error, "Não foi possível reavaliar."), variant: "error" });
    } finally {
      setIsEvaluating(false);
    }
  };

  const disableCount =
    disableImpact === null ? "…" : disableImpact < 0 ? "Os" : `Os ${disableImpact}`;

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      <PaceHeader
        title="Regras de pace"
        description="Cada regra suspende as refeições dos estudantes de uma turma cujo pace esteja acima do limite, a partir do prazo. O login continua a funcionar."
        actions={
          canManage && (
          <>
            <Button
              variant="ghost"
              size="sm"
              iconLeft="RefreshCw"
              className="border border-white/20 text-white hover:bg-white/10"
              onClick={evaluate}
              isLoading={isEvaluating}
              title="Executa já a verificação que corre automaticamente a cada hora."
            >
              Reavaliar agora
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconLeft="Plus"
              onClick={() => {
                setFormRule(null);
                setIsFormOpen(true);
              }}
            >
              Nova regra
            </Button>
          </>
          )
        }
      />

      <SafetyLimitAlert summary={lastSummary} />
      {loadError && <ErrorBox>{loadError}</ErrorBox>}

      <Card elevation="md" radius="lg" cutCorner>
        <CardHeader className="border-border/50 border-b">
          <CardTitle className="flex items-center gap-2">
            <Icon name="Gauge" size="md" /> Regras
          </CardTitle>
          <CardDescription>
            {isLoading ? "A carregar regras..." : `${rules.length} regra(s). Activas primeiro.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
              A carregar regras...
            </div>
          ) : rules.length === 0 ? (
            <div className="py-16 text-center">
              <Icon name="Gauge" size="xl" className="text-text-muted mx-auto mb-4 opacity-50" />
              <p className="text-text-primary text-lg font-black uppercase">Nenhuma regra</p>
              <p className="text-text-secondary text-sm">
                Crie uma regra para começar. Fica em simulação até a activar.
              </p>
            </div>
          ) : (
            <Table
              data={rules}
              keyExtractor={(rule) => rule.id}
              columns={[
                {
                  key: "name",
                  header: "Nome",
                  render: (rule) => <span className="font-black">{rule.name}</span>,
                },
                {
                  key: "cohort",
                  header: "Turma (início)",
                  render: (rule) => formatCohort(rule),
                },
                { key: "maxPace", header: "Pace máx.", render: (rule) => rule.maxPace },
                {
                  key: "enforceFrom",
                  header: "Prazo (Luanda)",
                  render: (rule) => formatLuanda(rule.enforceFrom),
                },
                {
                  key: "state",
                  header: "Estado",
                  render: (rule) => <RuleStateBadge rule={rule} />,
                },
                {
                  key: "confirmed",
                  header: "Confirmado",
                  render: (rule) =>
                    rule.active && rule.mode === "ENFORCE" && rule.confirmedAt ? (
                      <span className="text-xs">
                        <strong>{rule.confirmedSuspensionCount ?? 0}</strong> em{" "}
                        {formatLuanda(rule.confirmedAt)}
                      </span>
                    ) : (
                      "—"
                    ),
                },
                {
                  key: "actions",
                  header: "Ações",
                  render: (rule) => {
                    const isEnforced = rule.active && rule.mode === "ENFORCE";
                    const isBusy = busyRuleId === rule.id;
                    const editButton = (
                      <Button
                        variant="ghost"
                        size="sm"
                        iconLeft="Edit"
                        className="h-8 w-8 p-0"
                        disabled={isEnforced}
                        onClick={() => {
                          setFormRule(rule);
                          setIsFormOpen(true);
                        }}
                        title={isEnforced ? undefined : "Editar"}
                      />
                    );
                    return (
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          iconLeft="Eye"
                          className="h-8 w-8 p-0"
                          onClick={() => router.push(`/backoffice/pace/regras/${rule.id}`)}
                          title="Ver relatório"
                        />
                        {!canManage ? null : isEnforced ? (
                          <Tooltip content="Passe a regra para simulação para a poder alterar">
                            <span>{editButton}</span>
                          </Tooltip>
                        ) : (
                          editButton
                        )}
                        {!canManage ? null : rule.active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft="PowerOff"
                            className="h-8 w-8 p-0 text-red-500 hover:bg-red-500/10"
                            onClick={() => void openDisable(rule)}
                            disabled={isBusy}
                            title="Desactivar"
                          />
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            iconLeft="Power"
                            className="h-8 w-8 p-0"
                            onClick={() => void reactivate(rule)}
                            isLoading={isBusy}
                            title="Reactivar (fica em simulação)"
                          />
                        )}
                      </div>
                    );
                  },
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <PaceRuleFormModal
        isOpen={isFormOpen}
        rule={formRule}
        onClose={() => setIsFormOpen(false)}
        onSaved={(result) => {
          setIsFormOpen(false);
          setLastSummary(result.enforcement ?? null);
          // Depois de criar ou editar, o próximo passo é sempre rever o relatório.
          router.push(`/backoffice/pace/regras/${result.data.id}`);
        }}
      />

      <Modal
        isOpen={ruleToDisable !== null}
        onClose={() => setRuleToDisable(null)}
        title="Desactivar regra"
        description={ruleToDisable ? `«${ruleToDisable.name}»` : undefined}
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRuleToDisable(null)}
              disabled={busyRuleId !== null}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={confirmDisable}
              isLoading={busyRuleId !== null}
              disabled={disableImpact === null}
            >
              Desactivar
            </Button>
          </>
        }
      >
        <p className="text-text-secondary text-sm leading-relaxed">
          {disableCount} estudante(s) suspensos por esta regra vão recuperar os benefícios
          imediatamente. Para voltar a aplicar a regra, terá de a reactivar, rever o relatório e
          confirmar de novo.
        </p>
      </Modal>

      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
