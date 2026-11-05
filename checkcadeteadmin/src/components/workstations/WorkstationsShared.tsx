import React from "react";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { can } from "@/lib/auth/permissions";
import { useAuthStore } from "@/store/auth-store";
import type {
  WsHealth,
  WsRootCause,
  WsSuspectReason,
  WsTicketCategory,
  WsTicketEventType,
  WsTicketImpact,
  WsTicketStatus,
} from "@/lib/workstations/types";

/**
 * A API exige WORKSTATIONS/MANAGE para alterar clusters, postos e tickets;
 * com WORKSTATIONS/VIEW só se pode consultar.
 */
export function useCanManageWorkstations(): boolean {
  return useAuthStore((state) => can(state.user, "WORKSTATIONS", "MANAGE"));
}

/** Aviso quando a API devolve qrUrl: null (falta APP_FRONTEND_URL na configuração da API) */
export function QrUrlMissingWarning({ className = "" }: { className?: string }) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-2 rounded-sm border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-400 ${className}`}
    >
      <Icon name="AlertTriangle" size="sm" className="mt-0.5 shrink-0" />
      <span>
        <strong>Endereço do QR Code em falta.</strong> Configure APP_FRONTEND_URL na API (endereço da
        app dos cadetes). Até lá não é possível imprimir nem descarregar etiquetas.
      </span>
    </div>
  );
}

// Mensagem real da API (ApiError.message) ou o texto por omissão
export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

export const TICKET_STATUS_LABEL: Record<WsTicketStatus, string> = {
  OPEN: "Aberto",
  ACKNOWLEDGED: "Reconhecido",
  IN_PROGRESS: "Em Reparação",
  WAITING_PARTS: "Aguarda Peças",
  RESOLVED: "Resolvido",
  CLOSED: "Fechado",
  REJECTED: "Rejeitado",
};

export const CATEGORY_LABEL: Record<WsTicketCategory, string> = {
  PERIPHERALS: "Periféricos",
  DISPLAY: "Ecrã / Vídeo",
  NETWORK: "Rede",
  LOGIN_SESSION: "Sessão / Login",
  SYSTEM_SOFTWARE: "Software / SO",
  HARDWARE: "Hardware",
  FURNITURE_POWER: "Mobiliário / Energia",
  OTHER: "Outro",
};

// Subcategorias padronizadas da API (WS_SUBCATEGORIES)
export const SUBCATEGORY_LABEL: Record<string, string> = {
  KEYBOARD: "Teclado",
  MOUSE: "Rato",
  HEADPHONES: "Auscultadores",
  USB_PORT: "Porta USB",
  WEBCAM: "Webcam",
  NO_SIGNAL: "Sem sinal",
  FLICKERING: "Ecrã a piscar",
  DEAD_PIXELS: "Píxeis mortos",
  BROKEN_SCREEN: "Ecrã partido",
  CABLE: "Cabo",
  NO_INTERNET: "Sem internet",
  SLOW: "Lento",
  LOGIN_LOOP: "Loop de login",
  SESSION_LOCKED: "Sessão bloqueada",
  HOME_FULL: "Home cheio",
  CANNOT_LOGOUT: "Não consegue sair",
  FROZEN: "Bloqueado / congelado",
  MISSING_SOFTWARE: "Software em falta",
  UPDATE_STUCK: "Actualização presa",
  NO_POWER: "Não liga",
  NOISE: "Ruído",
  OVERHEATING: "Sobreaquecimento",
  RANDOM_REBOOT: "Reinicia sozinho",
  CHAIR: "Cadeira",
  DESK: "Mesa",
  POWER_SOCKET: "Tomada",
  UNSPECIFIED: "Não indicada",
};

export const subcategoryLabel = (subcategory?: string | null) =>
  subcategory ? (SUBCATEGORY_LABEL[subcategory] ?? subcategory) : "—";

export const ROOT_CAUSE_LABEL: Record<WsRootCause, string> = {
  CABLE_CONNECTION: "Cabo Desligado / Mau Contacto",
  PERIPHERAL_REPLACED: "Periférico Substituído",
  HARDWARE_REPAIRED: "Hardware Reparado",
  HARDWARE_REPLACED: "Hardware Substituído",
  OS_REINSTALLED: "Sistema Operativo Reinstalado",
  SOFTWARE_FIXED: "Software / Aplicação Corrigida",
  NETWORK_INFRA: "Infraestrutura de Rede",
  ACCOUNT_SESSION: "Problema de Conta / Sessão",
  FURNITURE_POWER: "Mobiliário / Tomada Elétrica",
  USER_ERROR: "Erro do Utilizador / Falso Alarme",
  NO_FAULT_FOUND: "Nenhuma Avaria Detectada",
  OTHER: "Outro Motivo",
};

export const SUSPECT_REASON_LABEL: Record<WsSuspectReason, string> = {
  SHORT_SESSIONS: "Várias sessões muito curtas",
  IDLE_WHILE_BUSY: "Sem uso há dias com o cluster ocupado",
};

export const suspectReasonLabel = (reason?: string | null) =>
  reason ? (SUSPECT_REASON_LABEL[reason as WsSuspectReason] ?? reason) : "motivo desconhecido";

export const TICKET_EVENT_LABEL: Record<WsTicketEventType, string> = {
  CREATED: "Reportado",
  STATUS_CHANGED: "Mudança de estado",
  ASSIGNED: "Atribuição",
  COMMENT: "Comentário",
  CONFIRMED: "Confirmação (+1)",
  VERIFIED: "Reparação confirmada",
  REOPENED: "Reaberto por quem reportou",
  AUTO_CLOSED: "Fechado automaticamente",
};

// Horas (decimais) da API → "3,5 h"; null → "—"
export function formatHours(hours?: number | null): string {
  if (hours === null || hours === undefined || Number.isNaN(hours)) return "—";
  return `${hours.toLocaleString("pt-PT", { maximumFractionDigits: 1 })} h`;
}

export function formatPercent(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%`;
}

