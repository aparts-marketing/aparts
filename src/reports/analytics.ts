import {
  enumerateDates,
  formatMonthLabel,
  formatShortDate,
  getMonthKey,
  getPreviousEquivalentPeriod,
  isDateInRange,
} from "./dateUtils.ts";
import type {
  DateRange,
  DrilldownTransaction,
  ReportProductCatalogItem,
  ReportsDataset,
} from "./types.ts";

export interface TrendBucket {
  key: string;
  label: string;
  netSalesPaise: number;
  purchasesPaise: number;
  billCount: number;
}

export interface ProductPerformanceRow {
  sku: string;
  name: string;
  category: ReportProductCatalogItem["category"];
  qtySold: number;
  netSalesPaise: number;
  /** Sum of historical cost * qty for costed lines ONLY */
  costedNetSalesPaise: number;
  cogsPaise: number;
  uncostedNetSalesPaise: number;
  hasMissingCost: boolean;
  /** Gross profit over costed net sales; null if zero costed lines exist */
  grossProfitPaise: number | null;
  marginPct: number | null;
}

export interface CategoryPerformanceRow {
  category: ReportProductCatalogItem["category"];
  qtySold: number;
  netSalesPaise: number;
  costedNetSalesPaise: number;
  cogsPaise: number;
  hasMissingCost: boolean;
  grossProfitPaise: number | null;
  marginPct: number | null;
}

export interface StaffSalesRow {
  staffId: string;
  staffName: string;
  billCount: number;
  netSalesPaise: number;
}

export interface SupplierPurchaseRow {
  supplierId: string;
  supplierName: string;
  billCount: number;
  productSubtotalPaise: number;
  supplierFreightPaise: number;
  supplierPayablePaise: number;
  returnsPaise: number;
  paidPaise: number;
  /** As-of endDate supplier balance */
  outstandingAsOfPaise: number;
}

export interface ProductPurchaseRow {
  sku: string;
  name: string;
  category: ReportProductCatalogItem["category"];
  billedQty: number;
  receivedQty: number;
  totalPaise: number;
}

export interface PeriodComparison {
  previousRange: DateRange;
  previousNetSalesPaise: number;
  currentNetSalesPaise: number;
  deltaPaise: number;
  /** null when previous period has no positive baseline (avoids misleading %!) */
  changePct: number | null;
  hasPreviousData: boolean;
}

export interface ReportsSummary {
  range: DateRange;
  asOfDate: string;
  isDemoData: boolean;

  // Sales (Period totals)
  grossSalesPaise: number;
  discountsPaise: number;
  salesReturnsPaise: number;
  netSalesPaise: number;
  totalBills: number;
  avgBillValuePaise: number;
  retailSalesPaise: number;
  wholesaleSalesPaise: number;
  changeReturnedTotalPaise: number;

  // Purchases (Period totals)
  grossPurchasesPaise: number;
  purchaseReturnsPaise: number;
  netPurchasesPaise: number;
  billedQtyTotal: number;
  goodsReceivedQtyTotal: number;
  supplierFreightPaise: number;
  externalCarrierFreightPaise: number;
  supplierPaidInPeriodPaise: number;
  carrierPaidInPeriodPaise: number;

  // Profit Analytics (Historical snapshot COGS — NEVER purchases!)
  costedNetSalesPaise: number;
  uncostedNetSalesPaise: number;
  cogsPaise: number;
  /** Gross profit over costed net sales ONLY */
  grossProfitPaise: number;
  /** Gross margin % over costed net sales ONLY; null if costedNetSalesPaise <= 0 */
  grossMarginPct: number | null;
  costCoveragePct: number | null;
  uncostedLinesCount: number;
  hasIncompleteCostCoverage: boolean;

  // Cash & UPI Collections (Period totals — collections separated from sales!)
  cashAtBillingPaise: number;
  upiAtBillingPaise: number;
  creditIssuedPaise: number;
  customerCollectionsCashPaise: number;
  customerCollectionsUpiPaise: number;
  customerCollectionsTotalPaise: number;
  refundsCashPaise: number;
  refundsUpiPaise: number;
  refundsCreditAdjPaise: number;
  otherCashInPaise: number;
  otherCashOutPaise: number;

  // Balances AS OF range.endDate (NOT period sums!)
  outstandingReceivablesAsOfPaise: number;
  supplierPayablesAsOfPaise: number;
  externalCarrierPayablesAsOfPaise: number;

