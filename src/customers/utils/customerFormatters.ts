import type { CustomerRecord } from "../types/customerTypes.ts";

/**
 * Display formatting helpers for Customer Management.
 * Formats Indian Rupee amounts reusing integer-paise arithmetic cleanly.
 */

export const MASKED_CUSTOMER_AMOUNT = "₹••••";

export function getCustomerDisplayName(
  customer: Pick<CustomerRecord, "customerType" | "shopName" | "customerName">,
): string {
  if (customer.customerType === "wholesale") {
    return (
      customer.shopName.trim() ||
      customer.customerName.trim() ||
      "Unnamed Customer"
    );
  }
  return (
    customer.customerName.trim() ||
    customer.shopName.trim() ||
    "Unnamed Customer"
  );
}

export function getCustomerInitials(displayName: string): string {
  const words = displayName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return "CU";
  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }
  return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
}

const DATE_MONTHS = [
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
 * Formats an ISO timestamp as concise Indian business date (e.g. "15 Dec 2026").
 */
export function formatCustomerDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const day = date.getDate();
  const month = DATE_MONTHS[date.getMonth()] ?? "";
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Formats integer paise in Indian Rupee grouping (en-IN) without floating-point errors.
 * Omits ".00" for exact rupee values and preserves non-zero paise.
 */
export function formatCustomerRupees(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const isNegative = safe < 0;
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const remainder = abs % 100;
  const formattedRupees = rupees.toLocaleString("en-IN");
  const formatted =
    remainder === 0
      ? `₹${formattedRupees}`
      : `₹${formattedRupees}.${String(remainder).padStart(2, "0")}`;
  return isNegative ? `-${formatted}` : formatted;
}
