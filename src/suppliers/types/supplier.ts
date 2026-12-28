/**
 * Supplier Management data model aligned with the proposed `parties` + `accounts`
 * architecture (a single party may eventually hold customer, supplier, and/or
 * carrier accounts separately).
 *
 * Sensitive financial aggregates (purchase totals, payments, outstanding dues)
 * are strictly separated from contact records and derived from immutable
 * sample financial entries in integer INR paise.
 */

export type SupplierViewerRole = "owner" | "employee";

export type SupplierAccountKind = "supplier" | "customer" | "carrier";

export type SupplierBalanceStatus =
  "outstanding" | "paid" | "credit" | "no_history";

export type SupplierArchiveFilter = "active" | "archived" | "all";

export type SupplierSortOption =
  | "name_asc"
  | "name_desc"
  | "recently_added"
  | "recently_purchased"
  | "highest_due";

/**
 * Contact-only Supplier record persisted in preview storage
 * (`aparts.preview.suppliers.v1`). Intentionally excludes balances & costs.
 */
export interface SupplierRecord {
  /** Stable unique supplier account ID (never regenerated on edit). */
  id: string;
  /** Future FK linking to shared `parties` identity table. */
  partyId: string;
  /** Account role within the shared party model. */
  accountKind: "supplier";
  /** Additional future account roles held by this same party (read-only metadata). */
  linkedPartyRoles?: readonly SupplierAccountKind[];
  businessName: string;
  contactPerson?: string;
  primaryPhone: string;
  /** Normalized canonical digits used strictly for duplicate detection & search. */
  primaryPhoneKey: string;
  alternativePhone?: string;
  location: string;
  district?: string;
  state?: string;
  pinCode?: string;
  address?: string;
  email?: string;
  notes?: string;
  archived: boolean;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Separate sample purchase bill entry (integer INR paise, read-only fixture).
 */
export interface SupplierSamplePurchaseBill {
  id: string;
  supplierId: string;
  billRef: string;
  billDate: string; // ISO YYYY-MM-DD
  /** Total payable to supplier (items + supplier freight only) in integer paise. */
  totalPayablePaise: number;
}

/**
 * Separate sample payment allocation made against a supplier account (integer paise).
 */
export interface SupplierSamplePayment {
  id: string;
  supplierId: string;
  paymentDate: string; // ISO YYYY-MM-DD
  amountPaise: number;
}

/**
 * Owner-only derived financial projection computed from purchase & payment fixtures.
 * Never persisted inside contact storage and never editable via the contact form.
 */
export interface SupplierFinancialSummary {
  supplierId: string;
  totalPurchasedPaise: number;
  totalPaidPaise: number;
  /** Signed balance (totalPurchasedPaise - totalPaidPaise); negative = Supplier Credit. */
  netBalancePaise: number;
  /** Derived strictly as max(0, totalPurchasedPaise - totalPaidPaise). */
  outstandingPaise: number;
  /** Derived strictly as max(0, totalPaidPaise - totalPurchasedPaise). */
  creditPaise: number;
  purchaseCount: number;
  paymentCount: number;
  lastPurchaseDate: string | null;
  lastPaymentDate: string | null;
  status: SupplierBalanceStatus;
}

/**
 * View model combining contact record with optional owner-only financial summary.
 * When `role === "employee"`, `financials` MUST be `undefined`.
 */
export interface SupplierViewItem {
  supplier: SupplierRecord;
  financials?: SupplierFinancialSummary;
}

export interface SupplierFormValues {
  businessName: string;
  contactPerson: string;
  primaryPhone: string;
  alternativePhone: string;
  location: string;
  district: string;
  state: string;
  pinCode: string;
  address: string;
  email: string;
  notes: string;
}

export type SupplierFormFieldKey = keyof SupplierFormValues;

export interface SupplierFilterState {
  status: SupplierArchiveFilter;
  balanceStatus: "all" | SupplierBalanceStatus;
  district: string;
}

export interface SupplierDirectorySummary {
  totalSuppliers: number;
  activeSuppliers: number;
  archivedSuppliers: number;
  /** Owner-only count of active suppliers with outstandingPaise > 0. */
  suppliersWithDuesCount?: number;
  /** Owner-only sum of outstanding dues across active suppliers in integer paise. */
  totalOutstandingPaise?: number;
}

export interface SupplierDuplicateMatch {
  supplier: SupplierRecord;
  matchType: "exact" | "potential";
  reasons: readonly ("name" | "phone" | "location" | "similar_name")[];
}

export interface CreateSupplierInput extends SupplierFormValues {
  /** Optional idempotency token preventing duplicate creation on rapid double submit. */
  submissionId?: string;
}

export interface UpdateSupplierInput extends SupplierFormValues {
  id: string;
}

export type SupplierDetailsTab =
  "overview" | "purchases" | "payments" | "ledger";

export type SupplierPaymentMethod = "Cash" | "UPI" | "Bank Transfer";

export type PurchasePaymentStatus = "paid" | "partial" | "unpaid";

export type FreightPayeeKind = "supplier" | "external_carrier";

export type LedgerDatePreset =
  "all" | "today" | "last_7_days" | "this_month" | "last_month" | "custom";

export interface PurchaseBillLineItem {
  id: string;
  sku: string;
  name: string;
  /** Optional sprite sheet index (0–15 into /parts.png) for thumbnail preview. */
  photoIndex?: number;
  billedQty: number;
  receivedQty: number;
  unitCostPaise: number;
}

export interface PurchaseFreightEntry {
  id: string;
  payeeKind: FreightPayeeKind;
  payeeName: string;
  amountPaise: number;
  notes?: string;
}

export interface SupplierPurchaseBill {
  id: string;
  supplierId: string;
  /** Supplier bill number (may be reused by different suppliers). */
  billRef: string;
  billDate: string; // ISO YYYY-MM-DD
  /** Explicit payment due date (bills are NEVER marked overdue without this). */
  dueDate?: string;
  lines: readonly PurchaseBillLineItem[];
  freight?: readonly PurchaseFreightEntry[];
  notes?: string;
}

export interface PaymentAllocation {
  purchaseId: string;
  amountPaise: number;
}

export interface SupplierPaymentRecord {
  id: string;
  supplierId: string;
  paymentDate: string; // ISO YYYY-MM-DD
  paymentTime?: string; // HH:mm
  method: SupplierPaymentMethod;
  reference: string;
  amountPaise: number;
  allocations: readonly PaymentAllocation[];
  notes?: string;
}

/**
 * Separate external carrier payment fixture.
 * Kept strictly isolated from supplier payable, payments tab, and ledger.
 */
export interface ExternalCarrierPaymentRecord {
  id: string;
  purchaseId: string;
  carrierName: string;
  paymentDate: string;
  method: SupplierPaymentMethod;
  reference: string;
  amountPaise: number;
}

export interface DerivedPurchaseBill {
  bill: SupplierPurchaseBill;
  itemCount: number;
  totalBilledQty: number;
  totalReceivedQty: number;
  productSubtotalPaise: number;
  supplierFreightPaise: number;
  externalFreightPaise: number;
  supplierPayablePaise: number;
  totalAcquisitionCostPaise: number;
  landedUnitCostPaise: number | null;
  paidPaise: number;
  balanceDuePaise: number;
  paymentStatus: PurchasePaymentStatus;
  payments: SupplierPaymentRecord[];
  isOverdue: boolean;
}

export interface SupplierLedgerEntry {
  id: string;
  date: string;
  kind: "purchase" | "payment";
  description: string;
  reference: string;
  dueAddedPaise: number;
  dueReducedPaise: number;
  runningBalancePaise: number;
  sourceId: string;
}

export interface SupplierLedgerResult {
  openingBalancePaise: number;
  closingBalancePaise: number;
  periodDueAddedPaise: number;
  periodPaidPaise: number;
  entries: SupplierLedgerEntry[];
  dateRange: { start: string | null; end: string | null };
}

export interface OutstandingBillRow {
  derived: DerivedPurchaseBill;
  daysOutstanding: number;
  isOverdue: boolean;
}

export interface FrequentSupplierProduct {
  sku: string;
  name: string;
  photoIndex?: number;
  billCount: number;
  totalQty: number;
  lastPurchasedDate: string;
  lastUnitCostPaise: number;
}

export interface SupplierTransactionsBundle {
  bills: SupplierPurchaseBill[];
  payments: SupplierPaymentRecord[];
}

/**
 * Replaceable repository interface so the preview mock adapter can be swapped
 * cleanly with the shared Dexie/API repository during main-app integration.
 */
export interface SupplierRepository {
  listSuppliers(): Promise<SupplierRecord[]>;
  getFinancialSummaries(
    supplierIds: readonly string[],
  ): Promise<Record<string, SupplierFinancialSummary>>;
  getSupplierTransactions?(
    supplierId: string,
  ): Promise<SupplierTransactionsBundle>;
  createSupplier(input: CreateSupplierInput): Promise<SupplierRecord>;
  updateSupplier(input: UpdateSupplierInput): Promise<SupplierRecord>;
  archiveSupplier(id: string): Promise<SupplierRecord>;
  restoreSupplier(id: string): Promise<SupplierRecord>;
}
