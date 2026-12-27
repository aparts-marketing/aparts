import { formatINRPaise, MASKED_AMOUNT } from "./CurrencyFormatter.ts";

export { formatINRPaise, MASKED_AMOUNT };

const IST_TIMEZONE = "Asia/Kolkata";

export type TransactionKind = "sale" | "purchase" | "debt_collection";
export type SaleStatus = "completed" | "draft" | "cancelled";
export type SaleType = "retail" | "wholesale";

export interface SalePaymentRecord {
  id: string;
  method: "cash" | "upi";
  /** Amount in integer paise. */
  amountPaise: number;
  /** False when the payment settles an earlier bill's credit balance. */
  againstCurrentSale: boolean;
}

export interface SummaryTransactionRecord {
  id: string;
  kind: TransactionKind;
  status: SaleStatus;
  /** Both retail and wholesale completed sales are included in Today's Summary. */
  saleType?: SaleType;
  /** ISO 8601 timestamp when the bill/transaction occurred. */
  occurredAt: string;
  /** Final bill total in integer paise after discounts and round-off. */
  totalPaise: number;
  /** Cash received at checkout against this sale in integer paise. */
  cashReceivedPaise?: number;
  /** UPI received at checkout against this sale in integer paise. */
  upiReceivedPaise?: number;
  /** Optional itemized checkout payment entries (deduplicated by payment id). */
  payments?: readonly SalePaymentRecord[];
}

export interface TodaySalesSummaryData {
  /** YYYY-MM-DD date key in Asia/Kolkata timezone. */
  dateKey: string;
  totalSalesPaise: number;
  billCount: number;
  cashPaise: number;
  upiPaise: number;
  creditPaise: number;
}

/** Alias preserved for readability and compatibility. */
export type TodaySalesSummary = TodaySalesSummaryData;

function toNonNegativeIntegerPaise(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.round(value);
}

/**
 * Returns the calendar date key (YYYY-MM-DD) in Asia/Kolkata timezone.
 */
export function getKolkataDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

/**
 * Calculates Today's Sales Summary strictly in integer paise using
 * Asia/Kolkata timezone:
 * - Includes only completed "sale" records (both retail and wholesale) dated today (IST).
 * - Excludes drafts, cancellations, purchases/supplier payments, and older due collections.
 * - Deduplicates bills and payment entries by id so nothing is counted twice.
 * - Computes credit as unpaid checkout balance (total - cash - upi), never below 0.
 * - Guarantees Total Sales = Cash + UPI + Credit when received <= total.
 */
export function calculateTodaySalesSummary(
  records: readonly SummaryTransactionRecord[],
  referenceDate: Date = new Date(),
): TodaySalesSummaryData {
  const todayKey = getKolkataDateKey(referenceDate);
  const seenRecordIds = new Set<string>();
  const seenPaymentIds = new Set<string>();

  let totalSalesPaise = 0;
  let billCount = 0;
  let cashPaise = 0;
  let upiPaise = 0;
  let creditPaise = 0;

  for (const record of records) {
    if (seenRecordIds.has(record.id)) continue;
    seenRecordIds.add(record.id);

    if (record.kind !== "sale" || record.status !== "completed") continue;

    const recordDate = new Date(record.occurredAt);
    if (Number.isNaN(recordDate.getTime())) continue;
    if (getKolkataDateKey(recordDate) !== todayKey) continue;

    const total = toNonNegativeIntegerPaise(record.totalPaise);
    let saleCash = 0;
    let saleUpi = 0;

    if (record.payments && record.payments.length > 0) {
      for (const payment of record.payments) {
        if (!payment.againstCurrentSale) continue;
        if (seenPaymentIds.has(payment.id)) continue;
        seenPaymentIds.add(payment.id);

        const amt = toNonNegativeIntegerPaise(payment.amountPaise);
        if (payment.method === "cash") saleCash += amt;
        if (payment.method === "upi") saleUpi += amt;
      }
    } else {
      saleCash = toNonNegativeIntegerPaise(record.cashReceivedPaise);
      saleUpi = toNonNegativeIntegerPaise(record.upiReceivedPaise);
    }

    const cappedCash = Math.min(saleCash, total);
    const cappedUpi = Math.min(saleUpi, Math.max(0, total - cappedCash));
    const saleCredit = Math.max(0, total - cappedCash - cappedUpi);

    billCount += 1;
    totalSalesPaise += total;
    cashPaise += cappedCash;
    upiPaise += cappedUpi;
    creditPaise += saleCredit;
  }

  return {
    dateKey: todayKey,
    totalSalesPaise,
    billCount,
    cashPaise,
    upiPaise,
    creditPaise,
  };
}
