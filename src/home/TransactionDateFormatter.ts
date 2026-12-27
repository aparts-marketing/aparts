import { getKolkataDateKey } from "./salesSummary.ts";

const IST_TIMEZONE = "Asia/Kolkata";

function getISTParts(date: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const byType: Record<string, string> = {};
  for (const part of parts) {
    byType[part.type] = part.value;
  }
  return byType;
}

function formatISTTime(parts: Record<string, string>): string {
  const dayPeriod = (parts.dayPeriod ?? "").toUpperCase();
  return `${parts.hour}:${parts.minute} ${dayPeriod}`;
}

/**
 * Formats a transaction timestamp in Asia/Kolkata timezone:
 * - Today:                "10:45 AM"
 * - Yesterday:            "Yesterday, 04:30 PM"
 * - Older (same year):    "24 Dec, 02:15 PM"
 * - Older (earlier year): "24 Dec 2025, 02:15 PM"
 */
export function formatTransactionTime(
  isoTimestamp: string,
  referenceDate: Date = new Date(),
): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "—";

  const txParts = getISTParts(date);
  const timeText = formatISTTime(txParts);
  const txDayKey = getKolkataDateKey(date);
  const todayKey = getKolkataDateKey(referenceDate);

  if (txDayKey === todayKey) {
    return timeText;
  }

  const yesterday = new Date(referenceDate.getTime() - 24 * 60 * 60 * 1000);
  if (txDayKey === getKolkataDateKey(yesterday)) {
    return `Yesterday, ${timeText}`;
  }

  const refYear = getISTParts(referenceDate).year;
  const dateLabel =
    txParts.year === refYear
      ? `${txParts.day} ${txParts.month}`
      : `${txParts.day} ${txParts.month} ${txParts.year}`;

  return `${dateLabel}, ${timeText}`;
}

/**
 * Formats a full date and time string for the read-only Transaction Details
 * sheet in Asia/Kolkata timezone (e.g. "27 Dec 2026, 10:45 AM").
 */
export function formatTransactionFullDateTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = getISTParts(date);
  return `${parts.day} ${parts.month} ${parts.year}, ${formatISTTime(parts)}`;
}