  // Breakdowns
  dailyTrend: TrendBucket[];
  monthlyTrend: TrendBucket[];
  productPerformance: ProductPerformanceRow[];
  categoryPerformance: CategoryPerformanceRow[];
  staffSales: StaffSalesRow[];
  supplierPurchases: SupplierPurchaseRow[];
  productPurchases: ProductPurchaseRow[];
  slowMovingProducts: ReportProductCatalogItem[];

  // Insights
  comparison: PeriodComparison;

  // Drill-down transaction rows (filtered strictly by active range)
  salesDrilldown: DrilldownTransaction[];
  purchasesDrilldown: DrilldownTransaction[];
  collectionsDrilldown: DrilldownTransaction[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeReportsSummary(
  dataset: ReportsDataset,
  range: DateRange,
): ReportsSummary {
  const { startDate, endDate } = range;

  // Filter period records
  const periodSales = dataset.sales.filter((s) =>
    isDateInRange(s.date, startDate, endDate),
  );
  const periodSalesReturns = dataset.salesReturns.filter((r) =>
    isDateInRange(r.date, startDate, endDate),
  );
  const periodCollections = dataset.customerCollections.filter((c) =>
    isDateInRange(c.date, startDate, endDate),
  );
  const periodPurchases = dataset.purchases.filter((p) =>
    isDateInRange(p.date, startDate, endDate),
  );
  const periodPurchaseReturns = dataset.purchaseReturns.filter((r) =>
    isDateInRange(r.date, startDate, endDate),
  );
  const periodSupplierPayments = dataset.supplierPayments.filter((p) =>
    isDateInRange(p.date, startDate, endDate),
  );
  const periodCarrierPayments = dataset.carrierPayments.filter((p) =>
    isDateInRange(p.date, startDate, endDate),
  );
  const periodOtherCash = dataset.otherCashMovements.filter((m) =>
    isDateInRange(m.date, startDate, endDate),
  );

  // 1. Sales & Historical COGS
  let grossSalesPaise = 0;
  let discountsPaise = 0;
  let retailSalesPaise = 0;
  let wholesaleSalesPaise = 0;
  let cashAtBillingPaise = 0;
  let upiAtBillingPaise = 0;
  let creditIssuedPaise = 0;
  let changeReturnedTotalPaise = 0;

  let costedNetSalesPaise = 0;
  let uncostedNetSalesPaise = 0;
  let cogsPaise = 0;
  let uncostedLinesCount = 0;

  const prodMap = new Map<
    string,
    {
      sku: string;
      name: string;
      category: ReportProductCatalogItem["category"];
      qtySold: number;
      netSalesPaise: number;
      costedNetSalesPaise: number;
      cogsPaise: number;
      uncostedNetSalesPaise: number;
      hasMissingCost: boolean;
    }
  >();
  const catMap = new Map<
    ReportProductCatalogItem["category"],
    {
      qtySold: number;
      netSalesPaise: number;
      costedNetSalesPaise: number;
      cogsPaise: number;
      hasMissingCost: boolean;
    }
  >();
  const staffMap = new Map<string, StaffSalesRow>();

  const ensureProd = (
    sku: string,
    name: string,
    category: ReportProductCatalogItem["category"],
  ) => {
    let entry = prodMap.get(sku);
    if (!entry) {
      entry = {
        sku,
        name,
        category,
        qtySold: 0,
        netSalesPaise: 0,
        costedNetSalesPaise: 0,
        cogsPaise: 0,
        uncostedNetSalesPaise: 0,
        hasMissingCost: false,
      };
      prodMap.set(sku, entry);
    }
    return entry;
  };

  const ensureCat = (category: ReportProductCatalogItem["category"]) => {
    let entry = catMap.get(category);
    if (!entry) {
      entry = {
        qtySold: 0,
        netSalesPaise: 0,
        costedNetSalesPaise: 0,
        cogsPaise: 0,
        hasMissingCost: false,
      };
      catMap.set(category, entry);
    }
    return entry;
  };

  for (const inv of periodSales) {
    grossSalesPaise += inv.grossTotalPaise;
    discountsPaise += inv.discountTotalPaise;
    if (inv.priceMode === "retail") {
      retailSalesPaise += inv.netTotalPaise;
    } else {
      wholesaleSalesPaise += inv.netTotalPaise;
    }
    cashAtBillingPaise += inv.cashReceivedAtBillingPaise;
    upiAtBillingPaise += inv.upiReceivedAtBillingPaise;
    creditIssuedPaise += inv.creditIssuedPaise;
    changeReturnedTotalPaise += inv.changeReturnedPaise;

    const existingStaff = staffMap.get(inv.staffId) ?? {
      staffId: inv.staffId,
      staffName: inv.staffName,
      billCount: 0,
      netSalesPaise: 0,
    };
    existingStaff.billCount += 1;
    existingStaff.netSalesPaise += inv.netTotalPaise;
    staffMap.set(inv.staffId, existingStaff);

    for (const line of inv.lines) {
      const p = ensureProd(line.sku, line.productName, line.category);
      const c = ensureCat(line.category);
      p.qtySold += line.quantity;
      p.netSalesPaise += line.netPaise;
      c.qtySold += line.quantity;
      c.netSalesPaise += line.netPaise;

      if (line.historicalUnitCostPaise === null) {
        uncostedLinesCount += 1;
        uncostedNetSalesPaise += line.netPaise;
        p.uncostedNetSalesPaise += line.netPaise;
        p.hasMissingCost = true;
        c.hasMissingCost = true;
      } else {
        const lineCogs = line.historicalUnitCostPaise * line.quantity;
        costedNetSalesPaise += line.netPaise;
        cogsPaise += lineCogs;
        p.costedNetSalesPaise += line.netPaise;
        p.cogsPaise += lineCogs;
        c.costedNetSalesPaise += line.netPaise;
        c.cogsPaise += lineCogs;
      }
    }
  }

  // Subtract sales returns from revenue AND historical COGS
  let salesReturnsPaise = 0;
  let refundsCashPaise = 0;
  let refundsUpiPaise = 0;
  let refundsCreditAdjPaise = 0;

  for (const ret of periodSalesReturns) {
    salesReturnsPaise += ret.amountPaise;
    if (ret.refundMethod === "cash")
      refundsCashPaise += ret.refundPaidPaise ?? ret.amountPaise;
    else if (ret.refundMethod === "upi")
      refundsUpiPaise += ret.refundPaidPaise ?? ret.amountPaise;
    refundsCreditAdjPaise +=
      ret.creditAdjustmentPaise ??
      (ret.refundMethod === "credit_adjustment" ? ret.amountPaise : 0);

    for (const rl of ret.lines) {
      const p = ensureProd(rl.sku, rl.productName, rl.category);
      const c = ensureCat(rl.category);
      p.qtySold = Math.max(0, p.qtySold - rl.quantity);
      p.netSalesPaise -= rl.amountPaise;
      c.qtySold = Math.max(0, c.qtySold - rl.quantity);
      c.netSalesPaise -= rl.amountPaise;

      if (rl.historicalUnitCostPaise === null) {
        uncostedNetSalesPaise -= rl.amountPaise;
        p.uncostedNetSalesPaise -= rl.amountPaise;
      } else {
        const retCogs = rl.historicalUnitCostPaise * rl.quantity;
        costedNetSalesPaise -= rl.amountPaise;
        cogsPaise -= retCogs;
        p.costedNetSalesPaise -= rl.amountPaise;
        p.cogsPaise -= retCogs;
        c.costedNetSalesPaise -= rl.amountPaise;
        c.cogsPaise -= retCogs;
      }
    }
  }

  const netSalesPaise = grossSalesPaise - discountsPaise - salesReturnsPaise;
  const totalBills = periodSales.length;
  const avgBillValuePaise =
    totalBills > 0 ? Math.round(netSalesPaise / totalBills) : 0;

  const grossProfitPaise = costedNetSalesPaise - cogsPaise;
  const grossMarginPct =
    costedNetSalesPaise > 0
      ? round1((grossProfitPaise / costedNetSalesPaise) * 100)
      : null;
  const totalTrackedRevenue = Math.max(
    0,
    costedNetSalesPaise + uncostedNetSalesPaise,
  );
  const costCoveragePct =
    totalTrackedRevenue > 0
      ? round1((Math.max(0, costedNetSalesPaise) / totalTrackedRevenue) * 100)
      : null;

  // 2. Purchases (Period totals)
  let grossPurchasesPaise = 0;
  let supplierFreightPaise = 0;
  let externalCarrierFreightPaise = 0;
  let billedQtyTotal = 0;
  let goodsReceivedQtyTotal = 0;

  const supMap = new Map<string, SupplierPurchaseRow>();
  const prodPurchaseMap = new Map<string, ProductPurchaseRow>();

  const ensureSup = (supplierId: string, supplierName: string) => {
    let row = supMap.get(supplierId);
    if (!row) {
      row = {
        supplierId,
        supplierName,
        billCount: 0,
        productSubtotalPaise: 0,
        supplierFreightPaise: 0,
        supplierPayablePaise: 0,
        returnsPaise: 0,
        paidPaise: 0,
        outstandingAsOfPaise: 0,
      };
      supMap.set(supplierId, row);
    }
    return row;
  };

  for (const pur of periodPurchases) {
    grossPurchasesPaise += pur.supplierPayablePaise;
    supplierFreightPaise += pur.supplierFreightPaise;
    externalCarrierFreightPaise += pur.externalCarrierFreightPaise;

    const s = ensureSup(pur.supplierId, pur.supplierName);
    s.billCount += 1;
    s.productSubtotalPaise += pur.productSubtotalPaise;
    s.supplierFreightPaise += pur.supplierFreightPaise;
    s.supplierPayablePaise += pur.supplierPayablePaise;

    for (const item of pur.items) {
      billedQtyTotal += item.billedQty;
      goodsReceivedQtyTotal += item.receivedQty;
      const pp = prodPurchaseMap.get(item.sku) ?? {
        sku: item.sku,
        name: item.productName,
        category: item.category,
        billedQty: 0,
        receivedQty: 0,
        totalPaise: 0,
      };
      pp.billedQty += item.billedQty;
      pp.receivedQty += item.receivedQty;
      pp.totalPaise += item.lineSubtotalPaise;
      prodPurchaseMap.set(item.sku, pp);
    }
  }

  let purchaseReturnsPaise = 0;
  for (const pr of periodPurchaseReturns) {
    purchaseReturnsPaise += pr.amountPaise;
    ensureSup(pr.supplierId, pr.supplierName).returnsPaise += pr.amountPaise;
  }

  let supplierPaidInPeriodPaise = 0;
  for (const sp of periodSupplierPayments) {
    supplierPaidInPeriodPaise += sp.amountPaise;
    ensureSup(sp.supplierId, sp.supplierName).paidPaise += sp.amountPaise;
  }

  const carrierPaidInPeriodPaise = periodCarrierPayments.reduce(
    (sum, c) => sum + c.amountPaise,
    0,
  );
  const netPurchasesPaise = grossPurchasesPaise - purchaseReturnsPaise;

  // 3. Collections & Other cash movements
  let customerCollectionsCashPaise = 0;
  let customerCollectionsUpiPaise = 0;
  for (const col of periodCollections) {
    if (col.method === "cash") customerCollectionsCashPaise += col.amountPaise;
    else customerCollectionsUpiPaise += col.amountPaise;
  }
  const customerCollectionsTotalPaise =
    customerCollectionsCashPaise + customerCollectionsUpiPaise;

  let otherCashInPaise = 0;
  let otherCashOutPaise = 0;
  for (const mv of periodOtherCash) {
    if (mv.direction === "in") otherCashInPaise += mv.amountPaise;
    else otherCashOutPaise += mv.amountPaise;
  }

  // 4. Balances AS OF range.endDate (cumulative up to endDate)
  let outstandingReceivablesAsOfPaise =
    dataset.openingBalances.receivablesPaise;
  for (const s of dataset.sales) {
    if (s.date <= endDate)
      outstandingReceivablesAsOfPaise += s.creditIssuedPaise;
  }
  for (const c of dataset.customerCollections) {
    if (c.date <= endDate) outstandingReceivablesAsOfPaise -= c.amountPaise;
  }
  for (const r of dataset.salesReturns) {
    if (r.date <= endDate) {
      outstandingReceivablesAsOfPaise -=
        r.creditAdjustmentPaise ??
        (r.refundMethod === "credit_adjustment" ? r.amountPaise : 0);
    }
  }

  let supplierPayablesAsOfPaise = dataset.openingBalances.supplierPayablesPaise;
  const supBalMap = new Map<string, number>();
  for (const p of dataset.purchases) {
    if (p.date <= endDate) {
      supplierPayablesAsOfPaise += p.supplierPayablePaise;
      supBalMap.set(
        p.supplierId,
        (supBalMap.get(p.supplierId) ?? 0) + p.supplierPayablePaise,
      );
    }
  }
  for (const pr of dataset.purchaseReturns) {
    if (pr.date <= endDate) {
      supplierPayablesAsOfPaise -= pr.amountPaise;
      supBalMap.set(
        pr.supplierId,
        (supBalMap.get(pr.supplierId) ?? 0) - pr.amountPaise,
      );
    }
  }
  for (const sp of dataset.supplierPayments) {
    if (sp.date <= endDate) {
      supplierPayablesAsOfPaise -= sp.amountPaise;
      supBalMap.set(
        sp.supplierId,
        (supBalMap.get(sp.supplierId) ?? 0) - sp.amountPaise,
      );
    }
  }

  for (const row of supMap.values()) {
    row.outstandingAsOfPaise = supBalMap.get(row.supplierId) ?? 0;
  }

  let externalCarrierPayablesAsOfPaise =
    dataset.openingBalances.carrierPayablesPaise;
  for (const p of dataset.purchases) {
    if (p.date <= endDate) {
      externalCarrierPayablesAsOfPaise += p.externalCarrierFreightPaise;
    }
  }
  for (const cp of dataset.carrierPayments) {
    if (cp.date <= endDate) {
      externalCarrierPayablesAsOfPaise -= cp.amountPaise;
    }
  }

  // 5. Daily & Monthly Trend Buckets
  const dates = enumerateDates(startDate, endDate);
  const dailyMap = new Map<string, TrendBucket>();
  for (const d of dates) {
    dailyMap.set(d, {
      key: d,
      label: formatShortDate(d),
      netSalesPaise: 0,
      purchasesPaise: 0,
      billCount: 0,
    });
  }
  for (const s of periodSales) {
    const b = dailyMap.get(s.date);
    if (b) {
      b.netSalesPaise += s.netTotalPaise;
      b.billCount += 1;
    }
  }
  for (const r of periodSalesReturns) {
    const b = dailyMap.get(r.date);
    if (b) b.netSalesPaise -= r.amountPaise;
  }
  for (const p of periodPurchases) {
    const b = dailyMap.get(p.date);
    if (b) b.purchasesPaise += p.supplierPayablePaise;
  }
  const dailyTrend = [...dailyMap.values()];

  const monthlyMap = new Map<string, TrendBucket>();
  for (const bucket of dailyTrend) {
    const mk = getMonthKey(bucket.key);
    const mBucket = monthlyMap.get(mk) ?? {
      key: mk,
      label: formatMonthLabel(mk),
      netSalesPaise: 0,
      purchasesPaise: 0,
      billCount: 0,
    };
    mBucket.netSalesPaise += bucket.netSalesPaise;
    mBucket.purchasesPaise += bucket.purchasesPaise;
    mBucket.billCount += bucket.billCount;
    monthlyMap.set(mk, mBucket);
  }
  const monthlyTrend = [...monthlyMap.values()];

  // 6. Product & Category Performance arrays
  const productPerformance: ProductPerformanceRow[] = [...prodMap.values()]
    .map((p) => {
      const hasCosted = p.costedNetSalesPaise > 0;
      const gp = hasCosted ? p.costedNetSalesPaise - p.cogsPaise : null;
      return {
        ...p,
        grossProfitPaise: gp,
        marginPct:
          hasCosted && gp !== null
            ? round1((gp / p.costedNetSalesPaise) * 100)
            : null,
      };
    })
    .sort((a, b) => b.netSalesPaise - a.netSalesPaise);

  const categoryPerformance: CategoryPerformanceRow[] = [...catMap.entries()]
    .map(([category, c]) => {
      const hasCosted = c.costedNetSalesPaise > 0;
      const gp = hasCosted ? c.costedNetSalesPaise - c.cogsPaise : null;
      return {
        category,
        qtySold: c.qtySold,
        netSalesPaise: c.netSalesPaise,
        costedNetSalesPaise: c.costedNetSalesPaise,
        cogsPaise: c.cogsPaise,
        hasMissingCost: c.hasMissingCost,
        grossProfitPaise: gp,
        marginPct:
          hasCosted && gp !== null
            ? round1((gp / c.costedNetSalesPaise) * 100)
            : null,
      };
    })
    .sort((a, b) => b.netSalesPaise - a.netSalesPaise);

  // Slow-moving products: catalog items with 0 qty sold in active range
  const soldSkus = new Set(
    productPerformance.filter((p) => p.qtySold > 0).map((p) => p.sku),
  );
  const slowMovingProducts = dataset.products.filter(
    (p) => !soldSkus.has(p.sku),
  );

  // 7. Previous Equivalent Period Comparison
  const previousRange = getPreviousEquivalentPeriod(range);
  const prevSales = dataset.sales.filter((s) =>
    isDateInRange(s.date, previousRange.startDate, previousRange.endDate),
  );
  const prevReturns = dataset.salesReturns.filter((r) =>
    isDateInRange(r.date, previousRange.startDate, previousRange.endDate),
  );
  const previousNetSalesPaise =
    prevSales.reduce((sum, s) => sum + s.netTotalPaise, 0) -
    prevReturns.reduce((sum, r) => sum + r.amountPaise, 0);
  const hasPreviousData = prevSales.length > 0 || prevReturns.length > 0;
  const deltaPaise = netSalesPaise - previousNetSalesPaise;
  const changePct =
    hasPreviousData && previousNetSalesPaise > 0
      ? round1((deltaPaise / previousNetSalesPaise) * 100)
      : null;

  // 8. Drill-downs
  const salesDrilldown: DrilldownTransaction[] = periodSales
    .slice()
    .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso))
    .map((s) => ({
      id: s.id,
      date: formatShortDate(s.date),
      title: `${s.invoiceNumber} · ${s.customerName}`,
      subtitle: `${s.priceMode === "retail" ? "Retail" : "Wholesale"} · ${s.paymentMethod.toUpperCase()} · ${s.staffName}`,
      amountPaise: s.netTotalPaise,
      badge: s.creditIssuedPaise > 0 ? "Credit" : undefined,
      sensitive: false,
    }));

