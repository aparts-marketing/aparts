import type { UserRole } from "../more/menuConfig.ts";

export type { UserRole };

export type ReportViewId =
  | "home"
  | "sales"
  | "purchases"
  | "profit"
  | "collections"
  | "insights"
  | "inventory"
  | "customer_outstanding"
  | "supplier_outstanding"
  | "damaged_stock"
  | "daily_summary";

export type DatePreset =
  | "today"
  | "yesterday"
  | "last_7_days"
  | "this_month"
  | "last_month"
  | "custom";

export interface DateRange {
  preset: DatePreset;
  /** Inclusive local YYYY-MM-DD in Asia/Kolkata */
  startDate: string;
  /** Inclusive local YYYY-MM-DD in Asia/Kolkata */
  endDate: string;
}

export type TrendGranularity = "daily" | "monthly";

export type PaymentChannel = "cash" | "upi" | "credit" | "partial" | "mixed";

export type ManualStockLevel =
  "High" | "Medium" | "Low" | "Very Low" | "Out of Stock";

export interface ReportProductCatalogItem {
  sku: string;
  name: string;
  category:
    | "Pressure Cooker"
    | "Gas Stove"
    | "Washing Machine"
    | "Refrigerator"
    | "Others";
  unit: string;
}

export interface ReportSaleLine {
  lineId: string;
  sku: string;
  productName: string;
  category: ReportProductCatalogItem["category"];
  quantity: number;
  unitPricePaise: number;
  /** Gross line total before discounts (qty * unitPricePaise) */
  grossPaise: number;
  /** Total discount allocated to this line (item + bill discount) */
  discountPaise: number;
  /** Net revenue before returns (gross - discount) */
  netPaise: number;
  /**
   * Historical moving weighted average unit cost snapshot at time of sale.
   * null when cost was unknown — NEVER coerced to 0!
   */
  historicalUnitCostPaise: number | null;
}

/** Phase 12 / Phase 13 read-only sales invoice projection */
export interface ReportSaleInvoice {
  id: string;
  invoiceNumber: string;
  /** YYYY-MM-DD in shop local timezone (Asia/Kolkata) */
  date: string;
  timestampIso: string;
  priceMode: "retail" | "wholesale";
  customerId: string;
  customerName: string;
  staffId: string;
  staffName: string;
  paymentMethod: PaymentChannel;
  lines: readonly ReportSaleLine[];
  grossTotalPaise: number;
  discountTotalPaise: number;
  netTotalPaise: number;
  /** Cash tendered by customer (may exceed net total if change returned) */
  cashTenderedPaise: number;
  /** Cash change returned to customer (NEVER counted as income!) */
  changeReturnedPaise: number;
  /** Net cash retained at billing = cashTenderedPaise - changeReturnedPaise */
  cashReceivedAtBillingPaise: number;
  upiReceivedAtBillingPaise: number;
  /** Unpaid credit issued on this invoice */
  creditIssuedPaise: number;
}

/** Phase 15 read-only sales return projection */
export interface ReportSalesReturn {
  creditAdjustmentPaise?: number;
  refundPaidPaise?: number;
  id: string;
  returnNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  date: string;
  customerId: string;
  customerName: string;
  refundMethod: "cash" | "upi" | "credit_adjustment";
  /** Amount refunded/credited (positive integer paise) */
  amountPaise: number;
  lines: readonly {
    sku: string;
    productName: string;
    category: ReportProductCatalogItem["category"];
    quantity: number;
    amountPaise: number;
    /** Original historical unit cost snapshot from sale invoice (null if unknown) */
    historicalUnitCostPaise: number | null;
  }[];
}

/** Phase 14 read-only customer credit collection (NOT new sales revenue!) */
export interface ReportCustomerCollection {
  id: string;
  receiptNumber: string;
  date: string;
  customerId: string;
  customerName: string;
  method: "cash" | "upi";
  amountPaise: number;
  reference?: string;
}

/** Phase 11 read-only purchase bill projection */
export interface ReportPurchaseBill {
  id: string;
  billNumber: string;
  date: string;
  supplierId: string;
  supplierName: string;
  items: readonly {
    sku: string;
    productName: string;
    category: ReportProductCatalogItem["category"];
    billedQty: number;
    receivedQty: number;
    unitCostPaise: number;
    lineSubtotalPaise: number;
  }[];
  productSubtotalPaise: number;
  /** Freight billed by the supplier (increases supplier payable) */
  supplierFreightPaise: number;
  /** External carrier / transport charge (separate liability, NOT supplier due!) */
  externalCarrierFreightPaise: number;
  externalCarrierName?: string;
  /** Supplier payable = productSubtotalPaise + supplierFreightPaise */
  supplierPayablePaise: number;
}

