import React from "react";
import { Badge } from "@/components/ui/Badge";
import type {
  WsHealth,
  WsTicketCategory,
  WsTicketImpact,
  WsTicketStatus,
} from "@/lib/workstations/types";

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
    PERIPHERALS: { label: "Periféricos", icon: "Monitor" },
    DISPLAY: { label: "Ecrã / Vídeo", icon: "Monitor" },
    NETWORK: { label: "Rede", icon: "Globe" },
    LOGIN_SESSION: { label: "Sessão / Login", icon: "UserCheck" },
    SYSTEM_SOFTWARE: { label: "Software / SO", icon: "FileCode" },
    SOFTWARE: { label: "Software / SO", icon: "FileCode" },
    HARDWARE: { label: "Hardware", icon: "Cpu" },
    FURNITURE_POWER: { label: "Mobiliário / Energia", icon: "Zap" },
    OTHER: { label: "Outro", icon: "HelpCircle" },
  };

  const item = labels[category] || { label: category, icon: "HelpCircle" };
  return (
    <Badge variant="outline" icon={item.icon}>
      {item.label}
    </Badge>
  );
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    return d.toLocaleString("pt-PT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}
