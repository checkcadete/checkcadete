"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { resolveAvatarUrl } from "@/components/ui/Avatar";
import { Input } from "@/components/ui/Input";
import { useAuthStore } from "@/store/auth-store";
import { can } from "@/lib/auth/permissions";
import {
  checkOutReservation,
  extendReservation,
  cancelStaffReservation,
  fetchSettingsCached,
  fetchStaffReservation,
  noShowReservation,
  returnReservation,
} from "@/lib/playstation/client";
import {
  CONSOLE_STATUS_LABEL,
  DEFAULT_PS_TIME_ZONE,
  errorMessage,
  extensionOptions,
  formatLuandaTime,
  INCIDENT_STATUS_LABEL,
  REPORT_STATUS_LABEL,
  RESERVATION_STATUS_LABEL,
  RETURN_CONDITION_LABEL,
  SANCTION_SEVERITY_LABEL,
  toApiDateTime,
  todayLuanda,
} from "@/lib/playstation/format";
import type {
  PsIncidentType,
  PsReservationStatus,
  PsReturnCondition,
  PsSettings,
  PsStaffReservation,
  PsStaffReservationDetail,
} from "@/lib/playstation/types";

export const PLAYSTATION_COLOR = "#2E75FF";

// Valores por omissão da API (PsSettings), usados se a configuração não puder ser lida
const DEFAULT_SLOT_STEP_MIN = 15;
const DEFAULT_MAX_EXTENSION_MIN = 60;

/**
 * As acções de escrita da API exigem PLAYSTATION/MANAGE; com VIEW só se consulta.
 */
export function usePsCanManage(): boolean {
  const user = useAuthStore((state) => state.user);
  return can(user, "PLAYSTATION", "MANAGE");
}

/**
 * PATCH /playstation/admin/settings exige ainda o papel ADMIN (ou super admin).
 */
export function usePsCanEditSettings(): boolean {
  const user = useAuthStore((state) => state.user);
  return Boolean(user && (user.role === "ADMIN" || user.isSuperAdmin));
}

/**
 * Configuração da PlayStation (GET /playstation/admin/settings, nível VIEW), com cache curta
 * partilhada. null enquanto carrega ou se a leitura falhar.
 */
