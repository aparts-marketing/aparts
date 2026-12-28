import type {
  CustomerDetailsFinancials,
  CustomerReceiptAllocation,
  CustomerReceiptRecord,
  OutstandingDebtItem,
} from "../types/customerLedgerTypes.ts";
import {
  allocatePaymentOldestFirst,
  getTodayLocalDateKey,
} from "./customerLedgerEngine.ts";

/**
 * Pure payment validation & allocation calculation service.
 *
 * - Keeps all monetary math strictly in integer INR paise.
 * - Rejects zero, negative, invalid, >2-decimal, and overpayment amounts.
 * - Never allocates to paid, cancelled, historical ref-only, or post-dated debts.
 * - Never silently modifies entered amounts or auto-distributes unallocated manual amounts.
 */

export type AllocationMode = "oldest_first" | "select_bills";

export interface AllocationPreviewRow {
  targetType: "opening_balance" | "bill";
  targetId: string;
  reference: string;
  originalDate: string;
  previousDuePaise: number;
  payingNowPaise: number;
  remainingAfterPaise: number;
  fullySettled: boolean;
}

export interface AmountParseResult {
  valid: boolean;
  paise: number;
  error?: string;
}

export function parsePaymentAmountToPaise(raw: string): AmountParseResult {
  const trimmed = raw.trim().replace(/,/g, "");
  if (!trimmed) {
    return { valid: false, paise: 0, error: "Enter the amount received." };
  }
  if (trimmed.startsWith("-")) {
    return {
      valid: false,
      paise: 0,
      error: "Payment amount cannot be negative.",
    };
  }
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(trimmed)) {
    return {
      valid: false,
      paise: 0,
      error: "Enter a valid amount with up to two decimal places.",
    };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) {
    return {
      valid: false,
      paise: 0,
      error: "Payment amount must be greater than zero.",
    };
  }
  return { valid: true, paise: Math.round(num * 100) };
}

/**
 * Returns unsettled debt items eligible for a payment made on `paymentDate`.
 * Excludes any debt whose original date is strictly AFTER `paymentDate`.
 */
export function getEligibleDebtsForDate(
  financials: CustomerDetailsFinancials,
  paymentDate: string,
): OutstandingDebtItem[] {
  const dateKey = paymentDate.trim();
  return financials.outstandingItems.filter((item) => {
    if (item.remainingPaise <= 0) return false;
    if (dateKey && item.originalDate.slice(0, 10) > dateKey) {
      return false;
    }
    return true;
  });
}

/**
 * Computes oldest-debt-first automatic allocation preview.
 */
export function buildAutoAllocationPreview(
  eligibleDebts: readonly OutstandingDebtItem[],
  amountPaise: number,
): {
  rows: AllocationPreviewRow[];
  allocations: CustomerReceiptAllocation[];
  allocatedPaise: number;
  unallocatedPaise: number;
} {
  const plan = allocatePaymentOldestFirst(
    eligibleDebts.map((d) => ({
      targetType: d.targetType,
      targetId: d.targetId,
      reference: d.reference,
      date: d.originalDate,
      remainingPaise: d.remainingPaise,
    })),
    amountPaise,
  );

  const byId = new Map(eligibleDebts.map((d) => [d.targetId, d]));
  const rows: AllocationPreviewRow[] = plan.allocations
    .filter((a) => a.allocatedPaise > 0)
    .map((a) => {
      const debt = byId.get(a.targetId)!;
      return {
        targetType: a.targetType,
        targetId: a.targetId,
        reference: a.reference,
        originalDate: debt.originalDate,
        previousDuePaise: debt.remainingPaise,
        payingNowPaise: a.allocatedPaise,
        remainingAfterPaise: a.remainingAfterPaise,
        fullySettled: a.remainingAfterPaise === 0,
      };
    });

  const allocations: CustomerReceiptAllocation[] = rows.map((r) => ({
    targetType: r.targetType,
    targetId: r.targetId,
    targetReference: r.reference,
    amountPaise: r.payingNowPaise,
  }));

  const allocatedPaise = allocations.reduce((s, a) => s + a.amountPaise, 0);

  return {
    rows,
    allocations,
    allocatedPaise,
    unallocatedPaise: Math.max(0, amountPaise - allocatedPaise),
  };
}

/**
 * Distributes an amount across user-selected debt IDs in oldest-first order.
 */
