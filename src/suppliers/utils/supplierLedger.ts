import type {
  DerivedPurchaseBill,
  FrequentSupplierProduct,
  LedgerDatePreset,
  OutstandingBillRow,
  SupplierFinancialSummary,
  SupplierLedgerEntry,
  SupplierLedgerResult,
  SupplierPaymentRecord,
  SupplierPurchaseBill,
} from "../types/supplier.ts";

/**
 * Pure integer-paise financial calculation engine for Supplier Details,
 * Purchase History, Payments, Ledger, and Outstanding Bill Breakdown.
 *
 * Strict accounting rules:
 * - Supplier payable = product subtotal + supplier-payee freight.
 * - External carrier freight is tracked in acquisition cost ONLY (never payable!).
 * - External carrier payments NEVER appear in supplier payments or ledger.
 * - Duplicate payment IDs are ignored safely.
 * - Signed net balance preserves Supplier Credit (never coerced to zero).
 */

function dedupePayments(
  payments: readonly SupplierPaymentRecord[],
): SupplierPaymentRecord[] {
  const seen = new Set<string>();
  const unique: SupplierPaymentRecord[] = [];
  for (const p of payments) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    unique.push(p);
  }
  return unique;
}

export function daysBetweenIsoDates(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const to = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

export function computeDerivedPurchaseBill(
  bill: SupplierPurchaseBill,
  supplierPayments: readonly SupplierPaymentRecord[],
  referenceDate: string = new Date().toISOString().slice(0, 10),
): DerivedPurchaseBill {
  let productSubtotalPaise = 0;
  let totalBilledQty = 0;
  let totalReceivedQty = 0;

  for (const line of bill.lines) {
    const qtyForCost = Math.max(0, Math.trunc(line.receivedQty));
    totalBilledQty += Math.max(0, Math.trunc(line.billedQty));
    totalReceivedQty += qtyForCost;
    productSubtotalPaise +=
      qtyForCost * Math.max(0, Math.round(line.unitCostPaise));
  }

  let supplierFreightPaise = 0;
  let externalFreightPaise = 0;
  for (const fr of bill.freight ?? []) {
    const amt = Math.max(0, Math.round(fr.amountPaise));
    if (fr.payeeKind === "supplier") {
      supplierFreightPaise += amt;
    } else {
      externalFreightPaise += amt;
    }
  }

  const supplierPayablePaise = productSubtotalPaise + supplierFreightPaise;
  const totalAcquisitionCostPaise = supplierPayablePaise + externalFreightPaise;
  const landedUnitCostPaise =
    totalReceivedQty > 0
      ? Math.round(totalAcquisitionCostPaise / totalReceivedQty)
      : null;

  // Deduplicate payments & sum allocations targeting THIS bill ID only.
  const uniquePayments = dedupePayments(
    supplierPayments.filter((p) => p.supplierId === bill.supplierId),
  );
  let paidPaise = 0;
  const linkedPayments: SupplierPaymentRecord[] = [];
  for (const p of uniquePayments) {
    let allocated = 0;
    for (const alloc of p.allocations) {
      if (alloc.purchaseId === bill.id) {
        allocated += Math.max(0, Math.round(alloc.amountPaise));
      }
    }
    if (allocated > 0) {
      paidPaise += allocated;
      linkedPayments.push(p);
    }
  }

  const balanceDuePaise = Math.max(0, supplierPayablePaise - paidPaise);
  const paymentStatus =
    balanceDuePaise === 0 ? "paid" : paidPaise > 0 ? "partial" : "unpaid";

  // Strictly mark overdue ONLY when an explicit dueDate exists and has passed.
  const isOverdue = Boolean(
    bill.dueDate &&
    balanceDuePaise > 0 &&
    referenceDate.slice(0, 10) > bill.dueDate.slice(0, 10),
  );

  return {
    bill,
    itemCount: bill.lines.length,
    totalBilledQty,
    totalReceivedQty,
    productSubtotalPaise,
    supplierFreightPaise,
    externalFreightPaise,
    supplierPayablePaise,
    totalAcquisitionCostPaise,
    landedUnitCostPaise,
    paidPaise,
    balanceDuePaise,
    paymentStatus,
    payments: linkedPayments,
    isOverdue,
  };
}

export function computeSupplierFinancialSummaryFromTransactions(
  supplierId: string,
  allBills: readonly SupplierPurchaseBill[],
  allPayments: readonly SupplierPaymentRecord[],
  referenceDate?: string,
): SupplierFinancialSummary {
  const bills = allBills.filter((b) => b.supplierId === supplierId);
  const payments = dedupePayments(
    allPayments.filter((p) => p.supplierId === supplierId),
  );

  let totalPurchasedPaise = 0;
  let lastPurchaseDate: string | null = null;
  for (const b of bills) {
    const derived = computeDerivedPurchaseBill(b, payments, referenceDate);
    totalPurchasedPaise += derived.supplierPayablePaise;
    if (!lastPurchaseDate || b.billDate > lastPurchaseDate) {
      lastPurchaseDate = b.billDate;
    }
  }

  let totalPaidPaise = 0;
  let lastPaymentDate: string | null = null;
  for (const p of payments) {
    totalPaidPaise += Math.max(0, Math.round(p.amountPaise));
    if (!lastPaymentDate || p.paymentDate > lastPaymentDate) {
      lastPaymentDate = p.paymentDate;
    }
  }

  const netBalancePaise = totalPurchasedPaise - totalPaidPaise;
  const outstandingPaise = Math.max(0, netBalancePaise);
  const creditPaise = Math.max(0, -netBalancePaise);

  const status =
    bills.length === 0 && payments.length === 0
      ? "no_history"
      : netBalancePaise > 0
        ? "outstanding"
        : netBalancePaise < 0
          ? "credit"
          : "paid";

  return {
    supplierId,
    totalPurchasedPaise,
    totalPaidPaise,
    netBalancePaise,
    outstandingPaise,
    creditPaise,
    purchaseCount: bills.length,
    paymentCount: payments.length,
    lastPurchaseDate,
    lastPaymentDate,
    status,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatIsoYmd(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function resolveLedgerDateRange(
  preset: LedgerDatePreset,
  customStart: string = "",
  customEnd: string = "",
  referenceDate: string = new Date().toISOString().slice(0, 10),
): { start: string | null; end: string | null } {
  const ref = new Date(`${referenceDate.slice(0, 10)}T00:00:00Z`);
  switch (preset) {
    case "all":
      return { start: null, end: null };
    case "today": {
      const d = formatIsoYmd(ref);
      return { start: d, end: d };
    }
    case "last_7_days": {
      const start = new Date(ref);
      start.setUTCDate(start.getUTCDate() - 6);
      return { start: formatIsoYmd(start), end: formatIsoYmd(ref) };
    }
    case "this_month": {
      const start = new Date(
        Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 1),
      );
      const end = new Date(
        Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 0),
      );
      return { start: formatIsoYmd(start), end: formatIsoYmd(end) };
    }
    case "last_month": {
      const start = new Date(
        Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - 1, 1),
      );
      const end = new Date(
        Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 0),
      );
      return { start: formatIsoYmd(start), end: formatIsoYmd(end) };
    }
    case "custom":
      return {
        start: customStart.trim() || null,
        end: customEnd.trim() || null,
      };
  }
}

