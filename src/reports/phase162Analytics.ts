import { diffDaysInclusive, isDateInRange } from "./dateUtils.ts";
import type { ReportsSummary } from "./analytics.ts";
import type {
  DateRange,
  ReportDamagedStockRecord,
  ReportInventorySnapshotItem,
  ReportProductCatalogItem,
  ReportsDataset,
  ReportStockAdjustment,
} from "./types.ts";

/* =========================== AGING HELPERS =========================== */
export type AgingBucketKey = "0_30" | "31_60" | "61_90" | "90_plus" | "unknown";

export interface AgingBuckets {
  "0_30": number;
  "31_60": number;
  "61_90": number;
  "90_plus": number;
  unknown: number;
}

export const AGING_BUCKET_LABELS: Record<AgingBucketKey, string> = {
  "0_30": "0–30 days",
  "31_60": "31–60 days",
  "61_90": "61–90 days",
  "90_plus": "Above 90 days",
  unknown: "Unknown age",
};

function emptyBuckets(): AgingBuckets {
  return { "0_30": 0, "31_60": 0, "61_90": 0, "90_plus": 0, unknown: 0 };
}

function classifyAge(
  debtDate: string | null,
  asOfDate: string,
): AgingBucketKey {
  if (!debtDate) return "unknown";
  const ageDays = Math.max(0, diffDaysInclusive(debtDate, asOfDate) - 1);
  if (ageDays <= 30) return "0_30";
  if (ageDays <= 60) return "31_60";
  if (ageDays <= 90) return "61_90";
  return "90_plus";
}

interface DebtItem {
  id: string;
  label: string;
  date: string | null;
  remainingPaise: number;
}

/**
 * Applies credits/payments FIFO against oldest dated debts first (unknown age treated as oldest).
 * Any excess credit remains explicit as negative credit — never coerced to 0!
 */
function settlePartyFifo(
  debts: readonly DebtItem[],
  paymentsTotalPaise: number,
): {
  unpaidDebts: DebtItem[];
  unappliedCreditPaise: number;
  netBalancePaise: number;
} {
  const ordered = debts.slice().sort((a, b) => {
    if (a.date === null && b.date !== null) return -1;
    if (a.date !== null && b.date === null) return 1;
    if (a.date === null && b.date === null) return a.id.localeCompare(b.id);
    return a.date!.localeCompare(b.date!);
  });

  let remainingPayment = paymentsTotalPaise;
  const unpaidDebts: DebtItem[] = [];

  for (const debt of ordered) {
    if (debt.remainingPaise <= 0) {
      remainingPayment += Math.abs(debt.remainingPaise);
      continue;
    }
    if (remainingPayment >= debt.remainingPaise) {
      remainingPayment -= debt.remainingPaise;
    } else {
      unpaidDebts.push({
        ...debt,
        remainingPaise: debt.remainingPaise - remainingPayment,
      });
      remainingPayment = 0;
    }
  }

  const totalUnpaid = unpaidDebts.reduce((s, d) => s + d.remainingPaise, 0);
  const netBalancePaise = totalUnpaid - remainingPayment;
  return {
    unpaidDebts,
    unappliedCreditPaise: remainingPayment,
    netBalancePaise,
  };
}

/* =========================== 1. INVENTORY REPORT =========================== */
export interface CategoryStockRow {
  category: ReportProductCatalogItem["category"];
  activeCount: number;
  countedQty: number;
  manualCount: number;
  purchaseCostValuationPaise: number;
  potentialRetailValuePaise: number;
}

export interface InventoryReportResult {
  totalActiveProducts: number;
  countedProductsCount: number;
  manualProductsCount: number;
  lowStockItems: ReportInventorySnapshotItem[];
  outOfStockItems: ReportInventorySnapshotItem[];
  negativeStockItems: ReportInventorySnapshotItem[];
  unconfiguredItems: ReportInventorySnapshotItem[];
  slowMovingItems: ReportInventorySnapshotItem[];
  /** Only positive counted qty with known avgCostPaise */
  purchaseCostValuationPaise: number;
  /** Only positive counted qty with known retailPricePaise */
  potentialRetailValuePaise: number;
  /** Only positive counted qty with known wholesalePricePaise */
  potentialWholesaleValuePaise: number;
  costExcludedCount: number;
  retailExcludedCount: number;
  wholesaleExcludedCount: number;
  hasIncompleteValuationCoverage: boolean;
  categoryRows: CategoryStockRow[];
  adjustmentsInRange: ReportStockAdjustment[];
  allItems: ReportInventorySnapshotItem[];
}

