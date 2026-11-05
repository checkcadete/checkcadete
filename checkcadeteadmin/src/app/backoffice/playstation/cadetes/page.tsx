"use client";

import React, { useState } from "react";
import Image from "next/image";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import {
  PlaystationHeader,
  ReservationBadge,
  SanctionSeverityBadge,
  usePsCanManage,
  usePsTimeZone,
} from "@/components/playstation/PlaystationShared";
import {
  fetchSanctions,
  fetchStaffReservations,
  fetchStudentEligibility,
  fetchStudentIntraProjects,
  fetchStudentOverride,
  removeStudentOverride,
  setStudentOverride,
} from "@/lib/playstation/client";
import {
  errorMessage,
  formatLuanda,
  formatLuandaDate,
  formatLuandaTime,
  INVALID_LOGIN_MESSAGE,
  isValidLogin,
  OVERRIDE_MODE_LABEL,
  SANCTION_TYPE_LABEL,
  toApiDateTime,
} from "@/lib/playstation/format";
import type {
  IntraProjectItem,
  PsEligibility,
  PsOverride,
  PsSanction,
  PsStaffReservation,
  PsUserSummary,
} from "@/lib/playstation/types";

export default function CadetesPage() {
  const canManage = usePsCanManage();
  const timeZone = usePsTimeZone();
  const [searchLogin, setSearchLogin] = useState("");
  const [activeCadet, setActiveCadet] = useState<PsUserSummary | null>(null);
  const [eligibility, setEligibility] = useState<PsEligibility | null>(null);
  const [override, setOverride] = useState<PsOverride | null>(null);
  const [sanctions, setSanctions] = useState<PsSanction[]>([]);
  const [reservations, setReservations] = useState<PsStaffReservation[]>([]);
  const [intraProjects, setIntraProjects] = useState<IntraProjectItem[]>([]);

  const [isLoadingSearch, setIsLoadingSearch] = useState(false);
  const [isRefreshingIntra, setIsRefreshingIntra] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Modal de Excepção (ALLOW / DENY)
  const [overrideModalMode, setOverrideModalMode] = useState<"ALLOW" | "DENY" | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideDate, setOverrideDate] = useState("");
  const [overrideTime, setOverrideTime] = useState("23:59");
  const [isSubmittingOverride, setIsSubmittingOverride] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const login = searchLogin.trim().toLowerCase();
    if (!login) return;
    if (!isValidLogin(login)) {
      setSearchError(INVALID_LOGIN_MESSAGE);
      return;
    }

    setIsLoadingSearch(true);
    setSearchError(null);
    try {
      const [elData, ovData, sancData, resData, projData] = await Promise.all([
        fetchStudentEligibility(login),
        fetchStudentOverride(login).catch(() => null),
        fetchSanctions({ login, perPage: 10 })
          .then((r) => r.data)
          .catch(() => []),
        fetchStaffReservations({ login, perPage: 10 })
          .then((r) => r.data)
          .catch(() => []),
        fetchStudentIntraProjects(login).catch(() => []),
      ]);

      setActiveCadet(elData.user);
      setEligibility(elData);
      setOverride(ovData);
      setSanctions(sancData);
      setReservations(resData);
      setIntraProjects(projData);
    } catch (err) {
      setSearchError(
        errorMessage(
          err,
          `O cadete "${login}" não foi encontrado ou nunca fez login na CheckCadete.`,
        ),
      );
      setActiveCadet(null);
      setEligibility(null);
    } finally {
      setIsLoadingSearch(false);
    }
  };

  const handleRefreshIntra = async () => {
    if (!activeCadet) return;
    setIsRefreshingIntra(true);
    try {
      const elData = await fetchStudentEligibility(activeCadet.login, true);
      setEligibility(elData);
      const projData = await fetchStudentIntraProjects(activeCadet.login).catch(() => []);
      setIntraProjects(projData);
      setToastMessage(
        elData.intraUnavailable
          ? {
              title: "A Intra não está disponível. Foram usados os últimos dados conhecidos.",
              variant: "warning",
            }
          : { title: "Dados da Intra actualizados.", variant: "success" },
      );
    } catch (err) {
      setToastMessage({
        title: errorMessage(err, "Falha ao actualizar dados da Intra."),
        variant: "error",
      });
    } finally {
      setIsRefreshingIntra(false);
    }
  };

  const handleSaveOverride = async () => {
    if (!activeCadet || !overrideModalMode) return;
    if (!overrideReason.trim()) {
      setOverrideError("O motivo da excepção é obrigatório.");
      return;
    }

    setIsSubmittingOverride(true);
    setOverrideError(null);
    try {
      const expiresAt = overrideDate
        ? toApiDateTime(overrideDate, overrideTime || "23:59", timeZone)
        : undefined;
      const res = await setStudentOverride(activeCadet.login, {
        mode: overrideModalMode,
        reason: overrideReason.trim(),
        expiresAt,
      });

      setOverride(res.data);
      const msg =
        res.data.cancelledReservations > 0
          ? `${res.message} ${res.data.cancelledReservations} reserva(s) cancelada(s).`
          : res.message || "Excepção registada.";
      setToastMessage({ title: msg, variant: "success" });
      setOverrideModalMode(null);
      // Actualiza a elegibilidade
      const updatedEl = await fetchStudentEligibility(activeCadet.login).catch(() => null);
      if (updatedEl) setEligibility(updatedEl);
    } catch (err) {
      setOverrideError(errorMessage(err, "Falha ao gravar excepção."));
    } finally {
      setIsSubmittingOverride(false);
    }
  };

  const handleRemoveOverride = async () => {
    if (!activeCadet) return;
    try {
      const res = await removeStudentOverride(activeCadet.login);
      setOverride(null);
      setToastMessage({ title: res.message || "Excepção removida.", variant: "success" });
      const updatedEl = await fetchStudentEligibility(activeCadet.login).catch(() => null);
      if (updatedEl) setEligibility(updatedEl);
    } catch (err) {
      setToastMessage({ title: errorMessage(err, "Falha ao remover excepção."), variant: "error" });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PlaystationHeader
        title="Critérios & Ficha do Cadete"
        description="Consulte os 8 critérios de acesso, sincronize projectos com a Intra e gira excepções pedagógicas."
      />

      {/* Barra de Pesquisa */}
      <Card className="border-border bg-surface border p-4">
        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <Input
              value={searchLogin}
              onChange={(e) => setSearchLogin(e.target.value)}
              placeholder="Digite o login do cadete (ex.: jdoe)..."
              iconLeft="Search"
              showPrefix={false}
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isLoadingSearch}
            iconLeft="Search"
          >
            Consultar Cadete
          </Button>
        </form>
      </Card>

      {/* Erro de Pesquisa */}
      {searchError && (
        <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-4 text-xs font-semibold text-red-500">
          <Icon name="AlertCircle" size="sm" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Conteúdo do Cadete Encontrado */}
      {activeCadet && eligibility && (
        <div className="space-y-6">
          {/* Cabeçalho do Cadete */}
          <div className="border-border bg-surface flex flex-col items-start justify-between gap-4 border p-5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-4">
              <div className="border-border relative h-16 w-16 shrink-0 overflow-hidden rounded-sm border bg-neutral-200 dark:bg-neutral-800">
                {activeCadet.imageUrl ? (
                  <Image
                    src={resolveAvatarUrl(activeCadet.imageUrl)!}
                    alt={activeCadet.login}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <div className="text-text-muted flex h-full w-full items-center justify-center">
                    <Icon name="User" size="lg" />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-text-primary text-xl font-black tracking-tight break-words uppercase">
                  {activeCadet.displayName || activeCadet.login}
                </h2>
                <div className="font-mono text-xs text-[#2E75FF]">@{activeCadet.login}</div>
                {eligibility.intraDataAt && (
                  <div className="text-text-muted mt-1 text-[11px]">
                    Última sincronização Intra: {formatLuanda(eligibility.intraDataAt)}
                  </div>
                )}
                {eligibility.intraUnavailable && (
                  <div className="mt-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    A Intra não está disponível: os critérios usam os últimos dados conhecidos.
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleRefreshIntra}
                isLoading={isRefreshingIntra}
                iconLeft="RefreshCw"
              >
                Actualizar Intra
              </Button>
            </div>
          </div>

          {/* Destaque de Impedimento Se Existir */}
          {eligibility.blockedBy && (
            <div className="space-y-1 border-2 border-red-500 bg-red-500/10 p-4 text-red-600 dark:text-red-400">
              <div className="flex items-center gap-2 text-xs font-black uppercase">
                <Icon name="ShieldBan" size="sm" />
                <span>Impedimento Activo: {eligibility.blockedBy}</span>
              </div>
              <p className="text-xs">
                Este cadete encontra-se impedido por regras institucionais (bloqueio manual,
                suspensão por pace, freeze ou medidas disciplinares). Uma excepção
                &quot;Permitir&quot; não levanta este impedimento.
              </p>
            </div>
          )}

          {/* Grid: Critérios de Acesso & Gestão de Excepções */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Lista dos 8 Critérios (Col 1 e 2) */}
            <div className="space-y-3 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-text-primary flex items-center gap-1.5 text-sm font-black tracking-wider uppercase">
                  <span className="text-[#2E75FF]">_</span>
                  Critérios de Acesso (Política Agosto 2025)
                </h3>
                {eligibility.eligible ? (
                  <Badge variant="success" size="sm">
                    Elegível
                  </Badge>
                ) : (
                  <Badge variant="error" size="sm">
                    Não Elegível
                  </Badge>
                )}
              </div>

              <div className="divide-border border-border bg-surface divide-y border">
                {eligibility.criteria.map((c) => (
                  <div
                    key={c.id || c.code || c.article}
                    className="flex items-start justify-between gap-3 p-3.5 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Icon
                          name={c.passed ? "CheckCircle2" : "XCircle"}
                          size="sm"
                          className={c.passed ? "text-emerald-500" : "text-red-500"}
                        />
                        <span className="text-text-primary font-black tracking-wide uppercase">
                          {c.label || c.name || c.article}
                        </span>
                        <span className="text-text-muted font-mono text-[10px]">({c.article})</span>
                      </div>
                      <p className="text-text-secondary pl-5 text-[11px] leading-relaxed">
                        {c.detail}
                      </p>
                    </div>
                    <Badge variant={c.passed ? "success" : "error"} size="sm">
                      {c.passed ? "Cumpriu" : "Pendente"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            {/* Gestão de Excepções (Col 3) */}
            <div className="space-y-4">
              <h3 className="text-text-primary flex items-center gap-1.5 text-sm font-black tracking-wider uppercase">
                <span className="text-[#2E75FF]">_</span>
                Excepção Individual (Art. 10.º)
              </h3>

              <Card className="border-border bg-surface space-y-3 border p-4">
                {override ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted text-[10px] font-bold uppercase">
                        Modo Activo
                      </span>
                      {/* A API só devolve a excepção enquanto estiver em vigor */}
                      <Badge variant={override.mode === "ALLOW" ? "success" : "error"} size="sm">
                        {OVERRIDE_MODE_LABEL[override.mode]}
                      </Badge>
                    </div>

                    <div>
                      <span className="text-text-muted block text-[10px] font-bold uppercase">
                        Motivo:
                      </span>
                      <p className="text-text-primary mt-0.5">{override.reason}</p>
                    </div>

                    <div>
                      <span className="text-text-muted block text-[10px] font-bold uppercase">
                        Validade:
                      </span>
                      <p className="text-text-primary mt-0.5">
                        {override.expiresAt
                          ? formatLuanda(override.expiresAt)
                          : "Sem prazo (até ser removida)"}
                      </p>
                    </div>

                    {canManage && (
                      <div className="border-border border-t pt-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          fullWidth
                          onClick={handleRemoveOverride}
                          iconLeft="Trash2"
                        >
                          Remover Excepção
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <p className="text-text-secondary leading-relaxed">
                      Não existe nenhuma excepção configurada para este cadete.
                    </p>
                    {canManage && (
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setOverrideModalMode("ALLOW");
                            setOverrideReason("");
                            setOverrideDate("");
                            setOverrideError(null);
                          }}
                          iconLeft="Check"
                        >
                          Permitir
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setOverrideModalMode("DENY");
                            setOverrideReason("");
                            setOverrideDate("");
                            setOverrideError(null);
                          }}
                          iconLeft="Ban"
                        >
                          Restringir
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </Card>

              {/* Medidas Disciplinares em Vigor */}
              <div className="space-y-2">
                <span className="text-text-primary block text-xs font-black uppercase">
                  Medidas Disciplinares ({sanctions.length})
                </span>
                {sanctions.length === 0 ? (
                  <div className="bg-surface border-border text-text-muted border p-3 text-xs">
                    Sem medidas disciplinares registadas.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sanctions.map((s) => (
                      <div
                        key={s.id}
                        className="border-border bg-surface space-y-1 border p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-text-primary font-bold">
                            {SANCTION_TYPE_LABEL[s.type]}
                          </span>
                          <SanctionSeverityBadge severity={s.severity} />
                        </div>
                        <p className="text-text-secondary text-[11px]">{s.reason}</p>
                        <p className="text-text-muted text-[10px]">
                          {formatLuandaDate(s.startsAt)} –{" "}
                          {s.endsAt ? formatLuandaDate(s.endsAt) : "Indeterminado"} ·{" "}
                          {s.revokedAt ? "Revogada" : s.inForce ? "Em vigor" : "Terminada"}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Projectos do Cadete no Cursus da Intra */}
          <div className="border-border space-y-3 border-t pt-4">
            <h3 className="text-text-primary flex items-center gap-1.5 text-sm font-black tracking-wider uppercase">
              <span className="text-[#2E75FF]">_</span>
              Projectos do Cursus na Intra ({intraProjects.length})
            </h3>
            <div className="border-border bg-surface max-h-60 overflow-x-auto border">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-secondary border-border text-text-primary border-b font-bold">
                    <th className="px-3 py-2">Slug</th>
                    <th className="px-3 py-2">Projecto</th>
                    <th className="px-3 py-2">Estado</th>
                    <th className="px-3 py-2">Validado</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {intraProjects.map((p) => (
                    <tr key={p.slug} className="hover:bg-secondary/30">
                      <td className="px-3 py-1.5 font-mono text-[11px] text-[#2E75FF]">{p.slug}</td>
                      <td className="px-3 py-1.5 font-medium">{p.name}</td>
                      <td className="px-3 py-1.5">{p.status || "—"}</td>
                      <td className="px-3 py-1.5">
                        {p.validated ? (
                          <span className="font-bold text-emerald-600">✔ Validado</span>
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Histórico Recente de Reservas do Cadete */}
          <div className="border-border space-y-3 border-t pt-4">
            <h3 className="text-text-primary flex items-center gap-1.5 text-sm font-black tracking-wider uppercase">
              <span className="text-[#2E75FF]">_</span>
              Reservas Recentes ({reservations.length})
            </h3>
            <div className="divide-border border-border bg-surface divide-y border text-xs">
              {reservations.length === 0 ? (
                <div className="text-text-muted p-6 text-center">Nenhuma reserva encontrada.</div>
              ) : (
                reservations.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <span className="text-text-primary font-bold">
                        {formatLuanda(r.startsAt)} às {formatLuandaTime(r.endsAt)}
                      </span>
                      <span className="text-text-muted block text-[11px]">
                        Consola: {r.console?.name} · Jogo: {r.game?.title || "Livre"}
                      </span>
                    </div>
                    <ReservationBadge status={r.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Definir Excepção */}
      <Modal
        isOpen={Boolean(overrideModalMode)}
        onClose={() => setOverrideModalMode(null)}
        title={
          overrideModalMode === "ALLOW"
            ? "Permitir Acesso (Excepção)"
            : "Restringir Acesso (Excepção)"
        }
        description={`Cadete: ${activeCadet?.login}`}
      >
        <div className="space-y-4 p-4 text-xs sm:p-6">
          {overrideError && (
            <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-500">
              <Icon name="AlertCircle" size="sm" />
              <span>{overrideError}</span>
            </div>
          )}

          {overrideModalMode === "ALLOW" && eligibility?.blockedBy && (
            <div className="border border-amber-500/30 bg-amber-500/10 p-3 text-amber-700 dark:text-amber-400">
              <span className="mb-1 block font-bold">Atenção ao Impedimento:</span>
              <span>
                Este cadete tem um impedimento activo ({eligibility.blockedBy}). A excepção ALLOW
                permite dispensar os critérios pedagógicos/Intra (órbitas, pace, avaliações), mas{" "}
                <strong>NÃO</strong> dispensa impedimentos de disciplina ou bloqueios da plataforma.
              </span>
            </div>
          )}

          {overrideModalMode === "DENY" && (
            <div className="border border-red-500/30 bg-red-500/10 p-3 text-red-600 dark:text-red-400">
              <span className="mb-1 block font-bold">Cancelamento de Reservas:</span>
              <span>
                Definir a excepção como RESTRIÇÃO cancelará de imediato todas as reservas futuras
                deste cadete.
              </span>
            </div>
          )}

          <div>
            <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
              Motivo Pedagógico / Administrativo *
            </label>
            <textarea
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Ex.: Decisão da Direcção Pedagógica após reunião de acompanhamento..."
              rows={3}
              className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
                Data de Expiração (Opcional)
              </label>
              <input
                type="date"
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              />
            </div>
            <div>
              <label className="text-text-primary mb-1 block font-black tracking-wider uppercase">
                Hora de Expiração
              </label>
              <input
                type="time"
                value={overrideTime}
                onChange={(e) => setOverrideTime(e.target.value)}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              />
            </div>
          </div>

          <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOverrideModalMode(null)}
              disabled={isSubmittingOverride}
            >
              Cancelar
            </Button>
            <Button
              variant={overrideModalMode === "ALLOW" ? "primary" : "destructive"}
              size="sm"
              onClick={handleSaveOverride}
              isLoading={isSubmittingOverride}
              iconLeft="Save"
            >
              Gravar Excepção
            </Button>
          </div>
        </div>
      </Modal>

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
