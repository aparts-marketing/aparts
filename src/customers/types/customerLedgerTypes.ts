/**
 * Customer Details, Opening Balance, Bills, Receipts & Ledger domain types.
 *
 * All monetary amounts are strictly stored as integer INR paise.
 * Historical snapshots and reference-only migration records never mutate or
 * double-count posted balances.
 */

export type BillMode = "retail" | "wholesale";
export type BillPostingStatus = "posted" | "cancelled";
export type BillPaymentStatus =
  "paid" | "partially_paid" | "unpaid" | "cancelled";
export type ReceiptPaymentMethod = "Cash" | "UPI";

export type LedgerEntryType =
  | "opening_balance"
  | "credit_sale"
  | "payment_received"
  | "return_credit"
  | "approved_adjustment";

export type LedgerDatePreset =
  | "all"
  | "today"
  | "last_7_days"
  | "this_month"
  | "last_month"
  | "this_fy"
  | "custom";

export type CustomerDetailsTab =
  "overview" | "bills" | "payments" | "ledger" | "products";

export interface CustomerOpeningBalanceRecord {
  id: string;
  accountId: string;
  /** Stable generated reference (e.g. OB-0001). */
  reference: string;
  /** Positive integer amount in INR paise. */
  amountPaise: number;
  /** Effective date in YYYY-MM-DD (no future dates allowed). */
  asOfDate: string;
  /** Optional external reference (e.g. old register page number). */
  customReference: string;
  notes: string;
  /** ISO creation timestamp. */
  createdAt: string;
  /** Idempotency token preventing duplicate submission/confirmation. */
  submissionId: string;
  /** True when seeded/migration record; read-only once posted. */
  immutable: true;
}

export interface CustomerBillLineSnapshot {
  sku: string;
  productName: string;
  brand?: string;
  model?: string;
  /** Optional /parts.png sprite index (0–15) for thumbnail display. */
  photoIndex?: number;
  quantity: number;
  /** Original unit selling price snapshot in paise (never purchase cost). */
  unitPricePaise: number;
  /** Line-level discount in paise. */
  itemDiscountPaise: number;
}

export interface CustomerBillRecord {
  id: string;
  billNumber: string;
  accountId: string;
  /** ISO timestamp when originally billed. */
  soldAt: string;
  mode: BillMode;
  status: BillPostingStatus;
  /**
   * True for pre-migration bills imported strictly for historical reference.
   * Reference-only bills NEVER enter the ledger or change outstanding balance.
   */
  isHistoricalReference?: boolean;
  /** Frozen customer identity snapshot at the time of sale. */
  customerSnapshot: {
    displayName: string;
    reference: string;
    phone: string;
    location: string;
  };
  lines: readonly CustomerBillLineSnapshot[];
  /** Bill-level discount in paise (distinct from unpaid credit). */
  billDiscountPaise: number;
  /** Signed round-off in paise. */
  roundOffPaise: number;
  /** Reconciled net bill total in paise (subtotal - discounts + round-off). */
  netAmountPaise: number;
  /** Optional note. */
  notes?: string;
}

export interface CustomerReceiptAllocation {
  targetType: "opening_balance" | "bill";
  targetId: string;
  targetReference: string;
  /** Positive integer amount allocated in paise. */
  amountPaise: number;
}

export type ReceiptSource =
  "debt_collection" | "immediate_sale" | "historical_reference";

export type ReceiptStatus = "posted" | "draft" | "failed" | "reversed";

export interface CustomerReceiptRecord {
  id: string;
  reference: string;
  accountId: string;
  receivedAt: string;
  /** Full receipt amount in paise (counted ONCE even with multiple allocations). */
  amountPaise: number;
  method: ReceiptPaymentMethod;
  /** Distinguishes debt collection receipts from immediate checkout receipts. */
  source?: ReceiptSource;
  /** Defaults to "posted" when omitted on legacy records. */
  status?: ReceiptStatus;
  transactionReference?: string;
  notes?: string;
  isHistoricalReference?: boolean;
  allocations: readonly CustomerReceiptAllocation[];
  /** Idempotency token preventing duplicate receipt creation on double-click or reload. */
  operationId?: string;
  /** Actor who recorded the payment (e.g. "Shop Owner"). */
  actor?: string;
  /** ISO timestamp when receipt was created. */
  createdAt?: string;
  /** Frozen customer balance before this payment (in paise). */
  previousBalancePaise?: number;
  /** Frozen customer balance immediately after this payment (in paise). */
  newBalancePaise?: number;
  /** Frozen customer identity snapshot captured when receipt was recorded. */
  customerSnapshot?: {
    displayName: string;
    reference: string;
    phone: string;
    location: string;
  };
  immutable?: boolean;
}