export function usePsSettingsState(): { settings: PsSettings | null; isLoading: boolean } {
  const [state, setState] = useState<{ settings: PsSettings | null; isLoading: boolean }>({
    settings: null,
    isLoading: true,
  });
  useEffect(() => {
    let cancelled = false;
    fetchSettingsCached()
      .then((data) => {
        if (!cancelled) setState({ settings: data, isLoading: false });
      })
      .catch(() => {
        // Sem configuração cada ecrã usa os valores por omissão
        if (!cancelled) setState({ settings: null, isLoading: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

export function usePsSettings(): PsSettings | null {
  return usePsSettingsState().settings;
}

/**
 * Fuso horário configurado (settings.timezone), com Africa/Luanda por omissão.
 * Usar com toApiDateTime ao enviar datas à API.
 */
export function usePsTimeZone(): string {
  return usePsSettings()?.timezone || DEFAULT_PS_TIME_ZONE;
}

/* ==========================================================================
   PERÍODO DE UMA MEDIDA DISCIPLINAR (data + hora de início e de fim)
   ========================================================================== */

// Por omissão, início às 08:00 e fim às 17:00 (horário de funcionamento)
export const SANCTION_DEFAULT_START_TIME = "08:00";
export const SANCTION_DEFAULT_END_TIME = "17:00";

export interface SanctionPeriod {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
}

export function defaultSanctionPeriod(startDate: string = todayLuanda()): SanctionPeriod {
  return {
    startDate,
    startTime: SANCTION_DEFAULT_START_TIME,
    endDate: "",
    endTime: SANCTION_DEFAULT_END_TIME,
  };
}

/**
 * Converte o período do formulário para o formato da API (ISO 8601 com o desvio do fuso
 * configurado). Início vazio = agora (a API decide); fim vazio = por tempo indeterminado.
 */
export function sanctionPeriodToApi(
  period: SanctionPeriod,
  timeZone: string,
): { startsAt?: string; endsAt?: string; error?: string } {
  const startsAt = period.startDate
    ? toApiDateTime(period.startDate, period.startTime || SANCTION_DEFAULT_START_TIME, timeZone)
    : undefined;
  const endsAt = period.endDate
    ? toApiDateTime(period.endDate, period.endTime || SANCTION_DEFAULT_END_TIME, timeZone)
    : undefined;
  const startMs = startsAt ? new Date(startsAt).getTime() : Date.now();
  if (endsAt && new Date(endsAt).getTime() <= startMs) {
    return { startsAt, endsAt, error: "O fim da medida tem de ser posterior ao início." };
  }
  return { startsAt, endsAt };
}

const PERIOD_INPUT_CLASS =
  "border-input bg-surface text-text-primary h-10 border-2 px-3 text-xs focus:border-[#2E75FF] disabled:opacity-50";

export function SanctionPeriodFields({
  value,
  onChange,
  timeZone,
}: {
  value: SanctionPeriod;
  onChange: (next: SanctionPeriod) => void;
  timeZone: string;
}) {
  const set = (patch: Partial<SanctionPeriod>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-1">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
            Início (Data e Hora)
          </label>
          <div className="flex gap-2">
            <input
              type="date"
              value={value.startDate}
              onChange={(e) => set({ startDate: e.target.value })}
              className={`${PERIOD_INPUT_CLASS} min-w-0 flex-1`}
            />
            <input
              type="time"
              value={value.startTime}
              onChange={(e) => set({ startTime: e.target.value })}
              disabled={!value.startDate}
              className={`${PERIOD_INPUT_CLASS} w-28`}
            />
          </div>
          <p className="text-text-muted mt-1 text-[10px]">Sem data = a partir de agora.</p>
        </div>
        <div>
          <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
            Fim (Data e Hora)
          </label>
          <div className="flex gap-2">
            <input
              type="date"
              value={value.endDate}
              onChange={(e) => set({ endDate: e.target.value })}
              className={`${PERIOD_INPUT_CLASS} min-w-0 flex-1`}
            />
            <input
              type="time"
              value={value.endTime}
              onChange={(e) => set({ endTime: e.target.value })}
              disabled={!value.endDate}
              className={`${PERIOD_INPUT_CLASS} w-28`}
            />
          </div>
          <p className="text-text-muted mt-1 text-[10px]">Sem data = por tempo indeterminado.</p>
        </div>
      </div>
      <p className="text-text-muted text-[10px]">Horas no fuso {timeZone}.</p>
    </div>
  );
}

const TABS = [
  { href: "/backoffice/playstation", label: "Hoje", icon: "Clock" },
  { href: "/backoffice/playstation/reservas", label: "Reservas", icon: "Calendar" },
  { href: "/backoffice/playstation/cadetes", label: "Cadetes", icon: "Users" },
  { href: "/backoffice/playstation/denuncias", label: "Denúncias", icon: "Flag" },
  { href: "/backoffice/playstation/medidas", label: "Medidas", icon: "Gavel" },
  { href: "/backoffice/playstation/incidentes", label: "Incidentes", icon: "Wrench" },
  { href: "/backoffice/playstation/catalogo", label: "Catálogo", icon: "Layers" },
  { href: "/backoffice/playstation/configuracao", label: "Configuração", icon: "Settings" },
  { href: "/backoffice/playstation/historico", label: "Histórico", icon: "History" },
];

interface PlaystationHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export function PlaystationHeader({ title, description, actions }: PlaystationHeaderProps) {
  const pathname = usePathname();

  // Encontra a aba activa baseada na rota
  const activeHref =
    TABS.slice(1).find((tab) => pathname.startsWith(tab.href))?.href ?? "/backoffice/playstation";

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden border bg-[#0F274A] p-5 text-white shadow-xl sm:p-6 md:p-8"
        style={{
          borderColor: `color-mix(in srgb, ${PLAYSTATION_COLOR} 35%, transparent)`,
          clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)",
        }}
      >
        <div
          className="absolute top-0 bottom-0 left-0 w-2.5"
          style={{ background: PLAYSTATION_COLOR }}
        />
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center gap-2">
              <span
                className="flex items-center gap-1.5 text-xs font-black tracking-widest uppercase"
                style={{ color: PLAYSTATION_COLOR }}
              >
                <Icon name="Gamepad2" size="sm" />
                Módulo PlayStation · Recepção & Gestão
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight break-words text-white uppercase sm:text-2xl">
              <span style={{ color: PLAYSTATION_COLOR }}>_</span>
              {title}
            </h1>
            <p className="mt-1 max-w-[42rem] text-xs leading-relaxed text-[#DBEAFE] sm:mt-2 sm:text-sm">
              {description}
            </p>
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </div>

      <nav className="border-border flex flex-wrap gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => {
          const isActive = tab.href === activeHref;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-black tracking-wider uppercase transition-colors ${
                isActive
                  ? "text-text-primary"
                  : "text-text-secondary hover:text-text-primary border-transparent"
              }`}
              style={isActive ? { borderBottomColor: PLAYSTATION_COLOR } : undefined}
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

/* ==========================================================================
   BADGES DE ESTADO
   ========================================================================== */

export function ReservationBadge({ status }: { status: PsReservationStatus }) {
  const variantMap: Record<PsReservationStatus, BadgeVariant> = {
    RESERVED: "info",
    CHECKED_OUT: "success",
    RETURNED: "secondary",
    CANCELLED: "outline",
    NO_SHOW: "error",
  };

  return (
    <Badge variant={variantMap[status] ?? "secondary"} size="sm">
      {RESERVATION_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

export function ConsoleBadge({ status }: { status: "IN_USE" | "AVAILABLE" }) {
  return (
    <Badge variant={status === "IN_USE" ? "warning" : "success"} size="sm">
      {CONSOLE_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

export function SanctionSeverityBadge({ severity }: { severity: "MINOR" | "SERIOUS" }) {
  return (
    <Badge variant={severity === "SERIOUS" ? "error" : "warning"} size="sm">
      {SANCTION_SEVERITY_LABEL[severity] ?? severity}
    </Badge>
  );
}

export function IncidentStatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, BadgeVariant> = {
    OPEN: "error",
    IN_PROGRESS: "warning",
    RESOLVED: "success",
  };
  return (
    <Badge variant={variantMap[status] ?? "secondary"} size="sm">
      {INCIDENT_STATUS_LABEL[status as keyof typeof INCIDENT_STATUS_LABEL] ?? status}
    </Badge>
  );
}

export function ReportStatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, BadgeVariant> = {
    OPEN: "error",
    IN_REVIEW: "warning",
    RESOLVED: "success",
    DISMISSED: "outline",
  };
  return (
    <Badge variant={variantMap[status] ?? "secondary"} size="sm">
      {REPORT_STATUS_LABEL[status as keyof typeof REPORT_STATUS_LABEL] ?? status}
    </Badge>
  );
}

/* ==========================================================================
   MODAIS DE OPERAÇÃO
   ========================================================================== */

/**
 * Modal "Entregar consola" (Art. 4.º-g)
 */
export function CheckOutModal(props: {
  reservation: PsStaffReservation | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  if (!props.isOpen || !props.reservation) return null;
  return <CheckOutModalInner {...props} reservation={props.reservation} />;
}

function CheckOutModalInner({
  reservation,
  isOpen,
  onClose,
  onSuccess,
}: {
  reservation: PsStaffReservation;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [detail, setDetail] = useState<PsStaffReservationDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [identityVerified, setIdentityVerified] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(async () => {
      try {
        const data = await fetchStaffReservation(reservation.id);
        if (!cancelled) setDetail(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, "Erro ao carregar detalhes da reserva."));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [reservation.id]);

  const isMainEligible = detail?.eligibility ? detail.eligibility.eligible : true;
  const areParticipantsEligible = detail?.participantEligibilities
    ? detail.participantEligibilities.every((p) => p.eligibility.eligible)
    : true;
  const isEligible = isMainEligible && areParticipantsEligible;

  const handleSubmit = async () => {
    if (!identityVerified) {
      setError("É obrigatório confirmar a verificação do Passe de Identificação de Cadete.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await checkOutReservation(reservation.id, { identityVerified: true });
      onSuccess(res.message || "Consola entregue ao cadete.");
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Falha ao entregar a consola."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Entregar Consola"
      description="Levantamento na recepção com confirmação de identidade"
    >
      <div className="space-y-5 p-4 text-sm sm:p-6">
        {error && (
          <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
            <Icon name="AlertCircle" size="sm" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="text-text-muted flex flex-col items-center gap-2 py-8 text-center">
            <Icon name="Loader2" size="md" className="animate-spin text-[#2E75FF]" />
            <span>A validar elegibilidade e dados do cadete...</span>
          </div>
        ) : (
          <>
            {/* Foto e Utilizador */}
            <div className="bg-surface border-border flex items-center gap-4 border p-3">
              <div className="border-border relative h-16 w-16 shrink-0 overflow-hidden rounded-sm border bg-neutral-200 dark:bg-neutral-800">
                {reservation.user?.imageUrl ? (
                  <Image
                    src={resolveAvatarUrl(reservation.user.imageUrl)!}
                    alt={reservation.user.login}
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
              <div className="min-w-0 flex-1">
                <div className="text-text-primary text-base font-black tracking-wide break-words uppercase">
                  {reservation.user?.displayName || reservation.user?.login}
                </div>
                <div className="font-mono text-xs text-[#2E75FF]">@{reservation.user?.login}</div>
                <div className="text-text-secondary mt-1 text-xs">
                  Horário: {formatLuandaTime(reservation.startsAt)} às{" "}
                  {formatLuandaTime(reservation.endsAt)}
                </div>
              </div>
            </div>

            {/* Consola & Jogo */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-surface border-border border p-2.5">
                <span className="text-text-muted block text-[10px] font-bold uppercase">
                  Consola
                </span>
                <span className="text-text-primary font-black">
                  {reservation.console?.name || "Consola PlayStation"}
                </span>
              </div>
              <div className="bg-surface border-border border p-2.5">
                <span className="text-text-muted block text-[10px] font-bold uppercase">Jogo</span>
                <span className="text-text-primary font-black">
                  {reservation.game?.title || "Não especificado"}
                </span>
              </div>
            </div>

            {/* Critérios de Acesso do Titular */}
            {detail?.eligibility && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-text-primary font-black tracking-wider uppercase">
                    Critérios de Acesso (Art. 3.º)
                  </span>
                  {isMainEligible ? (
                    <Badge variant="success" size="sm">
                      Elegível para Levantamento
                    </Badge>
                  ) : (
                    <Badge variant="error" size="sm">
                      Critérios em Falta
                    </Badge>
                  )}
                </div>

                {!isMainEligible && (
                  <div className="space-y-1 border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
                    <p className="font-bold">
                      A consola não pode ser entregue: o cadete responsável não cumpre os critérios.
                    </p>
                    {detail.eligibility.blockedBy && (
                      <p>Impedimento: {detail.eligibility.blockedBy}</p>
                    )}
                  </div>
                )}

                <div className="border-border/50 bg-surface max-h-40 space-y-1 overflow-y-auto border p-2 text-xs">
                  {detail.eligibility.criteria.map((c) => (
                    <div
                      key={c.id || c.code || c.article}
                      className="border-border/30 flex items-start justify-between gap-2 border-b py-1 last:border-0"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Icon
                          name={c.passed ? "CheckCircle2" : "XCircle"}
                          size="xs"
                          className={c.passed ? "text-emerald-500" : "text-red-500"}
                        />
                        <span className="text-text-primary font-semibold">
                          {c.label || c.name || c.article}
                        </span>
                      </div>
                      <span className="text-text-muted text-right text-[11px]">{c.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Colegas Participantes e Respectiva Elegibilidade */}
            {detail?.participantEligibilities && detail.participantEligibilities.length > 0 && (
              <div className="border-border space-y-2 border-t pt-3">
                <span className="text-text-primary block text-xs font-black tracking-wider uppercase">
                  Colegas Participantes ({detail.participantEligibilities.length})
                </span>
                <div className="space-y-1.5">
                  {detail.participantEligibilities.map((p) => (
                    <div
                      key={p.participantId}
                      className={`flex items-center justify-between gap-2 border p-2 text-xs ${
                        p.eligibility.eligible
                          ? "border-border bg-surface"
                          : "border-red-500/30 bg-red-500/10 text-red-500"
                      }`}
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                        <span className="text-text-primary font-bold">
                          {p.user.displayName || p.user.login}
                        </span>
                        <span className="text-text-muted font-mono text-[11px]">
                          (@{p.user.login})
                        </span>
                      </div>
                      <Badge variant={p.eligibility.eligible ? "success" : "error"} size="sm">
                        {p.eligibility.eligible ? "Elegível" : "Pendente"}
                      </Badge>
                    </div>
                  ))}
                </div>
                {!areParticipantsEligible && (
                  <p className="text-xs font-semibold text-red-500">
                    Um ou mais colegas participantes não cumprem os critérios de acesso à consola.
                  </p>
                )}
              </div>
            )}

            {/* Checkbox de Verificação Obrigatória */}
            <div className="border border-blue-500/30 bg-blue-500/10 p-3.5">
              <label className="flex cursor-pointer items-start gap-3 select-none">
                <input
                  type="checkbox"
                  checked={identityVerified}
                  onChange={(e) => setIdentityVerified(e.target.checked)}
                  className="border-border mt-0.5 h-4 w-4 rounded-none text-[#2E75FF] focus:ring-[#2E75FF]"
                />
                <span className="text-text-primary text-xs leading-tight font-bold">
                  Confirmo que verifiquei presencialmente o Passe de Identificação de Cadete de
                  todos os jogadores presentes (Art. 4.º-g).
                </span>
              </label>
            </div>
          </>
        )}

        <div className="border-border flex justify-end gap-2 border-t pt-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Fechar
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            disabled={!identityVerified || !isEligible || isSubmitting || isLoading}
            isLoading={isSubmitting}
            iconLeft="Check"
          >
            Entregar Consola
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Modal "Registar devolução" (Art. 4.º-h)
 */
export function ReturnModal(props: {
  reservation: PsStaffReservation | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  if (!props.isOpen || !props.reservation) return null;
  return <ReturnModalInner {...props} reservation={props.reservation} />;
}

function ReturnModalInner({
  reservation,
  isOpen,
  onClose,
  onSuccess,
}: {
  reservation: PsStaffReservation;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [condition, setCondition] = useState<PsReturnCondition>("GOOD");
  const [notes, setNotes] = useState("");
  const [incidentType, setIncidentType] = useState<PsIncidentType>("DAMAGE");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (condition === "DAMAGED" && !notes.trim()) {
      setError("É obrigatório descrever os danos encontrados na consola.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await returnReservation(reservation.id, {
        condition,
        notes: condition === "DAMAGED" ? notes.trim() : undefined,
        incidentType: condition === "DAMAGED" ? incidentType : undefined,
        estimatedCost:
          condition === "DAMAGED" && estimatedCost ? Number(estimatedCost) : undefined,
      });
      onSuccess(res.message || "Devolução registada com sucesso.");
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Falha ao registar a devolução."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Registar Devolução"
      description={`Consola: ${reservation.console?.name || "PlayStation"} · Cadete: ${reservation.user?.login}`}
    >
      <div className="space-y-4 p-4 text-sm sm:p-6">
        {error && (
          <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
            <Icon name="AlertCircle" size="sm" />
            <span>{error}</span>
          </div>
        )}

        {reservation.overdue && (
          <div className="flex items-center gap-2 border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
            <Icon name="AlertTriangle" size="sm" />
            <span>Atenção: A devolução desta sessão já ultrapassou o horário previsto de fim.</span>
          </div>
        )}

        {/* Escolha do Estado */}
        <div>
          <label className="text-text-primary mb-2 block text-xs font-black tracking-wider uppercase">
            Estado da Consola e Equipamentos
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setCondition("GOOD")}
              className={`cursor-pointer border p-3 text-center transition-all ${
                condition === "GOOD"
                  ? "border-emerald-500 bg-emerald-500/10 font-bold text-emerald-600"
                  : "border-border bg-surface text-text-secondary hover:border-text-primary"
              }`}
            >
              <Icon name="CheckCircle2" size="md" className="mx-auto mb-1 text-emerald-500" />
              <span>{RETURN_CONDITION_LABEL.GOOD}</span>
            </button>

            <button
              type="button"
              onClick={() => setCondition("DAMAGED")}
              className={`cursor-pointer border p-3 text-center transition-all ${
                condition === "DAMAGED"
                  ? "border-red-500 bg-red-500/10 font-bold text-red-600"
                  : "border-border bg-surface text-text-secondary hover:border-text-primary"
              }`}
            >
              <Icon name="AlertTriangle" size="md" className="mx-auto mb-1 text-red-500" />
              <span>{RETURN_CONDITION_LABEL.DAMAGED}</span>
            </button>
          </div>
        </div>

        {/* Se DAMAGED, campos de incidente */}
        {condition === "DAMAGED" && (
          <div className="border-border space-y-3 border-t pt-2">
            <div className="border border-red-500/20 bg-red-500/10 p-2.5 text-xs text-red-500">
              Um incidente será aberto automaticamente e associado à ficha do cadete.
            </div>

            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Tipo de Incidente
              </label>
              <select
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value as PsIncidentType)}
                className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
              >
                <option value="DAMAGE">Dano Material (Consola / Comandos / Cabos)</option>
                <option value="LOSS">Extravio de Equipamento</option>
                <option value="MISUSE">Mau Uso Flagrante</option>
                <option value="TECHNICAL">Avaria Técnica</option>
              </select>
            </div>

            <div>
              <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
                Descrição dos Danos (Obrigatório) *
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex.: Comando 2 com o botão analógico danificado e riscos visíveis..."
                rows={3}
                className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
              />
            </div>

            <div>
              <Input
                label="Custo Estimado de Reparação / Substituição (Kz, opcional)"
                type="number"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                placeholder="Ex.: 15000"
              />
            </div>
          </div>
        )}

        <div className="border-border flex justify-end gap-2 border-t pt-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting}
            isLoading={isSubmitting}
            iconLeft="Check"
          >
            Registar Devolução
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Modal "Prolongar sessão" (Art. 4.º-f)
 */
export function ExtendModal(props: {
  reservation: PsStaffReservation | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  if (!props.isOpen || !props.reservation) return null;
  return <ExtendModalInner {...props} reservation={props.reservation} />;
}

function ExtendModalInner({
  reservation,
  isOpen,
  onClose,
  onSuccess,
}: {
  reservation: PsStaffReservation;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const { settings, isLoading: settingsLoading } = usePsSettingsState();
  // Opções derivadas da configuração (múltiplos de slotStepMin até ao limite que resta).
  // Se a configuração não carregar, usam-se os valores por omissão da API (15 / 60 min);
  // a API valida sempre o pedido.
  const slotStepMin = settings?.slotStepMin ?? DEFAULT_SLOT_STEP_MIN;
  const maxExtensionMin = settings?.maxExtensionMin ?? DEFAULT_MAX_EXTENSION_MIN;
  const options = settingsLoading
    ? []
    : extensionOptions(slotStepMin, maxExtensionMin, reservation.extendedMin);
  const [chosenMinutes, setChosenMinutes] = useState<number | null>(null);
  const minutes =
    chosenMinutes !== null && options.includes(chosenMinutes) ? chosenMinutes : (options[0] ?? null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (minutes === null) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await extendReservation(reservation.id, { minutes });
      onSuccess(res.message || `Sessão prolongada em ${minutes} minutos.`);
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Não foi possível prolongar a sessão."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Prolongar Sessão"
      description={`Cadete: ${reservation.user?.login} · Fim actual: ${formatLuandaTime(reservation.endsAt)}`}
    >
      <div className="space-y-4 p-4 text-sm sm:p-6">
        {error && (
          <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
            <Icon name="AlertCircle" size="sm" />
            <span>{error}</span>
          </div>
        )}

        <div className="text-text-primary border border-blue-500/30 bg-blue-500/10 p-3 text-xs">
          <p className="mb-1 font-bold">Regra da Política (Art. 4.º-f):</p>
          <p className="text-text-secondary">
            O prolongamento só é permitido se não existirem reservas posteriores para esta consola e
            não ultrapassar a hora de fecho nem o limite máximo de prolongamento.
          </p>
        </div>

        <div>
          <label className="text-text-primary mb-2 block text-xs font-black tracking-wider uppercase">
            Tempo a Prolongar
          </label>
          {settingsLoading ? (
            <p className="text-text-muted flex items-center gap-2 text-xs">
              <Icon name="Loader2" size="xs" className="animate-spin" />A carregar os limites de
              prolongamento...
            </p>
          ) : options.length === 0 ? (
            <p className="text-xs font-semibold text-amber-600">
              Esta sessão já atingiu o prolongamento máximo de {maxExtensionMin} minutos.
            </p>
          ) : options.length > 8 ? (
            // Com passos pequenos (ex.: 5 min) a grelha ficaria enorme: usa-se uma lista
            <select
              value={minutes ?? ""}
              onChange={(e) => setChosenMinutes(Number(e.target.value))}
              className="border-input bg-surface text-text-primary h-10 w-full border-2 px-3 text-xs focus:border-[#2E75FF]"
            >
              {options.map((m) => (
                <option key={m} value={m}>
                  +{m} min
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {options.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChosenMinutes(m)}
                  className={`cursor-pointer border px-3 py-2 text-xs font-black transition-all ${
                    minutes === m
                      ? "border-[#2E75FF] bg-[#2E75FF] text-white"
                      : "border-border bg-surface text-text-secondary hover:border-text-primary"
                  }`}
                >
                  +{m} min
                </button>
              ))}
            </div>
          )}
          {!settingsLoading && options.length > 0 && (
            <p className="text-text-muted mt-2 text-[11px]">
              Múltiplos de {slotStepMin} min · máximo de {maxExtensionMin} min por sessão
              {reservation.extendedMin ? ` (já prolongada ${reservation.extendedMin} min)` : ""}.
            </p>
          )}
        </div>

        <div className="border-border flex justify-end gap-2 border-t pt-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting || minutes === null}
            isLoading={isSubmitting}
            iconLeft="Clock"
          >
            Confirmar Prolongamento
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Modal "Cancelar reserva"
 */
export function CancelModal(props: {
  reservation: PsStaffReservation | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  if (!props.isOpen || !props.reservation) return null;
  return <CancelModalInner {...props} reservation={props.reservation} />;
}

function CancelModalInner({
  reservation,
  isOpen,
  onClose,
  onSuccess,
}: {
  reservation: PsStaffReservation;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await cancelStaffReservation(reservation.id, {
        reason: reason.trim() || undefined,
      });
      onSuccess(res.message || "Reserva cancelada com sucesso.");
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Falha ao cancelar a reserva."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cancelar Reserva"
      description={`Cadete: ${reservation.user?.login} · Horário: ${formatLuandaTime(reservation.startsAt)}`}
    >
      <div className="space-y-4 p-4 text-sm sm:p-6">
        {error && (
          <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
            <Icon name="AlertCircle" size="sm" />
            <span>{error}</span>
          </div>
        )}

        <p className="text-text-secondary text-xs leading-relaxed">
          Tem a certeza de que pretende cancelar esta reserva? O cadete será notificado e verá o
          motivo indicado abaixo na app.
        </p>

        <div>
          <label className="text-text-primary mb-1 block text-xs font-black tracking-wider uppercase">
            Motivo do Cancelamento (Visível ao cadete)
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ex.: Manutenção preventiva na consola..."
            rows={3}
            className="border-input bg-surface text-text-primary w-full border-2 p-2.5 text-xs focus:border-[#2E75FF]"
          />
        </div>

        <div className="border-border flex justify-end gap-2 border-t pt-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Voltar
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting}
            isLoading={isSubmitting}
            iconLeft="X"
          >
            Cancelar Reserva
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Modal "Marcar falta" (No-Show)
 */
export function NoShowModal({
  reservation,
  isOpen,
  onClose,
  onSuccess,
}: {
  reservation: PsStaffReservation | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!reservation || !isOpen) return null;

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await noShowReservation(reservation.id);
      onSuccess(res.message || "Falta registada com sucesso.");
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Falha ao marcar falta."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Marcar Falta (Não Compareceu)"
      description={`Cadete: ${reservation.user?.login} · Início: ${formatLuandaTime(reservation.startsAt)}`}
    >
      <div className="space-y-4 p-4 text-sm sm:p-6">
        {error && (
          <div className="flex items-center gap-2 border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-500">
            <Icon name="AlertCircle" size="sm" />
            <span>{error}</span>
          </div>
        )}

        <div className="border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
          <p className="mb-1 font-bold">Aviso de Falta:</p>
          <p>
            Só é possível depois de expirar o tempo de tolerância sem que a consola tenha sido
            levantada. A reserva será marcada como falta e a consola ficará livre para utilização.
          </p>
        </div>

        <div className="border-border flex justify-end gap-2 border-t pt-2">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Voltar
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting}
            isLoading={isSubmitting}
            iconLeft="UserX"
          >
            Confirmar Falta
          </Button>
        </div>
      </div>
    </Modal>
  );
}