export function computeInventoryReport(
  dataset: ReportsDataset,
  summary: ReportsSummary,
): InventoryReportResult {
  const active = (dataset.inventorySnapshot ?? []).filter((i) => !i.archived);
  const slowSkus = new Set(summary.slowMovingProducts.map((p) => p.sku));

  const lowStockItems: ReportInventorySnapshotItem[] = [];
  const outOfStockItems: ReportInventorySnapshotItem[] = [];
  const negativeStockItems: ReportInventorySnapshotItem[] = [];
  const unconfiguredItems: ReportInventorySnapshotItem[] = [];
  const slowMovingItems: ReportInventorySnapshotItem[] = [];

  let countedProductsCount = 0;
  let manualProductsCount = 0;
  let purchaseCostValuationPaise = 0;
  let potentialRetailValuePaise = 0;
  let potentialWholesaleValuePaise = 0;
  let costExcludedCount = 0;
  let retailExcludedCount = 0;
  let wholesaleExcludedCount = 0;

  const catMap = new Map<
    ReportProductCatalogItem["category"],
    CategoryStockRow
  >();

  for (const item of active) {
    const catRow = catMap.get(item.category) ?? {
      category: item.category,
      activeCount: 0,
      countedQty: 0,
      manualCount: 0,
      purchaseCostValuationPaise: 0,
      potentialRetailValuePaise: 0,
    };
    catRow.activeCount += 1;

    if (slowSkus.has(item.sku)) {
      slowMovingItems.push(item);
    }

    if (item.trackingMode === "manual") {
      manualProductsCount += 1;
      catRow.manualCount += 1;
      // Never invent numeric quantities for manual stock products!
      costExcludedCount += 1;
      retailExcludedCount += 1;
      wholesaleExcludedCount += 1;

      if (item.manualLevel === null) unconfiguredItems.push(item);
      else if (item.manualLevel === "Out of Stock") outOfStockItems.push(item);
      else if (item.manualLevel === "Low" || item.manualLevel === "Very Low") {
        lowStockItems.push(item);
      }
      catMap.set(item.category, catRow);
      continue;
    }

    // Counted mode
    countedProductsCount += 1;
    if (item.qty === null) {
      unconfiguredItems.push(item);
      costExcludedCount += 1;
      retailExcludedCount += 1;
      wholesaleExcludedCount += 1;
      catMap.set(item.category, catRow);
      continue;
    }

    const qty = Math.trunc(item.qty);
    catRow.countedQty += qty;

    if (qty < 0) {
      negativeStockItems.push(item);
      // Exclude negative quantities from positive asset valuation
      costExcludedCount += 1;
      retailExcludedCount += 1;
      wholesaleExcludedCount += 1;
    } else if (qty === 0) {
      outOfStockItems.push(item);
    } else {
      if (item.lowStockThreshold !== null && qty <= item.lowStockThreshold) {
        lowStockItems.push(item);
      }
      if (item.avgCostPaise === null) {
        costExcludedCount += 1;
      } else {
        const val = qty * item.avgCostPaise;
        purchaseCostValuationPaise += val;
        catRow.purchaseCostValuationPaise += val;
      }
      if (item.retailPricePaise === null) {
        retailExcludedCount += 1;
      } else {
        const rVal = qty * item.retailPricePaise;
        potentialRetailValuePaise += rVal;
        catRow.potentialRetailValuePaise += rVal;
      }
      if (item.wholesalePricePaise === null) {
        wholesaleExcludedCount += 1;
      } else {
        potentialWholesaleValuePaise += qty * item.wholesalePricePaise;
      }
    }

    catMap.set(item.category, catRow);
  }

  const adjustmentsInRange = (dataset.stockAdjustments ?? [])
    .filter((a) =>
      isDateInRange(a.date, summary.range.startDate, summary.range.endDate),
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    totalActiveProducts: active.length,
    countedProductsCount,
    manualProductsCount,
    lowStockItems,
    outOfStockItems,
    negativeStockItems,
    unconfiguredItems,
    slowMovingItems,
    purchaseCostValuationPaise,
    potentialRetailValuePaise,
    potentialWholesaleValuePaise,
    costExcludedCount,
    retailExcludedCount,
    wholesaleExcludedCount,
    hasIncompleteValuationCoverage:
      costExcludedCount > 0 || retailExcludedCount > 0,
    categoryRows: [...catMap.values()].sort((a, b) =>
      a.category.localeCompare(b.category),
    ),
    adjustmentsInRange,
    allItems: active,
  };
}

