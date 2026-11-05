"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Table } from "@/components/ui/Table";
import { Toast } from "@/components/ui/Toast";
import {
  ErrorBox,
  PaceHeader,
  Pagination,
  SafetyLimitAlert,
  errorMessage,
  useCanManagePace,
} from "@/components/pace/PaceShared";
import {
  ExemptionModal,
  describeExemptionResult,
  type ExemptionTarget,
} from "@/components/pace/ExemptionModal";
import { fetchPaceStudents } from "@/lib/pace/client";
import {
  BLACKHOLE_STATUS_LABEL,
  PACE_SOURCE_LABEL,
  formatDay,
  formatLuanda,
  studentLabel,
} from "@/lib/pace/format";
import type { EnforcementSummary, StudentPaceStatus } from "@/lib/pace/types";

type Filter = "all" | "true" | "false";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "true", label: "Suspensos" },
  { value: "false", label: "Não suspensos" },
];

const PER_PAGE = 30;

export default function PaceStudentsPage() {
  const canManage = useCanManagePace();
  const [filter, setFilter] = useState<Filter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [students, setStudents] = useState<StudentPaceStatus[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [detail, setDetail] = useState<StudentPaceStatus | null>(null);
  const [exemptionTarget, setExemptionTarget] = useState<ExemptionTarget | null>(null);
  const [lastSummary, setLastSummary] = useState<EnforcementSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Debounce de 300 ms na pesquisa; uma pesquisa nova volta à primeira página.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim().slice(0, 50));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const res = await fetchPaceStudents({
          page,
          perPage: PER_PAGE,
          suspended: filter === "all" ? undefined : filter,
          search: search || undefined,
        });
        if (isCancelled()) return;
        setStudents(res.data);
        setTotal(res.pagination.total);
        setTotalPages(res.pagination.totalPages || 1);
      } catch (error) {
        if (!isCancelled())
          setLoadError(errorMessage(error, "Não foi possível carregar os estudantes."));
      } finally {
        if (!isCancelled()) setIsLoading(false);
      }
    },
    [page, filter, search],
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

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      <PaceHeader
        title="Estudantes"
        description="Situação de pace de cada estudante, com os dados recebidos da Intra ou do CSV. Daqui pode isentar um estudante ou retirar a isenção."
      />

      <SafetyLimitAlert summary={lastSummary} />
      {loadError && <ErrorBox>{loadError}</ErrorBox>}

      <Card elevation="md" radius="lg" cutCorner>
        <CardHeader className="border-border/50 flex flex-col justify-between gap-4 border-b lg:flex-row lg:items-center">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Icon name="Users" size="md" /> Estudantes
            </CardTitle>
            <CardDescription>
              {isLoading ? "A carregar..." : `${total} estudante(s). Suspensos primeiro.`}
            </CardDescription>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
            <div className="border-border flex overflow-x-auto border">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => {
                    setFilter(f.value);
                    setPage(1);
                  }}
                  className={`flex-1 px-3 py-2 text-xs font-black whitespace-nowrap uppercase transition-colors ${
                    filter === f.value
                      ? "bg-module-deep text-white"
                      : "text-text-secondary hover:bg-module-mid/10"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <Input
              placeholder="Pesquisar login..."
              iconLeft="Search"
              maxLength={50}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="sm:w-56"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && students.length === 0 ? (
            <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
              A carregar estudantes...
            </div>
          ) : students.length === 0 ? (
            <div className="text-text-secondary py-16 text-center text-sm font-bold uppercase">
              Nenhum estudante encontrado.
            </div>
          ) : (
            <Table
              data={students}
              keyExtractor={(s) => s.id}
              columns={[
                {
                  key: "login",
                  header: "Login",
                  render: (s) => <span className="font-black">{studentLabel(s)}</span>,
                },
                { key: "cohort", header: "Turma", render: (s) => formatDay(s.cursusBeginDate) },
                { key: "pace", header: "Pace", render: (s) => s.pace ?? "—" },
                { key: "milestone", header: "Milestone", render: (s) => s.milestone ?? "—" },
                {
                  key: "intra",
                  header: "Estado Intra",
                  render: (s) => <IntraBadges student={s} />,
                },
                {
                  key: "situation",
                  header: "Situação",
                  render: (s) => <SituationBadge student={s} />,
                },
                {
                  key: "data",
                  header: "Dados",
                  render: (s) => (
                    <span className="text-xs">
                      {s.paceSource ? PACE_SOURCE_LABEL[s.paceSource] : "—"}
                      <span className="text-text-muted block">{formatLuanda(s.paceUpdatedAt)}</span>
                    </span>
                  ),
                },
                {
                  key: "actions",
                  header: "Ações",
                  render: (s) => (
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        iconLeft="Eye"
                        className="h-8 w-8 p-0"
                        onClick={() => setDetail(s)}
                        title="Detalhe"
                      />
                      {canManage && (
                      <Button
                        variant="ghost"
                        size="sm"
                        iconLeft={s.exempt ? "ShieldAlert" : "ShieldCheck"}
                        className="h-8 w-8 p-0"
                        onClick={() =>
                          setExemptionTarget({
                            statusId: s.id,
                            label: studentLabel(s),
                            exempt: !s.exempt,
                          })
                        }
                        title={s.exempt ? "Retirar isenção" : "Isentar"}
                      />
                      )}
                      {s.login && (
                        <Link
                          href={`/backoffice/pace/historico?login=${encodeURIComponent(s.login)}`}
                          className="hover:bg-module-mid/10 text-text-primary inline-flex h-8 w-8 items-center justify-center"
                          title="Ver histórico"
                        >
                          <Icon name="History" size="xs" />
                        </Link>
                      )}
                    </div>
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

      <Modal
        isOpen={detail !== null}
        onClose={() => setDetail(null)}
        title={detail ? studentLabel(detail) : "Detalhe"}
        description="Dados de pace recebidos da Intra ou do CSV."
      >
        {detail && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm sm:gap-x-6">
            <DetailRow label="Intra ID">{detail.intraId ?? "—"}</DetailRow>
            <DetailRow label="Motivo da suspensão">{detail.suspendedReason ?? "—"}</DetailRow>
            <DetailRow label="Suspenso desde">{formatLuanda(detail.suspendedAt)}</DetailRow>
            <DetailRow label="Motivo da isenção">{detail.exemptReason ?? "—"}</DetailRow>
            <DetailRow label="Prazo da milestone">{formatDay(detail.deadline)}</DetailRow>
            <DetailRow label="Dias de freeze">{detail.cumulativeFreezeDays ?? "—"}</DetailRow>
            <DetailRow label="Pace activado">
              {detail.paceActivated === null ? "—" : detail.paceActivated ? "Sim" : "Não"}
            </DetailRow>
            <DetailRow label="Freeze actualizado">{formatLuanda(detail.freezeUpdatedAt)}</DetailRow>
          </dl>
        )}
      </Modal>

      <ExemptionModal
        target={exemptionTarget}
        onClose={() => setExemptionTarget(null)}
        onDone={(result) => {
          setExemptionTarget(null);
          setLastSummary(result.enforcement);
          setToast(describeExemptionResult(result));
          void load();
        }}
      />

      {toast && <Toast variant="success" title={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

function IntraBadges({ student }: { student: StudentPaceStatus }) {
  const badges: { label: string; variant: "warning" | "error" | "outline" | "secondary" }[] = [];
  if (student.isFrozen) badges.push({ label: "Freeze", variant: "warning" });
  if (student.blackholeStatus)
    badges.push({
      label: BLACKHOLE_STATUS_LABEL[student.blackholeStatus] ?? student.blackholeStatus,
      variant: student.blackholeStatus === "blackholed" ? "error" : "secondary",
    });
  if (student.closedKind)
    badges.push({ label: `Fechada (${student.closedKind})`, variant: "outline" });
  if (badges.length === 0) return <>—</>;
  return (
    <div className="flex flex-wrap gap-1">
      {badges.map((b) => (
        <Badge key={b.label} variant={b.variant} size="sm" showPrefix={false}>
          {b.label}
        </Badge>
      ))}
    </div>
  );
}

function SituationBadge({ student }: { student: StudentPaceStatus }) {
  if (student.suspended)
    return (
      <Badge variant="error" size="sm" showPrefix={false}>
        Suspenso desde {formatLuanda(student.suspendedAt).slice(0, 5)}
      </Badge>
    );
  if (student.exempt)
    return (
      <Badge variant="info" size="sm" showPrefix={false}>
        Isento
      </Badge>
    );
  return (
    <Badge variant="outline" size="sm" showPrefix={false}>
      Normal
    </Badge>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-text-muted text-xs font-black uppercase">{label}</dt>
      <dd className="text-text-primary min-w-0 break-words">{children}</dd>
    </>
  );
}
