import type { ReportRange } from "./types";

export type ReportPeriod =
  | "today"
  | "yesterday"
  | "last7days"
  | "last30days"
  | "thisWeek"
  | "lastWeek"
  | "thisMonth"
  | "lastMonth"
  | "thisQuarter"
  | "lastQuarter"
  | "thisSemester"
  | "thisYear";

export function resolveReportRange(
  period: ReportPeriod,
  now: number,
): { start: number; end: number } {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayMs = 86400000;

  const todayStart = startOfDay(new Date(now));
  const todayEnd = todayStart + dayMs - 1;

  switch (period) {
    case "today":
      return { start: todayStart, end: todayEnd };
    case "yesterday":
      return { start: todayStart - dayMs, end: todayStart - 1 };
    case "last7days":
      return { start: todayStart - dayMs * 6, end: todayEnd };
    case "last30days":
      return { start: todayStart - dayMs * 29, end: todayEnd };
    case "thisWeek": {
      const dow = new Date(todayStart).getDay();
      const start = todayStart - dow * dayMs;
      return { start, end: todayEnd };
    }
    case "lastWeek": {
      const dow = new Date(todayStart).getDay();
      const thisWeekStart = todayStart - dow * dayMs;
      return { start: thisWeekStart - dayMs * 7, end: thisWeekStart - 1 };
    }
    case "thisMonth": {
      const d = new Date(todayStart);
      return { start: startOfDay(new Date(d.getFullYear(), d.getMonth(), 1)), end: todayEnd };
    }
    case "lastMonth": {
      const d = new Date(todayStart);
      const thisMonthStart = startOfDay(new Date(d.getFullYear(), d.getMonth(), 1));
      const lastMonthStart = startOfDay(new Date(d.getFullYear(), d.getMonth() - 1, 1));
      return { start: lastMonthStart, end: thisMonthStart - 1 };
    }
    case "thisQuarter": {
      const d = new Date(todayStart);
      const quarter = Math.floor(d.getMonth() / 3);
      return {
        start: startOfDay(new Date(d.getFullYear(), quarter * 3, 1)),
        end: todayEnd,
      };
    }
    case "lastQuarter": {
      const d = new Date(todayStart);
      const quarter = Math.floor(d.getMonth() / 3);
      const thisQuarterStart = startOfDay(new Date(d.getFullYear(), quarter * 3, 1));
      const lastQuarterStart = startOfDay(new Date(d.getFullYear(), (quarter - 1) * 3, 1));
      return { start: lastQuarterStart, end: thisQuarterStart - 1 };
    }
    case "thisSemester": {
      const d = new Date(todayStart);
      const semesterStart = d.getMonth() < 6 ? 0 : 6;
      return {
        start: startOfDay(new Date(d.getFullYear(), semesterStart, 1)),
        end: todayEnd,
      };
    }
    case "thisYear":
      return {
        start: startOfDay(new Date(new Date(todayStart).getFullYear(), 0, 1)),
        end: todayEnd,
      };
    default:
      return { start: todayStart - dayMs * 29, end: todayEnd };
  }
}

/** O período escolhido no painel, já em datas ISO para os endpoints /reports. */
export function toReportRange(period: ReportPeriod, now: number): ReportRange {
  const { start, end } = resolveReportRange(period, now);
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}