/* =========================== 2. CUSTOMER OUTSTANDING =========================== */
export interface CustomerOutstandingRow {
  customerId: string;
  customerName: string;
  openingDuePaise: number;
  creditIssuedAsOfPaise: number;
  paymentsReceivedAsOfPaise: number;
  creditAdjustmentsAsOfPaise: number;
  remainingBalancePaise: number;
  oldestUnpaidLabel: string | null;
  oldestUnpaidDate: string | null;
  aging: AgingBuckets;
  unpaidBillsCount: number;
}

export interface CustomerOutstandingReportResult {
  asOfDate: string;
  totalReceivablesPaise: number;
  customersWithDueCount: number;
  totalOpeningDuesPaise: number;
  totalCreditIssuedAsOfPaise: number;
  totalPaymentsReceivedAsOfPaise: number;
  aging: AgingBuckets;
  rows: CustomerOutstandingRow[];
}

export function computeCustomerOutstandingReport(
  dataset: ReportsDataset,
  asOfDate: string,
): CustomerOutstandingReportResult {
  const partyDebts = new Map<
    string,
    {
      name: string;
      debts: DebtItem[];
      opening: number;
      creditIssued: number;
      payments: number;
      creditAdj: number;
    }
  >();

  const ensure = (id: string, name: string) => {
    let entry = partyDebts.get(id);
    if (!entry) {
      entry = {
        name,
        debts: [],
        opening: 0,
        creditIssued: 0,
        payments: 0,
        creditAdj: 0,
      };
      partyDebts.set(id, entry);
    }
    return entry;
  };

  for (const od of dataset.customerOpeningDues ?? []) {
    const e = ensure(od.partyId, od.partyName);
    e.opening += od.amountPaise;
    e.debts.push({
      id: od.id,
      label: od.label,
      date: od.date,
      remainingPaise: od.amountPaise,
    });
  }

  for (const sale of dataset.sales) {
    if (sale.date <= asOfDate && sale.creditIssuedPaise > 0) {
      const e = ensure(sale.customerId, sale.customerName);
      e.creditIssued += sale.creditIssuedPaise;
      e.debts.push({
        id: sale.id,
        label: sale.invoiceNumber,
        date: sale.date,
        remainingPaise: sale.creditIssuedPaise,
      });
    }
  }

  for (const col of dataset.customerCollections) {
    if (col.date <= asOfDate) {
      ensure(col.customerId, col.customerName).payments += col.amountPaise;
    }
  }

  for (const ret of dataset.salesReturns) {
    if (
      ret.date <= asOfDate &&
      (ret.creditAdjustmentPaise || ret.refundMethod === "credit_adjustment")
    ) {
      ensure(ret.customerId, ret.customerName).creditAdj +=
        ret.creditAdjustmentPaise ?? ret.amountPaise;
    }
  }

  const aging = emptyBuckets();
  const rows: CustomerOutstandingRow[] = [];
  let totalReceivablesPaise = 0;
  let totalOpeningDuesPaise = 0;
  let totalCreditIssuedAsOfPaise = 0;
  let totalPaymentsReceivedAsOfPaise = 0;

  for (const [customerId, data] of partyDebts.entries()) {
    const settled = settlePartyFifo(data.debts, data.payments + data.creditAdj);
    const pAging = emptyBuckets();
    for (const d of settled.unpaidDebts) {
      const key = classifyAge(d.date, asOfDate);
      pAging[key] += d.remainingPaise;
      aging[key] += d.remainingPaise;
    }
    const oldest = settled.unpaidDebts[0] ?? null;

    totalReceivablesPaise += settled.netBalancePaise;
    totalOpeningDuesPaise += data.opening;
    totalCreditIssuedAsOfPaise += data.creditIssued;
    totalPaymentsReceivedAsOfPaise += data.payments;

    rows.push({
      customerId,
      customerName: data.name,
      openingDuePaise: data.opening,
      creditIssuedAsOfPaise: data.creditIssued,
      paymentsReceivedAsOfPaise: data.payments,
      creditAdjustmentsAsOfPaise: data.creditAdj,
      remainingBalancePaise: settled.netBalancePaise,
      oldestUnpaidLabel: oldest?.label ?? null,
      oldestUnpaidDate: oldest?.date ?? null,
      aging: pAging,
      unpaidBillsCount: settled.unpaidDebts.length,
    });
  }

  return {
    asOfDate,
    totalReceivablesPaise,
    customersWithDueCount: rows.filter((r) => r.remainingBalancePaise > 0)
      .length,
    totalOpeningDuesPaise,
    totalCreditIssuedAsOfPaise,
    totalPaymentsReceivedAsOfPaise,
    aging,
    rows: rows.sort(
      (a, b) => b.remainingBalancePaise - a.remainingBalancePaise,
    ),
  };
}

