"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Table } from "@/components/ui/Table";
import { ErrorBox, PaceHeader, Pagination, errorMessage } from "@/components/pace/PaceShared";
import { fetchPaceAudit } from "@/lib/pace/client";
import {
  AUDIT_ACTION_LABEL,
  AUDIT_TRIGGER_LABEL,
  formatLuanda,
  performedByLabel,
  studentLabel,
} from "@/lib/pace/format";
import type { PaceAuditAction, PaceAuditLog } from "@/lib/pace/types";

const ACTION_VARIANT: Record<PaceAuditAction, BadgeVariant> = {
  SUSPENDED: "error",
  RESTORED: "success",
  EXEMPTED: "info",
  EXEMPTION_REMOVED: "secondary",
};

const PER_PAGE = 30;

export default function PaceAuditPage() {
  // useSearchParams obriga a um Suspense para a página poder ser pré-renderizada.
  return (
    <Suspense fallback={null}>
      <PaceAuditContent />
    </Suspense>
  );
}

function PaceAuditContent() {
  const router = useRouter();
  const pathname = usePathname();
  const login = useSearchParams().get("login") ?? "";

  const [loginInput, setLoginInput] = useState(login);
  const [page, setPage] = useState(1);

  // O ?login= pode mudar sem a página ser remontada (link "Ver histórico", voltar/avançar
  // do browser): o campo e a paginação acompanham a URL. Ajuste durante o render, em vez de
  // um efeito, como recomenda o React para estado derivado de props.
  const [syncedLogin, setSyncedLogin] = useState(login);
  if (syncedLogin !== login) {
    setSyncedLogin(login);
    setLoginInput(login);
    setPage(1);
  }
  const [logs, setLogs] = useState<PaceAuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const res = await fetchPaceAudit({ page, perPage: PER_PAGE, login: login || undefined });
        if (isCancelled()) return;
        setLogs(res.data);
        setTotal(res.pagination.total);
        setTotalPages(res.pagination.totalPages || 1);
      } catch (error) {
        if (!isCancelled())
          setLoadError(errorMessage(error, "Não foi possível carregar o histórico."));
      } finally {
        if (!isCancelled()) setIsLoading(false);
      }
    },
    [page, login],
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void load(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  /** O filtro vive na URL, para o link "Ver histórico" dos estudantes funcionar. */
  const applyLogin = (value: string) => {
    const trimmed = value.trim();
    setPage(1);
    router.replace(trimmed ? `${pathname}?login=${encodeURIComponent(trimmed)}` : pathname);
  };

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      <PaceHeader
        title="Histórico"
        description="Todas as suspensões, reposições e isenções, automáticas ou feitas pelo staff. Apenas leitura."
      />

      {loadError && <ErrorBox>{loadError}</ErrorBox>}

      <Card elevation="md" radius="lg" cutCorner>
        <CardHeader className="border-border/50 flex flex-col justify-between gap-4 border-b sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Icon name="History" size="md" /> Histórico
            </CardTitle>
            <CardDescription>
              {isLoading
                ? "A carregar..."
                : `${total} registo(s)${login ? ` de ${login}` : ""}. Mais recentes primeiro.`}
            </CardDescription>
          </div>
          <form
            className="flex w-full gap-2 sm:w-auto"
            onSubmit={(e) => {
              e.preventDefault();
              applyLogin(loginInput);
            }}
          >
            <Input
              placeholder="Login exacto..."
              iconLeft="Search"
              value={loginInput}
              onChange={(e) => setLoginInput(e.target.value)}
              className="sm:w-56"
            />
            <Button type="submit" variant="ghost" size="sm" className="border-border h-11 border">
              Filtrar
            </Button>
            {login && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-11"
                onClick={() => {
                  setLoginInput("");
                  applyLogin("");
                }}
                title="Limpar filtro"
              >
                <Icon name="X" size="sm" />
              </Button>
            )}
          </form>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && logs.length === 0 ? (
            <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
              A carregar histórico...
            </div>
          ) : logs.length === 0 ? (
            <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
              Sem registos.
            </div>
          ) : (
            <Table
              data={logs}
              keyExtractor={(log) => log.id}
              columns={[
                {
                  key: "createdAt",
                  header: "Data / hora",
                  render: (log) => (
                    <span className="whitespace-nowrap">{formatLuanda(log.createdAt)}</span>
                  ),
                },
                {
                  key: "login",
                  header: "Estudante",
                  render: (log) => <span className="font-black">{studentLabel(log)}</span>,
                },
                {
                  key: "action",
                  header: "Acção",
                  render: (log) => (
                    <Badge variant={ACTION_VARIANT[log.action]} size="sm" showPrefix={false}>
                      {AUDIT_ACTION_LABEL[log.action] ?? log.action}
                    </Badge>
                  ),
                },
                {
                  key: "reason",
                  header: "Motivo",
                  render: (log) => (
                    <span className="block max-w-[22rem] text-sm" title={log.reason}>
                      {log.reason}
                    </span>
                  ),
                },
                { key: "pace", header: "Pace", render: (log) => log.pace ?? "—" },
                {
                  key: "trigger",
                  header: "Origem",
                  render: (log) => AUDIT_TRIGGER_LABEL[log.trigger] ?? log.trigger,
                },
                {
                  key: "performedBy",
                  header: "Por",
                  render: (log) => (
                    <span title={log.performedBy?.login}>{performedByLabel(log)}</span>
                  ),
                },
              ]}
            />
          )}
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onChange={setPage}
            disabled={isLoading}
          />
        </CardContent>
      </Card>
    </div>
  );
}
