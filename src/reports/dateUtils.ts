import type { DatePreset, DateRange } from "./types.ts";

export const SHOP_TIMEZONE = "Asia/Kolkata";

export const DATE_PRESET_LABELS: Record<DatePreset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  last_7_days: "Last 7 Days",
  this_month: "This Month",
  last_month: "Last Month",
  custom: "Custom Range",
};

/** Formats a Date object as local YYYY-MM-DD in Asia/Kolkata. */
export function getLocalDateString(
  date: Date = new Date(),
  timeZone: string = SHOP_TIMEZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function parseYmdUtc(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function formatYmdUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(ymd: string, delta: number): string {
  const dt = parseYmdUtc(ymd);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatYmdUtc(dt);
}

export function diffDaysInclusive(startDate: string, endDate: string): number {
  const start = parseYmdUtc(startDate).getTime();
  const end = parseYmdUtc(endDate).getTime();
  if (end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function resolveDatePreset(
  preset: Exclude<DatePreset, "custom">,
  referenceToday: string,
): DateRange {
  if (preset === "today") {
    return { preset, startDate: referenceToday, endDate: referenceToday };
  }
  if (preset === "yesterday") {
    const y = addDays(referenceToday, -1);
    return { preset, startDate: y, endDate: y };
  }
  if (preset === "last_7_days") {
    return {
      preset,
      startDate: addDays(referenceToday, -6),
      endDate: referenceToday,
    };
  }
  const dt = parseYmdUtc(referenceToday);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth();
  if (preset === "this_month") {
    const first = formatYmdUtc(new Date(Date.UTC(year, month, 1)));
    return { preset, startDate: first, endDate: referenceToday };
  }
  // last_month
  const firstPrev = formatYmdUtc(new Date(Date.UTC(year, month - 1, 1)));
  const lastPrev = formatYmdUtc(new Date(Date.UTC(year, month, 0)));
  return { preset, startDate: firstPrev, endDate: lastPrev };
}

export function getPreviousEquivalentPeriod(range: DateRange): DateRange {
  const days = Math.max(1, diffDaysInclusive(range.startDate, range.endDate));
  const endDate = addDays(range.startDate, -1);
  const startDate = addDays(endDate, -(days - 1));
  return { preset: "custom", startDate, endDate };
}

export function isDateInRange(
  date: string,
  startDate: string,
  endDate: string,
): boolean {
  return date >= startDate && date <= endDate;
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  const result: string[] = [];
  let cursor = startDate;
  let guard = 0;
  while (cursor <= endDate && guard < 400) {
    result.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return result;
}

export function getMonthKey(ymd: string): string {
  return ymd.slice(0, 7);
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatShortDate(ymd: string): string {
  const [, mStr, dStr] = ymd.split("-");
  const m = Number.parseInt(mStr ?? "1", 10);
  const d = Number.parseInt(dStr ?? "1", 10);
  return `${d} ${SHORT_MONTHS[Math.max(0, Math.min(11, m - 1))]}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const m = Number.parseInt(mStr ?? "1", 10);
  return `${SHORT_MONTHS[Math.max(0, Math.min(11, m - 1))]} ${String(yStr ?? "").slice(2)}`;
}

export function formatDateRangeLabel(range: DateRange): string {
  if (range.startDate === range.endDate) {
    return `${formatShortDate(range.startDate)}`;
  }
  return `${formatShortDate(range.startDate)} – ${formatShortDate(range.endDate)}`;
}