/* =========================== 3. SUPPLIER OUTSTANDING =========================== */
export interface SupplierOutstandingRow {
  supplierId: string;
  supplierName: string;
  purchasesAsOfPaise: number;
  returnsAsOfPaise: number;
  paymentsAsOfPaise: number;
  /** Positive = payable owed; negative = supplier credit */
  remainingPayablePaise: number;
  supplierCreditPaise: number;
  unsettledBillsCount: number;
  aging: AgingBuckets;
}

export interface SupplierOutstandingReportResult {
  asOfDate: string;
  totalSupplierPayablesPaise: number;
  totalSupplierCreditsPaise: number;
  /** Strictly separated third-party carrier liability */
  externalCarrierPayablesAsOfPaise: number;
  aging: AgingBuckets;
  rows: SupplierOutstandingRow[];
}

export function computeSupplierOutstandingReport(
  dataset: ReportsDataset,
  asOfDate: string,
): SupplierOutstandingReportResult {
  const map = new Map<
    string,
    {
      name: string;
      debts: DebtItem[];
      purchases: number;
      returns: number;
      payments: number;
    }
  >();

  const ensure = (id: string, name: string) => {
    let e = map.get(id);
    if (!e) {
      e = { name, debts: [], purchases: 0, returns: 0, payments: 0 };
      map.set(id, e);
    }
    return e;
  };

  for (const od of dataset.supplierOpeningDues ?? []) {
    const e = ensure(od.partyId, od.partyName);
    e.debts.push({
      id: od.id,
      label: od.label,
      date: od.date,
      remainingPaise: od.amountPaise,
    });
  }

  for (const p of dataset.purchases) {
    if (p.date <= asOfDate) {
      const e = ensure(p.supplierId, p.supplierName);
      e.purchases += p.supplierPayablePaise;
      e.debts.push({
        id: p.id,
        label: p.billNumber,
        date: p.date,
        remainingPaise: p.supplierPayablePaise,
      });
    }
  }

  for (const pr of dataset.purchaseReturns) {
    if (pr.date <= asOfDate) {
      ensure(pr.supplierId, pr.supplierName).returns += pr.amountPaise;
    }
  }

  for (const sp of dataset.supplierPayments) {
    if (sp.date <= asOfDate) {
      ensure(sp.supplierId, sp.supplierName).payments += sp.amountPaise;
    }
  }

  const aging = emptyBuckets();
  const rows: SupplierOutstandingRow[] = [];
  let totalSupplierPayablesPaise = 0;
  let totalSupplierCreditsPaise = 0;

  for (const [supplierId, data] of map.entries()) {
    const settled = settlePartyFifo(data.debts, data.payments + data.returns);
    const sAging = emptyBuckets();
    for (const d of settled.unpaidDebts) {
      const key = classifyAge(d.date, asOfDate);
      sAging[key] += d.remainingPaise;
      aging[key] += d.remainingPaise;
    }

    totalSupplierPayablesPaise += settled.netBalancePaise;
    if (settled.netBalancePaise < 0) {
      totalSupplierCreditsPaise += Math.abs(settled.netBalancePaise);
    }

    rows.push({
      supplierId,
      supplierName: data.name,
      purchasesAsOfPaise: data.purchases,
      returnsAsOfPaise: data.returns,
      paymentsAsOfPaise: data.payments,
      remainingPayablePaise: settled.netBalancePaise,
      supplierCreditPaise: settled.unappliedCreditPaise,
      unsettledBillsCount: settled.unpaidDebts.length,
      aging: sAging,
    });
  }

  let externalCarrierPayablesAsOfPaise =
    dataset.openingBalances.carrierPayablesPaise;
  for (const p of dataset.purchases) {
    if (p.date <= asOfDate) {
      externalCarrierPayablesAsOfPaise += p.externalCarrierFreightPaise;
    }
  }
  for (const cp of dataset.carrierPayments) {
    if (cp.date <= asOfDate) {
      externalCarrierPayablesAsOfPaise -= cp.amountPaise;
    }
  }

  return {
    asOfDate,
    totalSupplierPayablesPaise,
    totalSupplierCreditsPaise,
    externalCarrierPayablesAsOfPaise,
    aging,
    rows: rows.sort(
      (a, b) => b.remainingPayablePaise - a.remainingPayablePaise,
    ),
  };
}