/** Phase 11 read-only purchase return projection */
export interface ReportPurchaseReturn {
  id: string;
  returnNumber: string;
  purchaseId: string;
  date: string;
  supplierId: string;
  supplierName: string;
  amountPaise: number;
}

/** Phase 11 read-only supplier payment projection */
export interface ReportSupplierPayment {
  id: string;
  reference: string;
  date: string;
  supplierId: string;
  supplierName: string;
  method: "cash" | "upi" | "bank_transfer";
  amountPaise: number;
}

/** Phase 11 read-only external carrier payment projection */
export interface ReportCarrierPayment {
  id: string;
  date: string;
  carrierName: string;
  method: "cash" | "upi";
  amountPaise: number;
}

export interface ReportOtherCashMovement {
  id: string;
  date: string;
  direction: "in" | "out";
  method: "cash" | "upi";
  label: string;
  amountPaise: number;
}

/** Phase 10 read-only inventory snapshot item */
export interface ReportInventorySnapshotItem extends ReportProductCatalogItem {
  trackingMode: "counted" | "manual";
  /** Counted quantity; null means opening stock not set. ALWAYS null for manual mode. */
  qty: number | null;
  lowStockThreshold: number | null;
  manualLevel: ManualStockLevel | null;
  /** Current moving weighted average cost; null when unknown (excluded from valuation!). */
  avgCostPaise: number | null;
  retailPricePaise: number | null;
  wholesalePricePaise: number | null;
  archived?: boolean;
}

/** Phase 10 read-only stock adjustment record */
export interface ReportStockAdjustment {
  id: string;
  date: string;
  sku: string;
  productName: string;
  kind: "opening" | "add" | "reduce" | "correction";
  deltaQty: number | null;
  reason: string;
}

/** Phase 14 opening customer due item for exact FIFO aging reconciliation */
export interface ReportOpeningDueItem {
  id: string;
  partyId: string;
  partyName: string;
  /** YYYY-MM-DD of original debt; null when age is unknown */
  date: string | null;
  label: string;
  /** Positive = due owed; negative = advance/credit */
  amountPaise: number;
}

/** Phase 15 read-only damaged stock record (mutually exclusive resolution!) */
export interface ReportDamagedStockRecord {
  id: string;
  date: string;
  sku: string;
  productName: string;
  category: ReportProductCatalogItem["category"];
  unit: string;
  quantity: number;
  reason: string;
  resolution: "pending" | "repaired" | "returned_to_supplier" | "disposed";
  /** Unit cost snapshot at damage time; null if unknown */
  unitCostPaise: number | null;
}

export interface ReportDailyOpeningCash {
  date: string;
  /** null means opening cash was not recorded for that day */
  openingCashPaise: number | null;
}

/**
 * Opening balances BEFORE the first sample transaction date so as-of-date
 * receivables and payables reconcile deterministically.
 */
export interface ReportsOpeningBalances {
  receivablesPaise: number;
  supplierPayablesPaise: number;
  carrierPayablesPaise: number;
}

/**
 * Read-only dataset contract matching future Phase 10, 11, 12, 13, 14, and 15 adapters.
 */
export interface ReportsDataset {
  /** Shop reference "today" date in YYYY-MM-DD (Asia/Kolkata). */
  referenceToday: string;
  timezone: "Asia/Kolkata";
  isDemoData: boolean;
  openingBalances: ReportsOpeningBalances;
  products: readonly ReportProductCatalogItem[];
  sales: readonly ReportSaleInvoice[];
  salesReturns: readonly ReportSalesReturn[];
  customerCollections: readonly ReportCustomerCollection[];
  purchases: readonly ReportPurchaseBill[];
  purchaseReturns: readonly ReportPurchaseReturn[];
  supplierPayments: readonly ReportSupplierPayment[];
  carrierPayments: readonly ReportCarrierPayment[];
  otherCashMovements: readonly ReportOtherCashMovement[];
  /** Optional Phase 16.2 read-only extensions */
  inventorySnapshot?: readonly ReportInventorySnapshotItem[];
  stockAdjustments?: readonly ReportStockAdjustment[];
  customerOpeningDues?: readonly ReportOpeningDueItem[];
  supplierOpeningDues?: readonly ReportOpeningDueItem[];
  damagedStock?: readonly ReportDamagedStockRecord[];
  dailyOpeningCash?: readonly ReportDailyOpeningCash[];
}

export interface ReportsDataAdapters {
  /** Optional Phase 10–15 unified read-only dataset provider */
  dataset?: ReportsDataset;
  /** Optional external Phase 10 stock snapshot map (read-only) */
  stockQtyBySku?: ReadonlyMap<string, number | null>;
}

export interface DrilldownTransaction {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  amountPaise: number;
  badge?: string;
  sensitive?: boolean;
}