  const purchasesDrilldown: DrilldownTransaction[] = periodPurchases
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((p) => ({
      id: p.id,
      date: formatShortDate(p.date),
      title: `${p.billNumber} · ${p.supplierName}`,
      subtitle:
        p.externalCarrierFreightPaise > 0
          ? `Supplier + ext. carrier freight`
          : p.supplierFreightPaise > 0
            ? `Includes supplier freight`
            : `${p.items.length} items`,
      amountPaise: p.supplierPayablePaise,
      badge: p.items.some((i) => i.receivedQty < i.billedQty)
        ? "Partial Receipt"
        : undefined,
      sensitive: true,
    }));

  const collectionsDrilldown: DrilldownTransaction[] = periodCollections
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((c) => ({
      id: c.id,
      date: formatShortDate(c.date),
      title: `${c.receiptNumber} · ${c.customerName}`,
      subtitle: `Credit collection · ${c.method.toUpperCase()}${c.reference ? ` (${c.reference})` : ""}`,
      amountPaise: c.amountPaise,
      sensitive: true,
    }));

  return {
    range,
    asOfDate: endDate,
    isDemoData: dataset.isDemoData,
    grossSalesPaise,
    discountsPaise,
    salesReturnsPaise,
    netSalesPaise,
    totalBills,
    avgBillValuePaise,
    retailSalesPaise,
    wholesaleSalesPaise,
    changeReturnedTotalPaise,
    grossPurchasesPaise,
    purchaseReturnsPaise,
    netPurchasesPaise,
    billedQtyTotal,
    goodsReceivedQtyTotal,
    supplierFreightPaise,
    externalCarrierFreightPaise,
    supplierPaidInPeriodPaise,
    carrierPaidInPeriodPaise,
    costedNetSalesPaise,
    uncostedNetSalesPaise,
    cogsPaise,
    grossProfitPaise,
    grossMarginPct,
    costCoveragePct,
    uncostedLinesCount,
    hasIncompleteCostCoverage: uncostedLinesCount > 0,
    cashAtBillingPaise,
    upiAtBillingPaise,
    creditIssuedPaise,
    customerCollectionsCashPaise,
    customerCollectionsUpiPaise,
    customerCollectionsTotalPaise,
    refundsCashPaise,
    refundsUpiPaise,
    refundsCreditAdjPaise,
    otherCashInPaise,
    otherCashOutPaise,
    outstandingReceivablesAsOfPaise,
    supplierPayablesAsOfPaise,
    externalCarrierPayablesAsOfPaise,
    dailyTrend,
    monthlyTrend,
    productPerformance,
    categoryPerformance,
    staffSales: [...staffMap.values()].sort(
      (a, b) => b.netSalesPaise - a.netSalesPaise,
    ),
    supplierPurchases: [...supMap.values()].sort(
      (a, b) => b.supplierPayablePaise - a.supplierPayablePaise,
    ),
    productPurchases: [...prodPurchaseMap.values()].sort(
      (a, b) => b.totalPaise - a.totalPaise,
    ),
    slowMovingProducts,
    comparison: {
      previousRange,
      previousNetSalesPaise,
      currentNetSalesPaise: netSalesPaise,
      deltaPaise,
      changePct,
      hasPreviousData,
    },
    salesDrilldown,
    purchasesDrilldown,
    collectionsDrilldown,
  };
}