/* =========================== 4. DAMAGED STOCK =========================== */
export interface DamagedStockReportResult {
  records: ReportDamagedStockRecord[];
  qtyByUnit: {
    unit: string;
    total: number;
    pending: number;
    repaired: number;
    returned: number;
    disposed: number;
  }[];
  pendingCount: number;
  repairedCount: number;
  returnedCount: number;
  disposedCount: number;
  /** Loss only from non-repaired, non-returned records with KNOWN unitCostPaise */
  estimatedFinancialLossPaise: number;
  unknownCostCount: number;
}

export function computeDamagedStockReport(
  dataset: ReportsDataset,
  range: DateRange,
): DamagedStockReportResult {
  const records = (dataset.damagedStock ?? [])
    .filter((r) => isDateInRange(r.date, range.startDate, range.endDate))
    .sort((a, b) => b.date.localeCompare(a.date));

  const unitMap = new Map<
    string,
    {
      unit: string;
      total: number;
      pending: number;
      repaired: number;
      returned: number;
      disposed: number;
    }
  >();
  let pendingCount = 0;
  let repairedCount = 0;
  let returnedCount = 0;
  let disposedCount = 0;
  let estimatedFinancialLossPaise = 0;
  let unknownCostCount = 0;

  for (const rec of records) {
    const u = unitMap.get(rec.unit) ?? {
      unit: rec.unit,
      total: 0,
      pending: 0,
      repaired: 0,
      returned: 0,
      disposed: 0,
    };
    // Each record belongs to EXACTLY one resolution state — never double-counted!
    u.total += rec.quantity;
    if (rec.resolution === "pending") {
      u.pending += rec.quantity;
      pendingCount += 1;
    } else if (rec.resolution === "repaired") {
      u.repaired += rec.quantity;
      repairedCount += 1;
    } else if (rec.resolution === "returned_to_supplier") {
      u.returned += rec.quantity;
      returnedCount += 1;
    } else {
      u.disposed += rec.quantity;
      disposedCount += 1;
    }
    unitMap.set(rec.unit, u);

    // Count financial loss ONLY on pending or disposed (not repaired / returned to supplier)
    if (rec.resolution === "pending" || rec.resolution === "disposed") {
      if (rec.unitCostPaise === null) {
        unknownCostCount += 1;
      } else {
        estimatedFinancialLossPaise += rec.quantity * rec.unitCostPaise;
      }
    }
  }

  return {
    records,
    qtyByUnit: [...unitMap.values()],
    pendingCount,
    repairedCount,
    returnedCount,
    disposedCount,
    estimatedFinancialLossPaise,
    unknownCostCount,
  };
}

