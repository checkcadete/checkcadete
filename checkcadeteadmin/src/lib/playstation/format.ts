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

/** Fuso por omissão da PlayStation (igual ao valor por defeito de settings.timezone na API). */
export const DEFAULT_PS_TIME_ZONE = "Africa/Luanda";

// Africa/Luanda é UTC+1 todo o ano (sem horário de Verão)
const DEFAULT_OFFSET_MIN = 60;

/**
 * Diferença (em minutos) entre a hora local do fuso e UTC no instante indicado.
 * Lança RangeError se o fuso for inválido.
 */
function zoneOffsetMinutes(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  const localAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return Math.round((localAsUtc - utcMs) / 60_000);
}

function formatOffset(offsetMin: number): string {
  const sign = offsetMin < 0 ? "-" : "+";
  const abs = Math.abs(offsetMin);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `${sign}${hh}:${mm}`;
}

/**
 * Junta uma data (YYYY-MM-DD) e hora (HH:mm[:ss]) de parede no fuso indicado (por omissão,
 * Africa/Luanda) e devolve-as em ISO 8601 com o desvio correcto, como a API exige
 * (ex.: "2026-10-12T08:00:00+01:00"). O desvio é calculado com Intl para essa data concreta,
 * pelo que respeita fusos com horário de Verão. Um fuso inválido recai em Africa/Luanda.
 */
export function toApiDateTime(
  date: string,
  time: string,
  timeZone: string = DEFAULT_PS_TIME_ZONE,
): string {
  const cleanTime = time.length === 5 ? `${time}:00` : time;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute, second] = cleanTime.split(":").map(Number);
  // A hora de parede lida como se fosse UTC; o desvio converte-a no instante real
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second || 0);

  const offsetFor = (zone: string) => {
    // Duas passagens: o desvio no instante aproximado e, depois, no instante corrigido
    // (só difere perto de uma mudança de hora)
    const first = zoneOffsetMinutes(wallAsUtc, zone);
    return zoneOffsetMinutes(wallAsUtc - first * 60_000, zone);
  };

  let offsetMin = DEFAULT_OFFSET_MIN;
  try {
    offsetMin = offsetFor(timeZone || DEFAULT_PS_TIME_ZONE);
  } catch {
    try {
      offsetMin = offsetFor(DEFAULT_PS_TIME_ZONE);
    } catch {
      offsetMin = DEFAULT_OFFSET_MIN;
    }
  }

  return `${date}T${cleanTime}${formatOffset(offsetMin)}`;
}

/** Mesmo formato de login que a API valida (LOGIN em common.dto.ts). */
const LOGIN_PATTERN = /^[a-z0-9_-]{1,40}$/i;

export function isValidLogin(login: string): boolean {
  return LOGIN_PATTERN.test(login);
}

export const INVALID_LOGIN_MESSAGE = "Login inválido: use só letras, números, \"-\" ou \"_\".";

/**
 * Opções de prolongamento (Art. 4.º-f): múltiplos de slotStepMin até ao que resta de
 * maxExtensionMin, descontando o que a sessão já foi prolongada.
 */
export function extensionOptions(
  slotStepMin: number,
  maxExtensionMin: number,
  alreadyExtendedMin: number = 0,
): number[] {
  const step = Math.max(1, Math.floor(slotStepMin));
  const remaining = Math.max(0, maxExtensionMin - alreadyExtendedMin);
  const options: number[] = [];
  for (let minutes = step; minutes <= remaining; minutes += step) {
    options.push(minutes);
  }
  return options;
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
