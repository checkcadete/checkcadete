import {
  PsReportCategory,
  PsReportStatus,
  PsReservationStatus,
  PsSanctionSeverity,
  PsSanctionType,
} from "../types/playstation.types";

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

export function todayLuanda(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Luanda" }).format(new Date());
}

export const RESERVATION_STATUS_LABEL: Record<PsReservationStatus, string> = {
  RESERVED: "Reservada",
  CHECKED_OUT: "Em curso",
  RETURNED: "Concluída",
  CANCELLED: "Cancelada",
  NO_SHOW: "Falta",
};

export const RESERVATION_STATUS_COLOR: Record<
  PsReservationStatus,
  { bg: string; text: string; border: string }
> = {
  RESERVED: { bg: "bg-blue-500/10", text: "text-blue-600", border: "border-blue-500/30" },
  CHECKED_OUT: { bg: "bg-emerald-500/10", text: "text-emerald-600", border: "border-emerald-500/30" },
  RETURNED: { bg: "bg-gray-500/10", text: "text-gray-500", border: "border-gray-500/30" },
  CANCELLED: { bg: "bg-gray-500/10", text: "text-gray-400", border: "border-gray-500/30" },
  NO_SHOW: { bg: "bg-rose-500/10", text: "text-rose-500", border: "border-rose-500/30" },
};

export const REPORT_CATEGORY_LABEL: Record<PsReportCategory, string> = {
  CONDUCT: "Conduta (Art. 6.º)",
  DAMAGE: "Danos no equipamento (Art. 7.º)",
  RULES: "Incumprimento das regras (Art. 4.º)",
  CONTENT: "Conteúdos impróprios (Art. 6.º)",
  OTHER: "Outro",
};

export const REPORT_STATUS_LABEL: Record<PsReportStatus, string> = {
  OPEN: "Recebida",
  IN_REVIEW: "Em análise",
  RESOLVED: "Resolvida",
  DISMISSED: "Arquivada",
};

export const SANCTION_TYPE_LABEL: Record<PsSanctionType, string> = {
  ACCESS_SUSPENSION: "Suspensão do acesso",
  WARNING: "Admoestação",
  COMPENSATION: "Indemnização por danos",
  OTHER: "Outra medida",
};

export const SANCTION_SEVERITY_LABEL: Record<PsSanctionSeverity, string> = {
  MINOR: "Leve",
  SERIOUS: "Grave",
};

// Dias de funcionamento por extenso (ex.: [1,2,3,4,5] → "Seg, Ter, Qua, Qui, Sex")
export function formatOpenWeekdays(
  days: number[] | undefined,
  t: (text: string) => string = (text) => text,
): string {
  if (!days || days.length === 0) return "—";
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => (WEEKDAY_LABEL[d] ? t(WEEKDAY_LABEL[d]) : d))
    .join(", ");
}

export const WEEKDAY_LABEL: Record<number, string> = {
  1: "Seg",
  2: "Ter",
  3: "Qua",
  4: "Qui",
  5: "Sex",
  6: "Sáb",
  7: "Dom",
};
