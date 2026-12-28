import type {
  BillPaymentStatus,
  CustomerBillView,
  CustomerDetailsFinancials,
  CustomerLedgerEntry,
  CustomerProductHistoryEntry,
  LedgerDataset,
  LedgerDatePreset,
  LedgerPeriodSummary,
  OutstandingDebtItem,
} from "../types/customerLedgerTypes.ts";
import type { CustomerTransactionFixture } from "../types/customerTypes.ts";

/**
 * Single source of truth financial reconciliation & ledger engine.
 *
 * Accounting formula (integer paise):
 *   Outstanding = Opening Dues
 *               + Posted Net Sales (excludes cancelled & historical ref-only)
 *               - Customer Receipts (each receipt counted exactly once)
 *               - Return Credits
 *               +/- Approved Adjustments
 *
 * Never clamps negative balances to zero — flags needsCreditReview = true instead.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function toLocalDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayLocalDateKey(now: Date = new Date()): string {
  return toLocalDateKey(now);
}

/**
 * Resolves Indian date-range presets (Financial Year = April 1 to March 31).
 */
export function resolveLedgerDateRange(
  preset: LedgerDatePreset,
  customFrom: string,
  customTo: string,
  now: Date = new Date(),
): { fromDate: string | null; toDate: string | null } {
  const y = now.getFullYear();
  const m = now.getMonth(); // 0=Jan..11=Dec
  const todayKey = toLocalDateKey(now);

  switch (preset) {
    case "today":
      return { fromDate: todayKey, toDate: todayKey };
    case "last_7_days": {
      const start = new Date(now.getTime() - 6 * DAY_MS);
      return { fromDate: toLocalDateKey(start), toDate: todayKey };
    }
    case "this_month": {
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0);
      return { fromDate: toLocalDateKey(start), toDate: toLocalDateKey(end) };
    }
    case "last_month": {
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0);
      return { fromDate: toLocalDateKey(start), toDate: toLocalDateKey(end) };
    }
    case "this_fy": {
      // Indian Financial Year: April 1 -> March 31
      const fyStartYear = m >= 3 ? y : y - 1;
      const start = new Date(fyStartYear, 3, 1);
      const end = new Date(fyStartYear + 1, 2, 31);
      return { fromDate: toLocalDateKey(start), toDate: toLocalDateKey(end) };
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

function daysBetween(fromIso: string, now: Date): number {
  const ts = Date.parse(fromIso);
  if (Number.isNaN(ts)) return 0;
  const diff = now.getTime() - ts;
  return Math.max(0, Math.floor(diff / DAY_MS));
}

/**
 * Pure FIFO (oldest-debt-first) receipt allocation simulator used for
 * reconciliation tests and future receipt-posting integration.
 */
export function allocatePaymentOldestFirst(
  debts: ReadonlyArray<{
    targetType: "opening_balance" | "bill";
    targetId: string;
    reference: string;
    date: string;
    remainingPaise: number;
  }>,
  paymentAmountPaise: number,
): {
  allocations: Array<{
    targetType: "opening_balance" | "bill";
    targetId: string;
    reference: string;
    allocatedPaise: number;
    remainingAfterPaise: number;
  }>;
  unallocatedPaise: number;
} {
  let remainingPayment = Math.max(0, Math.round(paymentAmountPaise));
  const sorted = [...debts].sort((a, b) => {
    const ta = Date.parse(a.date) || 0;
    const tb = Date.parse(b.date) || 0;
    if (ta !== tb) return ta - tb;
    if (a.targetType !== b.targetType) {
      return a.targetType === "opening_balance" ? -1 : 1;
    }
    return a.reference.localeCompare(b.reference);
  });

  const allocations = sorted.map((d) => {
    const debtLeft = Math.max(0, Math.round(d.remainingPaise));
    const applied = Math.min(remainingPayment, debtLeft);
    remainingPayment -= applied;
    return {
      targetType: d.targetType,
      targetId: d.targetId,
      reference: d.reference,
      allocatedPaise: applied,
      remainingAfterPaise: debtLeft - applied,
    };
  });

  return {
    allocations,
    unallocatedPaise: remainingPayment,
  };
}

/**
 * Builds the complete, mathematically reconciled financial picture for one customer.
 */
export function computeCustomerDetailsFinancials(
  accountId: string,
  dataset: LedgerDataset,
  now: Date = new Date(),
): CustomerDetailsFinancials {
  const openingBalances = dataset.openingBalances
    .filter((ob) => ob.accountId === accountId)
    .sort((a, b) => a.asOfDate.localeCompare(b.asOfDate));

  const allBills = dataset.bills.filter((b) => b.accountId === accountId);
  const historicalReferenceBills = allBills
    .filter((b) => Boolean(b.isHistoricalReference))
    .sort((a, b) => Date.parse(b.soldAt) - Date.parse(a.soldAt));
  const activeBills = allBills.filter((b) => !b.isHistoricalReference);

  const receipts = dataset.receipts
    .filter((r) => r.accountId === accountId && !r.isHistoricalReference)
    .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));

  const otherCredits = dataset.otherCredits
    .filter((c) => c.accountId === accountId)
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));

  // Track receipt allocations by targetId
  const receivedByTarget = new Map<string, number>();
  const paymentsByBillId = new Map<string, CustomerBillView["payments"]>();

  for (const rcp of receipts) {
    for (const alloc of rcp.allocations) {
      receivedByTarget.set(
        alloc.targetId,
        (receivedByTarget.get(alloc.targetId) ?? 0) + alloc.amountPaise,
      );
      if (alloc.targetType === "bill") {
        const list = paymentsByBillId.get(alloc.targetId) ?? [];
        list.push({
          receiptId: rcp.id,
          receiptReference: rcp.reference,
          receivedAt: rcp.receivedAt,
          method: rcp.method,
          allocatedPaise: alloc.amountPaise,
        });
        paymentsByBillId.set(alloc.targetId, list);
      }
    }
  }

  // Track return credits linked to specific bills & returned product quantities
  const returnCreditByBillId = new Map<string, number>();
  const returnedQtyByBillSku = new Map<string, number>();
  for (const credit of otherCredits) {
    if (credit.kind === "return_credit" && credit.billId) {
      returnCreditByBillId.set(
        credit.billId,
        (returnCreditByBillId.get(credit.billId) ?? 0) + credit.amountPaise,
      );
      for (const rl of credit.returnedLines ?? []) {
        const key = `${credit.billId}::${rl.sku}`;
        returnedQtyByBillSku.set(
          key,
          (returnedQtyByBillSku.get(key) ?? 0) + rl.quantity,
        );
      }
    }
  }

  // Compute Bill Views (excluding historical ref-only bills)
  const bills: CustomerBillView[] = activeBills
    .map((b) => {
      const subtotalPaise = b.lines.reduce(
        (sum, l) => sum + l.quantity * l.unitPricePaise,
        0,
      );
      const totalItemDiscountsPaise = b.lines.reduce(
        (sum, l) => sum + l.itemDiscountPaise,
        0,
      );
      const totalQuantity = b.lines.reduce((sum, l) => sum + l.quantity, 0);
      const amountReceivedPaise =
        b.status === "cancelled" ? 0 : (receivedByTarget.get(b.id) ?? 0);
      const returnCreditPaise =
        b.status === "cancelled" ? 0 : (returnCreditByBillId.get(b.id) ?? 0);
      const remainingBalancePaise =
        b.status === "cancelled"
          ? 0
          : b.netAmountPaise - amountReceivedPaise - returnCreditPaise;

      let paymentStatus: BillPaymentStatus;
      if (b.status === "cancelled") {
        paymentStatus = "cancelled";
      } else if (remainingBalancePaise <= 0) {
        paymentStatus = "paid";
      } else if (amountReceivedPaise > 0 || returnCreditPaise > 0) {
        paymentStatus = "partially_paid";
      } else {
        paymentStatus = "unpaid";
      }

      const payments = (paymentsByBillId.get(b.id) ?? []).sort(
        (a, b2) => Date.parse(a.receivedAt) - Date.parse(b2.receivedAt),
      );

      return {
        ...b,
        itemCount: b.lines.length,
        totalQuantity,
        subtotalPaise,
        totalItemDiscountsPaise,
        amountReceivedPaise,
        returnCreditPaise,
        remainingBalancePaise,
        paymentStatus,
        payments,
      };
    })
    .sort((a, b) => Date.parse(b.soldAt) - Date.parse(a.soldAt));

  // Build deterministic chronological Ledger Entries
  const rawEvents: Array<{
    id: string;
    occurredAt: string;
    orderWeight: number;
    type: CustomerLedgerEntry["type"];
    description: string;
    reference: string;
    dueAddedPaise: number;
    amountReceivedPaise: number;
    otherCreditPaise: number;
    sourceKind: CustomerLedgerEntry["sourceKind"];
    sourceId: string;
  }> = [];

  for (const ob of openingBalances) {
    rawEvents.push({
      id: `led-${ob.id}`,
      occurredAt: `${ob.asOfDate}T00:00:00.000Z`,
      orderWeight: 1,
      type: "opening_balance",
      description: ob.customReference
        ? `Opening Balance (${ob.customReference})`
        : "Opening Balance",
      reference: ob.reference,
      dueAddedPaise: ob.amountPaise,
      amountReceivedPaise: 0,
      otherCreditPaise: 0,
      sourceKind: "opening_balance",
      sourceId: ob.id,
    });
  }

  for (const b of bills) {
    if (b.status === "cancelled") continue;
    rawEvents.push({
      id: `led-${b.id}`,
      occurredAt: b.soldAt,
      orderWeight: 2,
      type: "credit_sale",
      description: `Sale — Bill #${b.billNumber.replace(/^INV-/i, "")}`,
      reference: b.billNumber,
      dueAddedPaise: b.netAmountPaise,
      amountReceivedPaise: 0,
      otherCreditPaise: 0,
      sourceKind: "bill",
      sourceId: b.id,
    });
  }

  for (const rcp of receipts) {
    rawEvents.push({
      id: `led-${rcp.id}`,
      occurredAt: rcp.receivedAt,
      orderWeight: 3,
      type: "payment_received",
      description: `Payment — ${rcp.method}`,
      reference: rcp.reference,
      dueAddedPaise: 0,
      amountReceivedPaise: rcp.amountPaise,
      otherCreditPaise: 0,
      sourceKind: "receipt",
      sourceId: rcp.id,
    });
  }

  for (const credit of otherCredits) {
    if (credit.kind === "return_credit") {
      rawEvents.push({
        id: `led-${credit.id}`,
        occurredAt: credit.occurredAt,
        orderWeight: 4,
        type: "return_credit",
        description: credit.description,
        reference: credit.reference,
        dueAddedPaise: 0,
        amountReceivedPaise: 0,
        otherCreditPaise: credit.amountPaise,
        sourceKind: "other_credit",
        sourceId: credit.id,
      });
    } else {
      rawEvents.push({
        id: `led-${credit.id}`,
        occurredAt: credit.occurredAt,
        orderWeight: 5,
        type: "approved_adjustment",
        description: credit.description,
        reference: credit.reference,
        dueAddedPaise: credit.amountPaise > 0 ? credit.amountPaise : 0,
        amountReceivedPaise: 0,
        otherCreditPaise:
          credit.amountPaise < 0 ? Math.abs(credit.amountPaise) : 0,
        sourceKind: "other_credit",
        sourceId: credit.id,
      });
    }
  }

  rawEvents.sort((a, b) => {
    const ta = Date.parse(a.occurredAt) || 0;
    const tb = Date.parse(b.occurredAt) || 0;
    if (ta !== tb) return ta - tb;
    if (a.orderWeight !== b.orderWeight) return a.orderWeight - b.orderWeight;
    return a.id.localeCompare(b.id);
  });

  let running = 0;
  const ledgerEntries: CustomerLedgerEntry[] = rawEvents.map((ev, index) => {
    running =
      running + ev.dueAddedPaise - ev.amountReceivedPaise - ev.otherCreditPaise;
    return {
      id: ev.id,
      accountId,
      occurredAt: ev.occurredAt,
      sequence: index + 1,
      type: ev.type,
      description: ev.description,
      reference: ev.reference,
      dueAddedPaise: ev.dueAddedPaise,
      amountReceivedPaise: ev.amountReceivedPaise,
      otherCreditPaise: ev.otherCreditPaise,
      runningBalancePaise: running,
      sourceKind: ev.sourceKind,
      sourceId: ev.sourceId,
    };
  });

  // Totals derived strictly from posted events
  const openingDuesPaise = openingBalances.reduce(
    (s, o) => s + o.amountPaise,
    0,
  );
  const postedBills = bills.filter((b) => b.status === "posted");
  const totalSalesPaise = postedBills.reduce((s, b) => s + b.netAmountPaise, 0);
  const totalReceivedPaise = receipts.reduce((s, r) => s + r.amountPaise, 0);
  const totalReturnCreditsPaise = otherCredits
    .filter((c) => c.kind === "return_credit")
    .reduce((s, c) => s + c.amountPaise, 0);
  const totalAdjustmentsPaise = otherCredits
    .filter((c) => c.kind === "approved_adjustment")
    .reduce((s, c) => s + c.amountPaise, 0);

  const outstandingPaise =
    openingDuesPaise +
    totalSalesPaise -
    totalReceivedPaise -
    totalReturnCreditsPaise +
    totalAdjustmentsPaise;

  // Build oldest-first Outstanding Debt Breakdown
  const outstandingItems: OutstandingDebtItem[] = [];
  let remainingOpeningDuePaise = 0;

  for (const ob of openingBalances) {
    const paid = receivedByTarget.get(ob.id) ?? 0;
    const rem = Math.max(0, ob.amountPaise - paid);
    if (rem > 0) {
      remainingOpeningDuePaise += rem;
      outstandingItems.push({
        targetType: "opening_balance",
        targetId: ob.id,
        reference: ob.reference,
        originalDate: `${ob.asOfDate}T00:00:00.000Z`,
        originalAmountPaise: ob.amountPaise,
        amountReceivedPaise: paid,
        remainingPaise: rem,
        daysOutstanding: daysBetween(`${ob.asOfDate}T00:00:00.000Z`, now),
      });
    }
  }

  for (const b of postedBills) {
    if (b.remainingBalancePaise > 0) {
      outstandingItems.push({
        targetType: "bill",
        targetId: b.id,
        reference: b.billNumber,
        originalDate: b.soldAt,
        originalAmountPaise: b.netAmountPaise,
        amountReceivedPaise: b.amountReceivedPaise + b.returnCreditPaise,
        remainingPaise: b.remainingBalancePaise,
        daysOutstanding: daysBetween(b.soldAt, now),
      });
    }
  }

  outstandingItems.sort((a, b) => {
    const ta = Date.parse(a.originalDate) || 0;
    const tb = Date.parse(b.originalDate) || 0;
    if (ta !== tb) return ta - tb;
    if (a.targetType !== b.targetType) {
      return a.targetType === "opening_balance" ? -1 : 1;
    }
    return a.reference.localeCompare(b.reference);
  });

  // Build Customer Product Purchase History (excluding cancelled bills, adjusting net returns)
  const productMap = new Map<string, CustomerProductHistoryEntry>();
  const chronologicalBills = [...postedBills].sort(
    (a, b) => Date.parse(a.soldAt) - Date.parse(b.soldAt),
  );
  for (const b of chronologicalBills) {
    for (const l of b.lines) {
      const returnedQty = returnedQtyByBillSku.get(`${b.id}::${l.sku}`) ?? 0;
      const netQty = Math.max(0, l.quantity - returnedQty);
      let entry = productMap.get(l.sku);
      if (!entry) {
        entry = {
          sku: l.sku,
          productName: l.productName,
          brand: l.brand,
          model: l.model,
          photoIndex: l.photoIndex,
          totalQuantity: 0,
          returnedQuantity: 0,
          netQuantity: 0,
          purchaseCount: 0,
          lastPurchaseAt: b.soldAt,
          lastUnitPricePaise: l.unitPricePaise,
          purchases: [],
        };
        productMap.set(l.sku, entry);
      }
      entry.totalQuantity += l.quantity;
      entry.returnedQuantity += returnedQty;
      entry.netQuantity += netQty;
      entry.purchaseCount += 1;
      entry.lastPurchaseAt = b.soldAt;
      entry.lastUnitPricePaise = l.unitPricePaise;
      entry.purchases.push({
        billId: b.id,
        billNumber: b.billNumber,
        soldAt: b.soldAt,
        quantity: l.quantity,
        returnedQuantity: returnedQty,
        netQuantity: netQty,
        unitPricePaise: l.unitPricePaise,
      });
    }
  }

  const productHistory = Array.from(productMap.values()).sort(
    (a, b) => Date.parse(b.lastPurchaseAt) - Date.parse(a.lastPurchaseAt),
  );

  const lastPurchaseAt = postedBills[0]?.soldAt ?? null;
  const lastPaymentAt = receipts[0]?.receivedAt ?? null;
  const outstandingBillCount = postedBills.filter(
    (b) => b.remainingBalancePaise > 0,
  ).length;
  const oldestOutstandingDate = outstandingItems[0]?.originalDate ?? null;

  return {
    accountId,
    outstandingPaise,
    openingDuesPaise,
    totalSalesPaise,
    totalReceivedPaise,
    totalReturnCreditsPaise,
    totalAdjustmentsPaise,
    lastPurchaseAt,
    lastPaymentAt,
    outstandingBillCount,
    remainingOpeningDuePaise,
    oldestOutstandingDate,
    needsCreditReview: outstandingPaise < 0,
    hasOpeningBalance: openingBalances.length > 0,
    hasPostedTransactions:
      openingBalances.length > 0 ||
      postedBills.length > 0 ||
      receipts.length > 0 ||
      otherCredits.length > 0,
    openingBalances,
    bills,
    historicalReferenceBills,
    receipts,
    otherCredits,
    ledgerEntries,
    outstandingItems,
    productHistory,
  };
}