export function distributeAcrossSelectedDebts(
  eligibleDebts: readonly OutstandingDebtItem[],
  selectedIds: ReadonlySet<string>,
  amountPaise: number,
): Record<string, string> {
  const selected = eligibleDebts.filter((d) => selectedIds.has(d.targetId));
  const plan = allocatePaymentOldestFirst(
    selected.map((d) => ({
      targetType: d.targetType,
      targetId: d.targetId,
      reference: d.reference,
      date: d.originalDate,
      remainingPaise: d.remainingPaise,
    })),
    amountPaise,
  );
  const result: Record<string, string> = {};
  for (const a of plan.allocations) {
    if (a.allocatedPaise > 0) {
      const r = a.allocatedPaise / 100;
      result[a.targetId] =
        a.allocatedPaise % 100 === 0 ? String(r) : r.toFixed(2);
    }
  }
  return result;
}

/**
 * Validates manual ("Select Bills") allocations strictly.
 * Requires exact allocation sum == amountPaise, no negatives, no debt overrun.
 */
export function buildManualAllocationPreview(
  eligibleDebts: readonly OutstandingDebtItem[],
  selectedIds: ReadonlySet<string>,
  manualAmountStrings: Readonly<Record<string, string>>,
  totalPaymentPaise: number,
): {
  valid: boolean;
  error?: string;
  rows: AllocationPreviewRow[];
  allocations: CustomerReceiptAllocation[];
  allocatedPaise: number;
  unallocatedPaise: number;
} {
  const rows: AllocationPreviewRow[] = [];
  let allocatedPaise = 0;

  for (const debt of eligibleDebts) {
    if (!selectedIds.has(debt.targetId)) continue;
    const raw = (manualAmountStrings[debt.targetId] ?? "").trim();
    if (!raw) continue;
    const parsed = parsePaymentAmountToPaise(raw);
    if (!parsed.valid) {
      return {
        valid: false,
        error: `${debt.reference}: ${parsed.error}`,
        rows: [],
        allocations: [],
        allocatedPaise: 0,
        unallocatedPaise: totalPaymentPaise,
      };
    }
    if (parsed.paise > debt.remainingPaise) {
      return {
        valid: false,
        error: `${debt.reference}: Allocation exceeds remaining due.`,
        rows: [],
        allocations: [],
        allocatedPaise: 0,
        unallocatedPaise: totalPaymentPaise,
      };
    }
    allocatedPaise += parsed.paise;
    const remainingAfterPaise = debt.remainingPaise - parsed.paise;
    rows.push({
      targetType: debt.targetType,
      targetId: debt.targetId,
      reference: debt.reference,
      originalDate: debt.originalDate,
      previousDuePaise: debt.remainingPaise,
      payingNowPaise: parsed.paise,
      remainingAfterPaise,
      fullySettled: remainingAfterPaise === 0,
    });
  }

  const unallocatedPaise = totalPaymentPaise - allocatedPaise;
  if (allocatedPaise !== totalPaymentPaise) {
    return {
      valid: false,
      error:
        unallocatedPaise > 0
          ? "Allocate the full payment amount before continuing."
          : "Allocated total cannot exceed the payment amount.",
      rows,
      allocations: rows.map((r) => ({
        targetType: r.targetType,
        targetId: r.targetId,
        targetReference: r.reference,
        amountPaise: r.payingNowPaise,
      })),
      allocatedPaise,
      unallocatedPaise,
    };
  }

  return {
    valid: true,
    rows,
    allocations: rows.map((r) => ({
      targetType: r.targetType,
      targetId: r.targetId,
      targetReference: r.reference,
      amountPaise: r.payingNowPaise,
    })),
    allocatedPaise,
    unallocatedPaise: 0,
  };
}

/**
 * Checks whether a non-empty UPI transaction reference was already recorded.
 */
export function hasDuplicateUpiReference(
  receipts: readonly CustomerReceiptRecord[],
  transactionReference: string,
): boolean {
  const normalized = transactionReference.trim().toLowerCase();
  if (!normalized) return false;
  return receipts.some(
    (r) =>
      r.method === "UPI" &&
      (r.transactionReference ?? "").trim().toLowerCase() === normalized,
  );
}

/**
 * Validates payment date (YYYY-MM-DD, never in the future).
 */
export function validatePaymentDate(
  paymentDate: string,
  todayKey: string = getTodayLocalDateKey(),
): string | undefined {
  const trimmed = paymentDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return "Select a valid payment date.";
  }
  const parsed = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return "Select a valid payment date.";
  }
  if (trimmed > todayKey) {
    return "Payment date cannot be in the future.";
  }
  return undefined;
}