/* =========================== 5. DAILY BUSINESS SUMMARY =========================== */
export interface DailyBusinessSummaryResult {
  date: string;
  openingCashPaise: number | null;
  cashSalesPaise: number;
  upiSalesPaise: number;
  creditSalesPaise: number;
  customerCollectionsCashPaise: number;
  customerCollectionsUpiPaise: number;
  supplierPaymentsCashPaise: number;
  supplierPaymentsNonCashPaise: number;
  carrierPaymentsCashPaise: number;
  refundsCashPaise: number;
  refundsUpiPaise: number;
  recordedCashExpensesPaise: number;
  otherCashInPaise: number;
  /** null when openingCashPaise is missing — NEVER claims a complete closing balance! */
  expectedClosingCashPaise: number | null;
  isClosingComplete: boolean;
  billCount: number;
}

export function computeDailyBusinessSummary(
  dataset: ReportsDataset,
  date: string,
): DailyBusinessSummaryResult {
  const openingEntry = (dataset.dailyOpeningCash ?? []).find(
    (d) => d.date === date,
  );
  const openingCashPaise = openingEntry ? openingEntry.openingCashPaise : null;

  const daySales = dataset.sales.filter((s) => s.date === date);
  const cashSalesPaise = daySales.reduce(
    (s, i) => s + i.cashReceivedAtBillingPaise,
    0,
  );
  const upiSalesPaise = daySales.reduce(
    (s, i) => s + i.upiReceivedAtBillingPaise,
    0,
  );
  const creditSalesPaise = daySales.reduce(
    (s, i) => s + i.creditIssuedPaise,
    0,
  );

  const dayCollections = dataset.customerCollections.filter(
    (c) => c.date === date,
  );
  const customerCollectionsCashPaise = dayCollections
    .filter((c) => c.method === "cash")
    .reduce((s, c) => s + c.amountPaise, 0);
  const customerCollectionsUpiPaise = dayCollections
    .filter((c) => c.method === "upi")
    .reduce((s, c) => s + c.amountPaise, 0);

  const daySupPay = dataset.supplierPayments.filter((p) => p.date === date);
  const supplierPaymentsCashPaise = daySupPay
    .filter((p) => p.method === "cash")
    .reduce((s, p) => s + p.amountPaise, 0);
  const supplierPaymentsNonCashPaise = daySupPay
    .filter((p) => p.method !== "cash")
    .reduce((s, p) => s + p.amountPaise, 0);

  const carrierPaymentsCashPaise = dataset.carrierPayments
    .filter((p) => p.date === date && p.method === "cash")
    .reduce((s, p) => s + p.amountPaise, 0);

  const dayReturns = dataset.salesReturns.filter((r) => r.date === date);
  const refundsCashPaise = dayReturns
    .filter((r) => r.refundMethod === "cash")
    .reduce((s, r) => s + (r.refundPaidPaise ?? r.amountPaise), 0);
  const refundsUpiPaise = dayReturns
    .filter((r) => r.refundMethod === "upi")
    .reduce((s, r) => s + (r.refundPaidPaise ?? r.amountPaise), 0);

  const dayOther = dataset.otherCashMovements.filter((m) => m.date === date);
  const recordedCashExpensesPaise = dayOther
    .filter((m) => m.direction === "out" && m.method === "cash")
    .reduce((s, m) => s + m.amountPaise, 0);
  const otherCashInPaise = dayOther
    .filter((m) => m.direction === "in" && m.method === "cash")
    .reduce((s, m) => s + m.amountPaise, 0);

  // Physical cash only — UPI is NEVER mixed into closing cash!
  const expectedClosingCashPaise =
    openingCashPaise === null
      ? null
      : openingCashPaise +
        cashSalesPaise +
        customerCollectionsCashPaise +
        otherCashInPaise -
        supplierPaymentsCashPaise -
        carrierPaymentsCashPaise -
        refundsCashPaise -
        recordedCashExpensesPaise;

  return {
    date,
    openingCashPaise,
    cashSalesPaise,
    upiSalesPaise,
    creditSalesPaise,
    customerCollectionsCashPaise,
    customerCollectionsUpiPaise,
    supplierPaymentsCashPaise,
    supplierPaymentsNonCashPaise,
    carrierPaymentsCashPaise,
    refundsCashPaise,
    refundsUpiPaise,
    recordedCashExpensesPaise,
    otherCashInPaise,
    expectedClosingCashPaise,
    isClosingComplete: openingCashPaise !== null,
    billCount: daySales.length,
  };
}