/**
 * Filters ledger entries by an inclusive YYYY-MM-DD range while preserving
 * the exact running balance and calculating the period opening balance from
 * ALL earlier balance-affecting transactions.
 */
export function filterLedgerByDateRange(
  allEntries: readonly CustomerLedgerEntry[],
  fromDate: string | null,
  toDate: string | null,
): LedgerPeriodSummary {
  let openingBalancePaise = 0;
  let totalDueAddedPaise = 0;
  let totalReceivedPaise = 0;
  let totalOtherCreditsPaise = 0;
  const entries: CustomerLedgerEntry[] = [];

  for (const entry of allEntries) {
    const key = toLocalDateKey(entry.occurredAt);
    if (fromDate && key < fromDate) {
      openingBalancePaise = entry.runningBalancePaise;
      continue;
    }
    if (toDate && key > toDate) {
      continue;
    }
    entries.push(entry);
    totalDueAddedPaise += entry.dueAddedPaise;
    totalReceivedPaise += entry.amountReceivedPaise;
    totalOtherCreditsPaise += entry.otherCreditPaise;
  }

  const closingBalancePaise =
    openingBalancePaise +
    totalDueAddedPaise -
    totalReceivedPaise -
    totalOtherCreditsPaise;

  return {
    openingBalancePaise,
    totalDueAddedPaise,
    totalReceivedPaise,
    totalOtherCreditsPaise,
    closingBalancePaise,
    entries,
  };
}