/**
 * Builds deterministic chronological running-balance supplier ledger.
 * For any filtered date range, ALL transactions strictly BEFORE `start`
 * accumulate into `openingBalancePaise` (never reset to zero!).
 */
export function buildSupplierLedger(
  supplierId: string,
  allBills: readonly SupplierPurchaseBill[],
  allPayments: readonly SupplierPaymentRecord[],
  dateRange: { start: string | null; end: string | null } = {
    start: null,
    end: null,
  },
): SupplierLedgerResult {
  const bills = allBills.filter((b) => b.supplierId === supplierId);
  const payments = dedupePayments(
    allPayments.filter((p) => p.supplierId === supplierId),
  );

  interface RawEvent {
    id: string;
    date: string;
    kind: "purchase" | "payment";
    description: string;
    reference: string;
    dueAddedPaise: number;
    dueReducedPaise: number;
    sourceId: string;
  }

  const events: RawEvent[] = [];

  for (const bill of bills) {
    const derived = computeDerivedPurchaseBill(bill, payments);
    const freightNote =
      derived.supplierFreightPaise > 0 ? " (incl. freight)" : "";
    events.push({
      id: `led-p-${bill.id}`,
      date: bill.billDate,
      kind: "purchase",
      description: `Purchase — Bill #${bill.billRef}${freightNote}`,
      reference: bill.billRef,
      dueAddedPaise: derived.supplierPayablePaise,
      dueReducedPaise: 0,
      sourceId: bill.id,
    });
  }

  for (const payment of payments) {
    events.push({
      id: `led-pay-${payment.id}`,
      date: payment.paymentDate,
      kind: "payment",
      description: `Payment — ${payment.method}`,
      reference: payment.reference,
      dueAddedPaise: 0,
      dueReducedPaise: Math.max(0, Math.round(payment.amountPaise)),
      sourceId: payment.id,
    });
  }

  // Deterministic chronological ordering: date -> purchases before payments -> stable ID.
  events.sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    if (a.kind !== b.kind) return a.kind === "purchase" ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  let running = 0;
  let openingBalancePaise = 0;
  let periodDueAddedPaise = 0;
  let periodPaidPaise = 0;
  const entries: SupplierLedgerEntry[] = [];

  for (const ev of events) {
    const beforeStart = dateRange.start !== null && ev.date < dateRange.start;
    const afterEnd = dateRange.end !== null && ev.date > dateRange.end;

    if (beforeStart) {
      running += ev.dueAddedPaise - ev.dueReducedPaise;
      openingBalancePaise = running;
      continue;
    }

    if (afterEnd) {
      continue;
    }

    running += ev.dueAddedPaise - ev.dueReducedPaise;
    periodDueAddedPaise += ev.dueAddedPaise;
    periodPaidPaise += ev.dueReducedPaise;

    entries.push({
      ...ev,
      runningBalancePaise: running,
    });
  }

  return {
    openingBalancePaise,
    closingBalancePaise: running,
    periodDueAddedPaise,
    periodPaidPaise,
    entries,
    dateRange,
  };
}

