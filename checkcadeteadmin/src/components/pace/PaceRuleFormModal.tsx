"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createPaceRule, fetchPaceStudents, updatePaceRule } from "@/lib/pace/client";
import {
  dayInputValue,
  formatDay,
  formatLongDay,
  luandaInputParts,
  nextDay,
  toEnforceFrom,
  todayLuanda,
} from "@/lib/pace/format";
import type { PaceRule, PaceRuleActionResponse, PaceRuleInput } from "@/lib/pace/types";
import { ErrorBox, errorMessage } from "./PaceShared";

interface PaceRuleFormModalProps {
  isOpen: boolean;
  /** Regra a editar; sem ela o formulário cria uma nova. */
  rule?: PaceRule | null;
  onClose: () => void;
  onSaved: (result: PaceRuleActionResponse) => void;
}

interface FormState {
  name: string;
  from: string;
  to: string;
  maxPace: string;
  date: string;
  time: string;
}

function initialState(rule?: PaceRule | null): FormState {
  if (!rule) return { name: "", from: "", to: "", maxPace: "18", date: "", time: "00:00" };
  const { date, time } = luandaInputParts(rule.enforceFrom);
  return {
    name: rule.name,
    from: dayInputValue(rule.cursusStartFrom),
    to: dayInputValue(rule.cursusStartTo),
    maxPace: String(rule.maxPace),
    date,
    time,
  };
}

function validate(form: FormState): string | null {
  if (!form.name.trim()) return "Indique o nome da regra.";
  if (form.name.trim().length > 100) return "O nome tem no máximo 100 caracteres.";
  if (!form.from || !form.to) return "Escolha a turma (datas de início do cursus).";
  if (form.from > form.to) return 'A data "de" tem de ser anterior ou igual à data "até".';
  const pace = Number(form.maxPace);
  if (!Number.isInteger(pace) || pace < 1 || pace > 60)
    return "O pace máximo tem de ser um número inteiro entre 1 e 60.";
  if (!form.date) return "Indique a partir de quando a regra conta.";
  return null;
}

/**
 * O formulário é montado só quando o modal abre (ver o `key` no corpo), para
 * cada abertura começar com os valores da regra em causa.
 */