/**
 * Projects a reconciled LedgerDataset back into CustomerTransactionFixture[]
 * so Phase 14.1's directory cards, summary strip, and table stay 100% reconciled
 * with Customer Details & Ledger down to the exact paise.
 */
export function ledgerDatasetToTransactionFixtures(
  dataset: LedgerDataset,
): CustomerTransactionFixture[] {
  const list: CustomerTransactionFixture[] = [];

  for (const ob of dataset.openingBalances) {
    list.push({
      id: ob.id,
      accountId: ob.accountId,
      kind: "opening_due",
      amountPaise: ob.amountPaise,
      occurredAt: `${ob.asOfDate}T00:00:00.000Z`,
      reference: ob.reference,
    });
  }

  for (const b of dataset.bills) {
    if (b.status === "cancelled" || b.isHistoricalReference) continue;
    list.push({
      id: b.id,
      accountId: b.accountId,
      kind: "sale_credit",
      amountPaise: b.netAmountPaise,
      occurredAt: b.soldAt,
      reference: b.billNumber,
    });
  }

  for (const r of dataset.receipts) {
    if (r.isHistoricalReference) continue;
    list.push({
      id: r.id,
      accountId: r.accountId,
      kind: "receipt",
      amountPaise: r.amountPaise,
      occurredAt: r.receivedAt,
      reference: r.reference,
    });
  }

  for (const c of dataset.otherCredits) {
    if (c.kind === "return_credit") {
      list.push({
        id: c.id,
        accountId: c.accountId,
        kind: "return_credit",
        amountPaise: c.amountPaise,
        occurredAt: c.occurredAt,
        reference: c.reference,
      });
    } else if (c.amountPaise > 0) {
      list.push({
        id: c.id,
        accountId: c.accountId,
        kind: "opening_due",
        amountPaise: c.amountPaise,
        occurredAt: c.occurredAt,
        reference: c.reference,
      });
    } else if (c.amountPaise < 0) {
      list.push({
        id: c.id,
        accountId: c.accountId,
        kind: "return_credit",
        amountPaise: Math.abs(c.amountPaise),
        occurredAt: c.occurredAt,
        reference: c.reference,
      });
    }
  }

  return list;
}