export interface CustomerReturnLine {
  sku: string;
  quantity: number;
}

export interface CustomerOtherCreditRecord {
  id: string;
  accountId: string;
  kind: "return_credit" | "approved_adjustment";
  reference: string;
  occurredAt: string;
  description: string;
  /**
   * For return_credit: positive credit reducing customer balance.
   * For approved_adjustment: signed delta (+ increases due, - reduces due).
   */
  amountPaise: number;
  billId?: string;
  returnedLines?: readonly CustomerReturnLine[];
  notes?: string;
}

export interface CustomerBillView extends CustomerBillRecord {
  itemCount: number;
  totalQuantity: number;
  subtotalPaise: number;
  totalItemDiscountsPaise: number;
  amountReceivedPaise: number;
  returnCreditPaise: number;
  remainingBalancePaise: number;
  paymentStatus: BillPaymentStatus;
  payments: Array<{
    receiptId: string;
    receiptReference: string;
    receivedAt: string;
    method: ReceiptPaymentMethod;
    allocatedPaise: number;
  }>;
}

export interface CustomerLedgerEntry {
  id: string;
  accountId: string;
  occurredAt: string;
  /** Deterministic tie-breaker sequence for same-timestamp ordering. */
  sequence: number;
  type: LedgerEntryType;
  description: string;
  reference: string;
  dueAddedPaise: number;
  amountReceivedPaise: number;
  otherCreditPaise: number;
  /** Running balance after this entry (NEVER silently clamped to 0). */
  runningBalancePaise: number;
  sourceKind: "opening_balance" | "bill" | "receipt" | "other_credit";
  sourceId: string;
}

export interface LedgerPeriodSummary {
  openingBalancePaise: number;
  totalDueAddedPaise: number;
  totalReceivedPaise: number;
  totalOtherCreditsPaise: number;
  closingBalancePaise: number;
  entries: CustomerLedgerEntry[];
}

export interface OutstandingDebtItem {
  targetType: "opening_balance" | "bill";
  targetId: string;
  reference: string;
  originalDate: string;
  originalAmountPaise: number;
  amountReceivedPaise: number;
  remainingPaise: number;
  daysOutstanding: number;
}

export interface CustomerProductPurchaseItem {
  billId: string;
  billNumber: string;
  soldAt: string;
  quantity: number;
  returnedQuantity: number;
  netQuantity: number;
  unitPricePaise: number;
}

export interface CustomerProductHistoryEntry {
  sku: string;
  productName: string;
  brand?: string;
  model?: string;
  photoIndex?: number;
  totalQuantity: number;
  returnedQuantity: number;
  netQuantity: number;
  purchaseCount: number;
  lastPurchaseAt: string;
  lastUnitPricePaise: number;
  purchases: CustomerProductPurchaseItem[];
}

export interface CustomerDetailsFinancials {
  accountId: string;
  /** Reconciled closing balance = Opening Dues + Posted Sales - Receipts - Credits +/- Adjustments. */
  outstandingPaise: number;
  openingDuesPaise: number;
  totalSalesPaise: number;
  totalReceivedPaise: number;
  totalReturnCreditsPaise: number;
  totalAdjustmentsPaise: number;
  lastPurchaseAt: string | null;
  lastPaymentAt: string | null;
  outstandingBillCount: number;
  remainingOpeningDuePaise: number;
  oldestOutstandingDate: string | null;
  needsCreditReview: boolean;
  hasOpeningBalance: boolean;
  hasPostedTransactions: boolean;
  openingBalances: CustomerOpeningBalanceRecord[];
  bills: CustomerBillView[];
  historicalReferenceBills: CustomerBillRecord[];
  receipts: CustomerReceiptRecord[];
  otherCredits: CustomerOtherCreditRecord[];
  ledgerEntries: CustomerLedgerEntry[];
  outstandingItems: OutstandingDebtItem[];
  productHistory: CustomerProductHistoryEntry[];
}

export interface LedgerDataset {
  openingBalances: readonly CustomerOpeningBalanceRecord[];
  bills: readonly CustomerBillRecord[];
  receipts: readonly CustomerReceiptRecord[];
  otherCredits: readonly CustomerOtherCreditRecord[];
}