export function getOutstandingBillsBreakdown(
  supplierId: string,
  allBills: readonly SupplierPurchaseBill[],
  allPayments: readonly SupplierPaymentRecord[],
  referenceDate: string = new Date().toISOString().slice(0, 10),
): OutstandingBillRow[] {
  const rows: OutstandingBillRow[] = [];
  for (const bill of allBills) {
    if (bill.supplierId !== supplierId) continue;
    const derived = computeDerivedPurchaseBill(
      bill,
      allPayments,
      referenceDate,
    );
    if (derived.balanceDuePaise > 0) {
      rows.push({
        derived,
        daysOutstanding: daysBetweenIsoDates(bill.billDate, referenceDate),
        isOverdue: derived.isOverdue,
      });
    }
  }
  // Oldest outstanding bills first
  return rows.sort((a, b) => {
    const byDate = a.derived.bill.billDate.localeCompare(
      b.derived.bill.billDate,
    );
    if (byDate !== 0) return byDate;
    return a.derived.bill.id.localeCompare(b.derived.bill.id);
  });
}

export function getFrequentlyPurchasedProducts(
  supplierId: string,
  allBills: readonly SupplierPurchaseBill[],
  limit: number = 5,
): FrequentSupplierProduct[] {
  const bySku = new Map<string, FrequentSupplierProduct>();
  const sortedBills = [...allBills]
    .filter((b) => b.supplierId === supplierId)
    .sort((a, b) => a.billDate.localeCompare(b.billDate));

  for (const bill of sortedBills) {
    for (const line of bill.lines) {
      const key = line.sku.toUpperCase();
      const existing = bySku.get(key);
      if (existing) {
        existing.billCount += 1;
        existing.totalQty += line.receivedQty;
        existing.lastPurchasedDate = bill.billDate;
        existing.lastUnitCostPaise = line.unitCostPaise;
      } else {
        bySku.set(key, {
          sku: line.sku,
          name: line.name,
          photoIndex: line.photoIndex,
          billCount: 1,
          totalQty: line.receivedQty,
          lastPurchasedDate: bill.billDate,
          lastUnitCostPaise: line.unitCostPaise,
        });
      }
    }
  }

  return [...bySku.values()]
    .sort((a, b) => {
      if (b.billCount !== a.billCount) return b.billCount - a.billCount;
      if (b.totalQty !== a.totalQty) return b.totalQty - a.totalQty;
      return b.lastPurchasedDate.localeCompare(a.lastPurchasedDate);
    })
    .slice(0, limit);
}
