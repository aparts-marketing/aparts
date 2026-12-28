import type { CustomerReceiptRecord } from "../types/customerLedgerTypes.ts";
import { getTodayLocalDateKey } from "./customerLedgerEngine.ts";

/**
 * Pure Customer Debt Collections Service.
 *
 * Strictly distinguishes debt collection receipts from immediate checkout sales
 * receipts, draft/failed/reversed entries, and historical reference-only imports.
 * One receipt allocated across multiple bills is ALWAYS counted exactly once.
 */

export type CollectionDatePreset =
  | "today"
  | "yesterday"
  | "last_7_days"
  | "this_month"
  | "last_month"
  | "this_fy"
  | "custom"
  | "all";

export const COLLECTION_DATE_PRESETS: readonly {
  value: CollectionDatePreset;
  label: string;
}[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "this_fy", label: "This Financial Year" },
  { value: "custom", label: "Custom Date Range" },
  { value: "all", label: "All Time" },
];

export type CollectionSortOption =
  "latest" | "oldest" | "highest_amount" | "lowest_amount";

function shiftLocalDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function resolveCollectionDateRange(
  preset: CollectionDatePreset,
  customFrom: string = "",
  customTo: string = "",
  todayKey: string = getTodayLocalDateKey(),
): { fromDate: string | null; toDate: string | null } {
  const [yearStr, monthStr] = todayKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);

  switch (preset) {
    case "today":
      return { fromDate: todayKey, toDate: todayKey };
    case "yesterday": {
      const yKey = shiftLocalDateKey(todayKey, -1);
      return { fromDate: yKey, toDate: yKey };
    }
    case "last_7_days":
      return { fromDate: shiftLocalDateKey(todayKey, -6), toDate: todayKey };
    case "this_month": {
      const from = `${year}-${String(month).padStart(2, "0")}-01`;
      return { fromDate: from, toDate: todayKey };
    }
    case "last_month": {
      const prevYear = month === 1 ? year - 1 : year;
      const prevMonth = month === 1 ? 12 : month - 1;
      const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
      return {
        fromDate: `${prevYear}-${String(prevMonth).padStart(2, "0")}-01`,
        toDate: `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
      };
    }
    case "this_fy": {
      // Indian Financial Year: April 1 to March 31.
      const fyStartYear = month >= 4 ? year : year - 1;
      return {
        fromDate: `${fyStartYear}-04-01`,
        toDate: `${fyStartYear + 1}-03-31`,
      };
    }
    case "custom":
      return {
        fromDate: customFrom.trim() || null,
        toDate: customTo.trim() || null,
      };
    case "all":
    default:
      return { fromDate: null, toDate: null };
  }
}

/**
 * Only valid, posted debt-collection receipts enter Collections totals.
 * Excludes immediate checkout sale receipts, drafts, failed, reversed, and
 * historical reference-only imports.
 */
export function isEligibleDebtCollectionReceipt(
  receipt: CustomerReceiptRecord,
): boolean {
  if (receipt.isHistoricalReference) return false;
  if (receipt.source && receipt.source !== "debt_collection") return false;
  if (receipt.status && receipt.status !== "posted") return false;
  if (!Number.isSafeInteger(receipt.amountPaise) || receipt.amountPaise <= 0) {
    return false;
  }
  return true;
}

export interface CollectionPeriodTotals {
  cashPaise: number;
  upiPaise: number;
  totalPaise: number;
  receiptCount: number;
  uniqueCustomerCount: number;
}

export interface CollectionsSummaryResult {
  today: CollectionPeriodTotals;
  thisMonth: CollectionPeriodTotals;
  period: CollectionPeriodTotals;
  eligibleReceipts: CustomerReceiptRecord[];
}

function summarizeReceipts(
  receipts: readonly CustomerReceiptRecord[],
): CollectionPeriodTotals {
  let cashPaise = 0;
  let upiPaise = 0;
  const customers = new Set<string>();
  const seenIds = new Set<string>();

  for (const r of receipts) {
    if (seenIds.has(r.id)) continue;
    seenIds.add(r.id);
    if (r.method === "Cash") cashPaise += r.amountPaise;
    else upiPaise += r.amountPaise;
    customers.add(r.accountId);
  }

  return {
    cashPaise,
    upiPaise,
    totalPaise: cashPaise + upiPaise,
    receiptCount: seenIds.size,
    uniqueCustomerCount: customers.size,
  };
}

export function getReceiptLocalDateKey(receipt: CustomerReceiptRecord): string {
  return receipt.receivedAt.slice(0, 10);
}

export function computeCollectionsSummary(
  allReceipts: readonly CustomerReceiptRecord[],
  fromDate: string | null,
  toDate: string | null,
  todayKey: string = getTodayLocalDateKey(),
): CollectionsSummaryResult {
  const seenIds = new Set<string>();
  const eligible: CustomerReceiptRecord[] = [];
  for (const r of allReceipts) {
    if (!isEligibleDebtCollectionReceipt(r)) continue;
    if (seenIds.has(r.id)) continue;
    seenIds.add(r.id);
    eligible.push(r);
  }

  const monthPrefix = todayKey.slice(0, 7);
  const todayList = eligible.filter(
    (r) => getReceiptLocalDateKey(r) === todayKey,
  );
  const monthList = eligible.filter((r) =>
    getReceiptLocalDateKey(r).startsWith(monthPrefix),
  );
  const periodList = eligible.filter((r) => {
    const dk = getReceiptLocalDateKey(r);
    if (fromDate && dk < fromDate) return false;
    if (toDate && dk > toDate) return false;
    return true;
  });

  return {
    today: summarizeReceipts(todayList),
    thisMonth: summarizeReceipts(monthList),
    period: summarizeReceipts(periodList),
    eligibleReceipts: periodList,
  };
}
