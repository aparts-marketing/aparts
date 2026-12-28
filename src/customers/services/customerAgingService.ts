import type {
  CustomerDetailsFinancials,
  OutstandingDebtItem,
} from "../types/customerLedgerTypes.ts";
import type { CustomerRecord } from "../types/customerTypes.ts";
import { getCustomerDisplayName } from "../utils/customerFormatters.ts";
import { getTodayLocalDateKey } from "./customerLedgerEngine.ts";

/**
 * Pure Customer Debt Aging Engine.
 *
 * - Calculates age for EVERY individual unsettled debt item (opening balance
 *   remaining, unpaid bills, remaining portions of partially paid bills).
 * - NEVER assigns a customer's entire balance to one bucket based on their oldest bill.
 * - Uses Indian local calendar days with exact non-overlapping buckets:
 *   0–7, 8–30, 31–60, 61–90, and Above 90 days.
 * - Never labels debt "overdue" (no contractual due dates exist).
 */

export type DebtAgeBucketId = "0_7" | "8_30" | "31_60" | "61_90" | "over_90";

export interface DebtAgeBucketDef {
  id: DebtAgeBucketId;
  label: string;
  minDays: number;
  maxDays: number | null;
}

export const DEBT_AGE_BUCKETS: readonly DebtAgeBucketDef[] = [
  { id: "0_7", label: "0–7 Days", minDays: 0, maxDays: 7 },
  { id: "8_30", label: "8–30 Days", minDays: 8, maxDays: 30 },
  { id: "31_60", label: "31–60 Days", minDays: 31, maxDays: 60 },
  { id: "61_90", label: "61–90 Days", minDays: 61, maxDays: 90 },
  { id: "over_90", label: "Above 90 Days", minDays: 91, maxDays: null },
];

export function daysBetweenLocalDates(
  earlierDateKey: string,
  laterDateKey: string,
): number {
  const [ey, em, ed] = earlierDateKey.slice(0, 10).split("-").map(Number);
  const [ly, lm, ld] = laterDateKey.slice(0, 10).split("-").map(Number);
  if (!ey || !em || !ed || !ly || !lm || !ld) return 0;
  const earlierUtc = Date.UTC(ey, em - 1, ed);
  const laterUtc = Date.UTC(ly, lm - 1, ld);
  const diffDays = Math.floor((laterUtc - earlierUtc) / 86_400_000);
  return Math.max(0, diffDays);
}

export function classifyDebtAgeBucket(days: number): DebtAgeBucketId {
  const safeDays = Math.max(0, Math.floor(days));
  if (safeDays <= 7) return "0_7";
  if (safeDays <= 30) return "8_30";
  if (safeDays <= 60) return "31_60";
  if (safeDays <= 90) return "61_90";
  return "over_90";
}

export interface AgedDebtEntry extends OutstandingDebtItem {
  accountId: string;
  customerReference: string;
  customerName: string;
  customerStatus: CustomerRecord["status"];
  daysAge: number;
  bucketId: DebtAgeBucketId;
}

export interface AgedCustomerGroup {
  accountId: string;
  customerReference: string;
  customerName: string;
  customerStatus: CustomerRecord["status"];
  location: string;
  matchingAmountPaise: number;
  fullCustomerOutstandingPaise: number;
  debts: AgedDebtEntry[];
}

export interface DebtAgeBucketSummary {
  id: DebtAgeBucketId;
  label: string;
  totalPaise: number;
  debtCount: number;
  customerCount: number;
  customerGroups: AgedCustomerGroup[];
}

export interface DebtAgingReport {
  asOfDate: string;
  buckets: DebtAgeBucketSummary[];
  totalPaise: number;
  debtCount: number;
}

export function computeDebtAgingReport(
  customers: readonly CustomerRecord[],
  financialsByAccount: ReadonlyMap<string, CustomerDetailsFinancials>,
  todayKey: string = getTodayLocalDateKey(),
): DebtAgingReport {
  const bucketTotals = new Map<DebtAgeBucketId, number>();
  const bucketDebtCounts = new Map<DebtAgeBucketId, number>();
  const bucketGroups = new Map<
    DebtAgeBucketId,
    Map<string, AgedCustomerGroup>
  >();

  for (const b of DEBT_AGE_BUCKETS) {
    bucketTotals.set(b.id, 0);
    bucketDebtCounts.set(b.id, 0);
    bucketGroups.set(b.id, new Map());
  }

  let totalPaise = 0;
  let totalDebtCount = 0;

  for (const customer of customers) {
    const fin = financialsByAccount.get(customer.accountId);
    if (!fin || fin.outstandingItems.length === 0) continue;

    const displayName = getCustomerDisplayName(customer);

    for (const debt of fin.outstandingItems) {
      if (debt.remainingPaise <= 0) continue;
      const daysAge = daysBetweenLocalDates(debt.originalDate, todayKey);
      const bucketId = classifyDebtAgeBucket(daysAge);

      const entry: AgedDebtEntry = {
        ...debt,
        accountId: customer.accountId,
        customerReference: customer.reference,
        customerName: displayName,
        customerStatus: customer.status,
        daysAge,
        bucketId,
      };

      bucketTotals.set(
        bucketId,
        (bucketTotals.get(bucketId) ?? 0) + debt.remainingPaise,
      );
      bucketDebtCounts.set(bucketId, (bucketDebtCounts.get(bucketId) ?? 0) + 1);
      totalPaise += debt.remainingPaise;
      totalDebtCount += 1;

      const groupMap = bucketGroups.get(bucketId)!;
      const existing = groupMap.get(customer.accountId);
      if (existing) {
        existing.matchingAmountPaise += debt.remainingPaise;
        existing.debts.push(entry);
      } else {
        groupMap.set(customer.accountId, {
          accountId: customer.accountId,
          customerReference: customer.reference,
          customerName: displayName,
          customerStatus: customer.status,
          location: customer.location,
          matchingAmountPaise: debt.remainingPaise,
          fullCustomerOutstandingPaise: fin.outstandingPaise,
          debts: [entry],
        });
      }
    }
  }

  const buckets: DebtAgeBucketSummary[] = DEBT_AGE_BUCKETS.map((def) => {
    const groups = Array.from(bucketGroups.get(def.id)!.values()).sort(
      (a, b) =>
        b.matchingAmountPaise - a.matchingAmountPaise ||
        a.customerName.localeCompare(b.customerName),
    );
    return {
      id: def.id,
      label: def.label,
      totalPaise: bucketTotals.get(def.id) ?? 0,
      debtCount: bucketDebtCounts.get(def.id) ?? 0,
      customerCount: groups.length,
      customerGroups: groups,
    };
  });

  return {
    asOfDate: todayKey,
    buckets,
    totalPaise,
    debtCount: totalDebtCount,
  };
}