export function PaceRuleFormModal({ isOpen, rule, onClose, onSaved }: PaceRuleFormModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={rule ? "Editar regra" : "Nova regra"}
      description={
        rule
          ? "As alterações são aplicadas em simulação. Reveja o relatório antes de activar."
          : "A regra é criada em simulação: ninguém é suspenso até a activar no relatório."
      }
      className="sm:max-w-[44rem]"
    >
      {isOpen && (
        <RuleForm key={rule?.id ?? "new"} rule={rule} onClose={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

/** Turmas (data de início do cursus) presentes nos dados de pace importados. */
interface Cohort {
  date: string;
  count: number;
}

/** Percorre /students para saber que turmas existem. Uma turma tem centenas de estudantes, no máximo. */
async function loadCohorts(): Promise<Cohort[]> {
  const counts = new Map<string, number>();
  let page = 1;
  let totalPages = 1;
  do {
    const res = await fetchPaceStudents({ page, perPage: 100 });
    for (const s of res.data) {
      if (!s.cursusBeginDate) continue;
      const day = s.cursusBeginDate.slice(0, 10);
      counts.set(day, (counts.get(day) ?? 0) + 1);
    }
    totalPages = res.pagination.totalPages || 1;
    page += 1;
  } while (page <= totalPages && page <= 20);
  return [...counts.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

function Step({
  number,
  title,
  hint,
  children,
}: {
  number: number;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border space-y-3 border p-4">
      <div className="flex items-start gap-3">
        <span className="bg-module-deep text-module-deep-accent flex h-7 w-7 shrink-0 items-center justify-center text-sm font-black">
          {number}
        </span>
        <div className="min-w-0">
          <h3 className="text-text-primary text-sm font-black uppercase">{title}</h3>
          <p className="text-text-muted text-xs">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border px-3 py-1.5 text-xs font-bold transition-colors ${
        active
          ? "border-module-accent bg-module-accent/15 text-text-primary"
          : "border-border text-text-secondary hover:border-module-accent/60"
      }`}
    >
      {children}
    </button>
  );
}

/** Texto por extenso por baixo de um campo de data (o browser pode mostrar mês/dia). */
function SpelledDate({ date }: { date: string }) {
  if (!date) return null;
  return (
    <span className="text-module-on-surface dark:text-module-accent text-xs font-bold">
      = {formatLongDay(date)}
    </span>
  );
}

function RuleForm({
  rule,
  onClose,
  onSaved,
}: {
  rule?: PaceRule | null;
  onClose: () => void;
  onSaved: (result: PaceRuleActionResponse) => void;
}) {
  const [form, setForm] = useState<FormState>(() => initialState(rule));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [cohorts, setCohorts] = useState<Cohort[] | null>(null);
  // "Agora" fixo à abertura do formulário: chega para dizer se a data já passou.
  const [now] = useState(() => Date.now());
  const [today] = useState(() => todayLuanda());

  useEffect(() => {
    let cancelled = false;
    loadCohorts()
      .then((list) => {
        if (!cancelled) setCohorts(list);
      })
      .catch(() => {
        if (!cancelled) setCohorts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const patch = (values: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...values }));
    setError(null);
  };

  const set = (field: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: value,
      // "Até" acompanha "de" enquanto o staff não escolher uma turma com várias datas.
      ...(field === "from" && (!prev.to || prev.to === prev.from) ? { to: value } : {}),
    }));
    setError(null);
  };

  const enforceIso = form.date ? toEnforceFrom(form.date, form.time) : null;
  const startsNow = enforceIso !== null && new Date(enforceIso).getTime() <= now;
  const pace = Number(form.maxPace);
  const cohortText = !form.from
    ? "—"
    : form.from === form.to
      ? `que começaram o cursus a ${formatLongDay(form.from)}`
      : `que começaram o cursus entre ${formatLongDay(form.from)} e ${formatLongDay(form.to)}`;
  const coveredStudents =
    cohorts
      ?.filter((c) => form.from && form.to && c.date >= form.from && c.date <= form.to)
      .reduce((sum, c) => sum + c.count, 0) ?? null;

  const submit = async () => {
    const validationError = validate(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    const input: PaceRuleInput = {
      name: form.name.trim(),
      cursusStartFrom: form.from,
      cursusStartTo: form.to,
      maxPace: Number(form.maxPace),
      enforceFrom: toEnforceFrom(form.date, form.time),
    };
    setIsSaving(true);
    setError(null);
    try {
      const result = rule ? await updatePaceRule(rule.id, input) : await createPaceRule(input);
      onSaved(result);
    } catch (err) {
      setError(errorMessage(err, "Não foi possível guardar a regra."));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Input
        id="pace-rule-name"
        label="Nome da regra"
        value={form.name}
        maxLength={100}
        placeholder="Turma 2 – Pace 18"
        onChange={set("name")}
        helperText="O estudante vê este nome no motivo da suspensão."
      />

      <Step
        number={1}
        title="A que turma se aplica?"
        hint="A turma é definida pela data em que os estudantes começaram o cursus."
      >
        <div className="flex flex-wrap gap-2">
          {cohorts === null && (
            <span className="text-text-muted text-xs">A carregar turmas...</span>
          )}
          {cohorts?.map((c) => (
            <Chip
              key={c.date}
              active={form.from === c.date && form.to === c.date}
              onClick={() => patch({ from: c.date, to: c.date })}
            >
              Turma de {formatDay(c.date)} · {c.count} estudante(s)
            </Chip>
          ))}
          {cohorts && cohorts.length > 1 && (
            <Chip
              active={form.from === cohorts[cohorts.length - 1].date && form.to === cohorts[0].date}
              onClick={() => patch({ from: cohorts[cohorts.length - 1].date, to: cohorts[0].date })}
            >
              Todas as turmas
            </Chip>
          )}
          {cohorts?.length === 0 && (
            <span className="text-text-muted text-xs">
              Sem dados importados. Importe o CSV do SMT para ver as turmas.
            </span>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Input
              id="pace-rule-from"
              label="Começaram o cursus de"
              type="date"
              value={form.from}
              onChange={set("from")}
            />
            <SpelledDate date={form.from} />
          </div>
          <div className="space-y-1">
            <Input
              id="pace-rule-to"
              label="até (inclusive)"
              type="date"
              value={form.to}
              min={form.from || undefined}
              onChange={set("to")}
            />
            <SpelledDate date={form.to} />
          </div>
        </div>
        {coveredStudents !== null && form.from && form.to && (
          <p className="text-text-secondary text-xs">
            Abrange <strong>{coveredStudents}</strong> estudante(s) dos dados importados.
          </p>
        )}
      </Step>

      <Step
        number={2}
        title="Qual é o pace máximo permitido?"
        hint="Quem tiver um pace MAIOR do que este número perde as refeições."
      >
        <div className="flex items-center gap-3">
          <div className="w-28 shrink-0">
            <Input
              id="pace-rule-max"
              type="number"
              min={1}
              max={60}
              step={1}
              value={form.maxPace}
              onChange={set("maxPace")}
            />
          </div>
          {Number.isInteger(pace) && pace > 0 && (
            <p className="text-text-secondary min-w-0 text-sm">
              Pace {pace} ou menos:{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">recebe</strong>
              {" · "}Pace {pace + 1} ou mais: <strong className="text-red-500">não recebe</strong>
            </p>
          )}
        </div>
      </Step>

      <Step
        number={3}
        title="A partir de quando conta?"
        hint="Data e hora de Luanda. Antes disto, os estudantes só vêem um aviso."
      >
        <div className="flex flex-wrap gap-2">
          <Chip
            active={form.date === today && form.time === "00:00"}
            onClick={() => patch({ date: today, time: "00:00" })}
          >
            A partir de hoje (imediato)
          </Chip>
          <Chip
            active={form.date === nextDay(today) && form.time === "00:00"}
            onClick={() => patch({ date: nextDay(today), time: "00:00" })}
          >
            A partir de amanhã
          </Chip>
          <Chip onClick={() => form.date && patch({ date: nextDay(form.date), time: "00:00" })}>
            Até ao fim do dia escolhido
          </Chip>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Input
              id="pace-rule-date"
              label="Data"
              type="date"
              value={form.date}
              onChange={set("date")}
            />
            <SpelledDate date={form.date} />
          </div>
          <Input
            id="pace-rule-time"
            label="Hora (Luanda)"
            type="time"
            value={form.time}
            onChange={set("time")}
            helperText="00:00 = início do dia."
          />
        </div>
      </Step>

      {/* Resumo em linguagem corrente: é o que o staff está de facto a decidir. */}
      {form.from && form.date && Number.isInteger(pace) && pace > 0 && (
        <div className="border-module-accent/50 bg-module-accent/10 text-text-primary space-y-2 border-2 p-4 text-sm leading-relaxed">
          <p className="text-xs font-black uppercase">Resumo</p>
          <p>
            Os estudantes {cohortText} com <strong>pace acima de {pace}</strong> deixam de receber
            refeições{" "}
            {startsNow ? (
              <strong>imediatamente, assim que a regra for activada</strong>
            ) : (
              <>
                a partir de{" "}
                <strong>
                  {formatLongDay(form.date)} às {form.time || "00:00"}
                </strong>{" "}
                (hora de Luanda)
              </>
            )}
            .
          </p>
          <p className="text-text-muted text-xs">
            Ficam de fora: quem está em freeze, em blackhole, com a conta fechada ou isento pelo
            staff. Depois de guardar, ainda tem de rever o relatório e carregar em{" "}
            <strong>Activar regra</strong>: até lá ninguém é suspenso.
          </p>
        </div>
      )}

      {error && <ErrorBox>{error}</ErrorBox>}

      <div className="border-border flex flex-wrap justify-end gap-3 border-t pt-4">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={isSaving}>
          Cancelar
        </Button>
        <Button variant="brand" size="sm" onClick={submit} isLoading={isSaving}>
          {rule ? "Guardar e ver relatório" : "Criar e ver relatório"}
        </Button>
      </div>
    </div>
  );
}
