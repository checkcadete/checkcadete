"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { can } from "@/lib/auth/permissions";
import { useAuthStore } from "@/store/auth-store";
import { RULE_STATE_LABEL, ruleState, type RuleState } from "@/lib/pace/format";
import type { EnforcementSummary, PaceRule } from "@/lib/pace/types";

/** Cor da secção — a mesma do item "Pace" no menu (ver NAV_ITEMS). */
export const PACE_COLOR = "#8BE04E";

const TABS = [
  { href: "/backoffice/pace", label: "Regras", icon: "Gauge" },
  { href: "/backoffice/pace/estudantes", label: "Estudantes", icon: "Users" },
  { href: "/backoffice/pace/importar", label: "Importar CSV", icon: "FileUp" },
  { href: "/backoffice/pace/historico", label: "Histórico", icon: "History" },
];

/**
 * A API exige PACE/MANAGE para criar/alterar regras, activar, reavaliar,
 * importar e isentar; com PACE/VIEW só se pode consultar.
 */
export function useCanManagePace(): boolean {
  return useAuthStore((state) => can(state.user, "PACE", "MANAGE"));
}

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

interface PaceHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

/** Banner da secção com os separadores entre os ecrãs do pace. */
export function PaceHeader({ title, description, actions }: PaceHeaderProps) {
  const pathname = usePathname();
  // O relatório de uma regra (/pace/regras/:id) pertence ao separador "Regras".
  const activeHref =
    TABS.slice(1).find((tab) => pathname.startsWith(tab.href))?.href ?? "/backoffice/pace";

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden border bg-[#1B0B3F] p-5 text-white sm:p-6 md:p-8"
        style={{
          borderColor: `color-mix(in srgb, ${PACE_COLOR} 30%, transparent)`,
          clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)",
        }}
      >
        <div className="absolute top-0 bottom-0 left-0 w-2" style={{ background: PACE_COLOR }} />
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          {/* flex-1 + min-w-0: sem isto o bloco encolhe até à palavra mais
              comprida e a descrição fica numa coluna estreita. */}
          <div className="min-w-0 flex-1">
            <span
              className="mb-3 block text-xs font-extrabold tracking-widest uppercase"
              style={{ color: PACE_COLOR }}
            >
              Suspensão automática por pace
            </span>
            <h1 className="text-xl font-black tracking-tight break-words text-white uppercase sm:text-2xl">
              <span style={{ color: PACE_COLOR }}>_</span>
              {title}
            </h1>
            <p className="mt-1 max-w-[42rem] text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              {description}
            </p>
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </div>

      <nav className="border-border flex flex-wrap gap-1 border-b">
        {TABS.map((tab) => {
          const isActive = tab.href === activeHref;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-black tracking-wider uppercase transition-colors ${
                isActive
                  ? "text-text-primary"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
              style={isActive ? { borderBottomColor: PACE_COLOR } : undefined}
            >
              <Icon name={tab.icon} size="sm" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

const STATE_VARIANT: Record<RuleState, BadgeVariant> = {
  DISABLED: "outline",
  DRY_RUN: "info",
  WAITING: "warning",
  ENFORCED: "error",
};

export function RuleStateBadge({ rule }: { rule: PaceRule }) {
  const state = ruleState(rule);
  return (
    <Badge variant={STATE_VARIANT[state]} size="sm" showPrefix={false}>
      {RULE_STATE_LABEL[state]}
    </Badge>
  );
}

/**
 * Alerta persistente (sem fechar sozinho) quando o limite de segurança travou
 * suspensões: os dados indicam mais estudantes acima do pace do que o número
 * que o staff confirmou ao activar.
 */
export function SafetyLimitAlert({ summary }: { summary: EnforcementSummary | null | undefined }) {
  if (!summary || summary.blockedBySafetyLimit <= 0) return null;
  return (
    <div className="flex items-start gap-3 border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
      <Icon name="AlertTriangle" size="md" className="mt-0.5 shrink-0" />
      <p>
        <strong>{summary.blockedBySafetyLimit} suspensão(ões) não foram aplicadas</strong> porque os
        dados indicam mais estudantes acima do pace do que o número confirmado. Reveja o relatório:
        se os dados estiverem correctos, volte à simulação e active de novo com o novo número; caso
        contrário, importe um CSV actualizado.
      </p>
    </div>
  );
}

export function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm font-bold whitespace-pre-line text-red-600 dark:text-red-400">
      {children}
    </div>
  );
}

export function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-text-primary text-xs font-black uppercase">
      {children}
    </label>
  );
}

export const TEXTAREA_CLASS =
  "bg-secondary/30 border-border/50 text-text-primary focus:border-module-accent min-h-[110px] w-full resize-y rounded-md border p-4 text-sm focus:outline-none";

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
  disabled?: boolean;
}

export function Pagination({ page, totalPages, total, onChange, disabled }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <div className="border-border/50 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-3 text-xs">
      <span className="text-text-secondary font-bold uppercase">
        Página {page} de {totalPages} · {total} registo(s)
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={disabled || page <= 1}
          onClick={() => onChange(page - 1)}
          className="border-border text-text-primary hover:bg-module-mid/10 flex h-8 items-center gap-1 border px-3 font-bold uppercase disabled:opacity-40"
        >
          <Icon name="ChevronLeft" size="xs" /> Anterior
        </button>
        <button
          type="button"
          disabled={disabled || page >= totalPages}
          onClick={() => onChange(page + 1)}
          className="border-border text-text-primary hover:bg-module-mid/10 flex h-8 items-center gap-1 border px-3 font-bold uppercase disabled:opacity-40"
        >
          Seguinte <Icon name="ChevronRight" size="xs" />
        </button>
      </div>
    </div>
  );
}
