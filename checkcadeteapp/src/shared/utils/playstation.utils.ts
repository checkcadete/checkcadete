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

/* Datas para a API — igual a checkcadeteadmin/src/lib/playstation/format.ts (toApiDateTime). */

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
