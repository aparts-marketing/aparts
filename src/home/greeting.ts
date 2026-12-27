const IST_TIMEZONE = "Asia/Kolkata";

/**
 * Returns the current hour (0–23) in Asia/Kolkata timezone.
 */
export function getKolkataHour(date: Date = new Date()): number {
  const raw = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "numeric",
    hour12: false,
  }).format(date);
  const hour = Number.parseInt(raw, 10);
  // Some ICU implementations format midnight as "24" when hour12 is false.
  return hour === 24 ? 0 : hour;
}

/**
 * Computes the time-of-day greeting in Asia/Kolkata timezone:
 * - Morning:   05:00 to 11:59
 * - Afternoon: 12:00 to 16:59
 * - Evening:   17:00 to 04:59
 */
export function getKolkataGreeting(
  ownerName = "Owner",
  date: Date = new Date(),
): string {
  const hour = getKolkataHour(date);
  if (hour >= 5 && hour < 12) return `Good Morning, ${ownerName}`;
  if (hour >= 12 && hour < 17) return `Good Afternoon, ${ownerName}`;
  return `Good Evening, ${ownerName}`;
}

/**
 * Formats a date in English using Asia/Kolkata timezone,
 * e.g. "Monday, 28 December 2026".
 */
export function formatKolkataDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatToParts(date);

  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${byType.weekday}, ${byType.day} ${byType.month} ${byType.year}`;
}