export function HealthBadge({ health }: { health: WsHealth }) {
  switch (health) {
    case "OK":
      return (
        <Badge variant="success" icon="CheckCircle">
          OPERACIONAL
        </Badge>
      );
    case "DEGRADED":
      return (
        <Badge variant="warning" icon="AlertTriangle">
          DEGRADADO
        </Badge>
      );
    case "DOWN":
      return (
        <Badge variant="error" icon="AlertCircle">
          EM BAIXO
        </Badge>
      );
    case "MAINTENANCE":
      return (
        <Badge variant="secondary" icon="Wrench">
          MANUTENÇÃO
        </Badge>
      );
    case "RETIRED":
      return (
        <Badge variant="outline" icon="Ban">
          DESACTIVADO
        </Badge>
      );
    default:
      return <Badge variant="outline">{health}</Badge>;
  }
}

export function TicketStatusBadge({ status }: { status: WsTicketStatus }) {
  switch (status) {
    case "OPEN":
      return (
        <Badge variant="error" icon="AlertCircle">
          ABERTO
        </Badge>
      );
    case "ACKNOWLEDGED":
      return (
        <Badge variant="warning" icon="Eye">
          RECONHECIDO
        </Badge>
      );
    case "IN_PROGRESS":
      return (
        <Badge variant="info" icon="RefreshCw">
          EM REPARAÇÃO
        </Badge>
      );
    case "WAITING_PARTS":
      return (
        <Badge variant="secondary" icon="Clock">
          AGUARDA PEÇAS
        </Badge>
      );
    case "RESOLVED":
      return (
        <Badge variant="success" icon="CheckCircle">
          RESOLVIDO
        </Badge>
      );
    case "CLOSED":
      return (
        <Badge variant="outline" icon="CheckSquare">
          FECHADO
        </Badge>
      );
    case "REJECTED":
      return (
        <Badge variant="outline" icon="XCircle">
          REJEITADO
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export function TicketImpactBadge({ impact }: { impact: WsTicketImpact }) {
  if (impact === "BLOCKING") {
    return (
      <Badge variant="destructive" icon="AlertTriangle">
        BLOQUEANTE
      </Badge>
    );
  }
  return (
    <Badge variant="warning" icon="Info">
      PARCIAL
    </Badge>
  );
}

export function TicketCategoryBadge({ category }: { category: WsTicketCategory | string }) {
  const labels: Record<string, { label: string; icon: string }> = {
    PERIPHERALS: { label: CATEGORY_LABEL.PERIPHERALS, icon: "Monitor" },
    DISPLAY: { label: CATEGORY_LABEL.DISPLAY, icon: "Monitor" },
    NETWORK: { label: CATEGORY_LABEL.NETWORK, icon: "Globe" },
    LOGIN_SESSION: { label: CATEGORY_LABEL.LOGIN_SESSION, icon: "UserCheck" },
    SYSTEM_SOFTWARE: { label: CATEGORY_LABEL.SYSTEM_SOFTWARE, icon: "FileCode" },
    HARDWARE: { label: CATEGORY_LABEL.HARDWARE, icon: "Cpu" },
    FURNITURE_POWER: { label: CATEGORY_LABEL.FURNITURE_POWER, icon: "Zap" },
    OTHER: { label: CATEGORY_LABEL.OTHER, icon: "HelpCircle" },
  };

  const item = labels[category] || { label: category, icon: "HelpCircle" };
  return (
    <Badge variant="outline" icon={item.icon}>
      {item.label}
    </Badge>
  );
}

// Hora de Luanda, como nos relatórios da API (WS_TIMEZONE)
export const WS_TIMEZONE = "Africa/Luanda";

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-PT", {
    timeZone: WS_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
