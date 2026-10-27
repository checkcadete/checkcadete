import type {
  PsIncidentStatus,
  PsIncidentType,
  PsReportCategory,
  PsReportStatus,
  PsReservationStatus,
  PsReturnCondition,
  PsSanctionSeverity,
  PsSanctionType,
} from "./types";

/**
 * Formata data e hora segundo o fuso de Luanda (WAT / UTC+1).
 */
export function formatLuanda(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      timeZone: "Africa/Luanda",
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Formata apenas a hora em Luanda (ex.: "14:30").
 */
export function formatLuandaTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      timeZone: "Africa/Luanda",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Formata apenas a data em Luanda (ex.: "10/10/2026").
 */
export function formatLuandaDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("pt-PT", {
      timeZone: "Africa/Luanda",
      dateStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Retorna o dia de hoje em Luanda no formato ISO YYYY-MM-DD.
 */
export function todayLuanda(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Luanda" }).format(new Date());
}

/**
 * Junta uma data (YYYY-MM-DD) e hora (HH:mm) para envio à API com o fuso +01:00.
 */
export function toApiDateTime(date: string, time: string): string {
  const cleanTime = time.length === 5 ? `${time}:00` : time;
  return `${date}T${cleanTime}+01:00`;
}

/**
 * Formata valores monetários em Kwanzas (Kz).
 */
export function formatKz(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(num)) return `${value} Kz`;
  return `${new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 0 }).format(num)} Kz`;
}

/* ==========================================================================
   LABELS (Secção 7 do Guia)
   ========================================================================== */

export const RESERVATION_STATUS_LABEL: Record<PsReservationStatus, string> = {
  RESERVED: "Reservada",
  CHECKED_OUT: "Em curso",
  RETURNED: "Devolvida",
  CANCELLED: "Cancelada",
  NO_SHOW: "Falta",
};

export const CONSOLE_STATUS_LABEL: Record<string, string> = {
  IN_USE: "Em uso",
  AVAILABLE: "Disponível",
};

export const RETURN_CONDITION_LABEL: Record<PsReturnCondition, string> = {
  GOOD: "Em bom estado",
  DAMAGED: "Com danos",
};

export const INCIDENT_TYPE_LABEL: Record<PsIncidentType, string> = {
  DAMAGE: "Dano",
  LOSS: "Extravio",
  MISUSE: "Mau uso",
  TECHNICAL: "Problema técnico",
};

export const INCIDENT_STATUS_LABEL: Record<PsIncidentStatus, string> = {
  OPEN: "Aberto",
  IN_PROGRESS: "Em tratamento",
  RESOLVED: "Resolvido",
};

export const COMPENSATION_STATUS_LABEL: Record<string, string> = {
  NOT_APPLICABLE: "Não aplicável",
  PENDING: "Por pagar",
  PAID: "Paga",
  WAIVED: "Dispensada",
};

export const OVERRIDE_MODE_LABEL: Record<string, string> = {
  ALLOW: "Acesso permitido",
  DENY: "Acesso restringido",
};

export const REPORT_CATEGORY_LABEL: Record<PsReportCategory, string> = {
  CONDUCT: "Conduta inadequada",
  DAMAGE: "Danos materiais",
  RULES: "Violação de regras",
  CONTENT: "Conteúdo impróprio",
  OTHER: "Outro",
};

export const REPORT_STATUS_LABEL: Record<PsReportStatus, string> = {
  OPEN: "Recebida",
  IN_REVIEW: "Em análise",
  RESOLVED: "Resolvida",
  DISMISSED: "Arquivada",
};

export const SANCTION_TYPE_LABEL: Record<PsSanctionType, string> = {
  ACCESS_SUSPENSION: "Suspensão de acesso",
  WARNING: "Advertência formal",
  COMPENSATION: "Indemnização por danos",
  OTHER: "Outra medida",
};

export const SANCTION_SEVERITY_LABEL: Record<PsSanctionSeverity, string> = {
  MINOR: "Leve",
  SERIOUS: "Grave",
};

export const AUDIT_ACTION_LABEL: Record<string, string> = {
  RESERVATION_CREATED: "Reserva criada",
  RESERVATION_CANCELLED: "Reserva cancelada",
  RESERVATION_CHECKED_OUT: "Consola entregue",
  RESERVATION_RETURNED: "Consola devolvida",
  RESERVATION_EXTENDED: "Sessão prolongada",
  RESERVATION_NO_SHOW: "Falta",
  CONSOLE_CREATED: "Consola adicionada",
  CONSOLE_UPDATED: "Consola alterada",
  GAME_CREATED: "Jogo aprovado",
  GAME_UPDATED: "Jogo alterado",
  BLACKOUT_CREATED: "Período bloqueado",
  BLACKOUT_DELETED: "Bloqueio removido",
  REPORT_CREATED: "Denúncia recebida",
  REPORT_UPDATED: "Denúncia actualizada",
  SANCTION_CREATED: "Medida registada",
  SANCTION_REVOKED: "Medida revogada",
  OVERRIDE_SET: "Excepção definida",
  OVERRIDE_REMOVED: "Excepção removida",
  INCIDENT_CREATED: "Incidente registado",
  INCIDENT_UPDATED: "Incidente actualizado",
  SETTINGS_UPDATED: "Configuração alterada",
};

/**
 * Trata mensagens de erro retornadas pela API.
 */
export function errorMessage(
  error: unknown,
  fallback: string = "Ocorreu um erro inesperado.",
): string {
  if (!error) return fallback;
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;

  const anyErr = error as { message?: string | string[]; error?: string };
  if (Array.isArray(anyErr.message)) {
    return anyErr.message.join("\n");
  }
  if (typeof anyErr.message === "string") {
    return anyErr.message;
  }
  return fallback;
}
