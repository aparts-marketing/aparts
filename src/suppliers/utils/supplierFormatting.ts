import { formatINRPaise, MASKED_AMOUNT } from "../../home/CurrencyFormatter.ts";

const MONTH_NAMES = [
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
] as const;

/**
 * Computes compact 1–2 letter business initials for supplier avatars.
 */
export function getSupplierInitials(businessName: string): string {
  const words = businessName
    .trim()
    .split(/\s+/)
    .filter((w) => /[a-zA-Z0-9]/.test(w));
  if (words.length === 0) return "SP";
  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

/**
 * Formats an ISO date (`YYYY-MM-DD` or full ISO string) as `15 Dec 2026`.
 */
export function formatSupplierDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return "—";
  const year = match[1]!;
  const monthIdx = Number.parseInt(match[2]!, 10) - 1;
  const day = Number.parseInt(match[3]!, 10);
  const monthName = MONTH_NAMES[monthIdx];
  if (!monthName || Number.isNaN(day)) return "—";
  return `${day} ${monthName} ${year}`;
}

/**
 * Formats supplier INR paise amount while respecting visual financial privacy.
 */
export function formatSupplierAmount(
  paise: number,
  amountsHidden: boolean,
): string {
  if (amountsHidden) return MASKED_AMOUNT;
  return formatINRPaise(paise);
}

/**
 * Deterministic calm avatar tint chosen strictly from approved Navy / Teal / Neutral tokens.
 */
export function getSupplierAvatarToneClass(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const tones = [
    "bg-brand-primary-soft text-fg-brand border-brand-primary-border",
    "bg-secondary-soft text-secondary border-secondary-border",
    "bg-info-soft text-info-text border-info-border",
    "bg-neutral-soft text-neutral-text border-neutral-border",
  ] as const;
  return tones[Math.abs(hash) % tones.length]!;
}
