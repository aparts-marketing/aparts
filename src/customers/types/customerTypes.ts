/**
 * Customer Management domain types.
 *
 * Keeps core concepts strictly separated for compatibility with the shared
 * Parties & Accounts architecture:
 * - Party identity (partyId) — one party may hold customer, supplier, or carrier accounts.
 * - Customer account (accountId, reference, customerType, status).
 * - Contact details (persisted separately from financial data).
 * - Financial transactions & calculated balances (owner-only, never stored in contact storage).
 */

export type CustomerType = "wholesale" | "retail";
export type CustomerStatus = "active" | "archived";
export type CustomerUserRole = "owner" | "admin";

export type CustomerBalanceStatus =
  "outstanding" | "settled" | "credit_review" | "no_transactions";

export type CustomerTypeFilter = "all" | CustomerType;
export type CustomerStatusFilter = "active" | "archived" | "all";
export type CustomerBalanceFilter = "all" | CustomerBalanceStatus;

export type CustomerSortOption =
  | "name_asc"
  | "name_desc"
  | "recently_added"
  | "recently_purchased"
  | "highest_outstanding"
  | "lowest_outstanding";

/** Non-sensitive contact & account record persisted for the prototype preview. */
export interface CustomerRecord {
  /** Stable internal party UUID (shared across future customer/supplier/carrier accounts). */
  partyId: string;
  /** Stable internal customer account UUID (never derived from array length). */
  accountId: string;
  /** Human-readable stable reference (e.g. CUS-0001). Never reused when archived. */
  reference: string;
  /** Customer classification (separate from billing price mode). */
  customerType: CustomerType;
  /** Active or archived (never permanently deleted). */
  status: CustomerStatus;
  /** Shop name (required for wholesale; optional for retail). */
  shopName: string;
  /** Individual / retail customer name (required for retail; optional for wholesale). */
  customerName: string;
  /** Owner or primary contact person (optional for wholesale). */
  contactPerson: string;
  /** Raw entered primary phone (kept for display). */
  primaryPhone: string;
  /** Digits-only normalized primary phone (10 digits for mobile, STD+num for landline). */
  primaryPhoneNormalized: string;
  /** Optional alternative phone number. */
  alternativePhone: string;
  /** Digits-only normalized alternative phone. */
  alternativePhoneNormalized: string;
  /** Town / city locality (required for wholesale; optional for retail). */
  location: string;
  /** Optional street/building address. */
  address: string;
  /** Optional district (e.g. Malappuram, Kozhikode, Thrissur). */
  district: string;
  /** Optional state (defaults visually to Kerala in helper hints). */
  state: string;
  /** Optional 6-digit Indian PIN code. */
  pinCode: string;
  /** Optional email address. */
  email: string;
  /** Optional internal notes (non-financial). */
  notes: string;
  /** ISO timestamp when registered. */
  createdAt: string;
  /** ISO timestamp when contact record was last updated. */
  updatedAt: string;
  /** ISO timestamp when archived, or null when active. */
  archivedAt: string | null;
}

/**
 * Fictional transaction fixture types (stored strictly separately from
 * CustomerRecord contact storage and exposed only to authorized owners).
 */
export type CustomerTransactionKind =
  "opening_due" | "sale_credit" | "sale_paid" | "receipt" | "return_credit";

export interface CustomerTransactionFixture {
  id: string;
  /** Links to CustomerRecord.accountId. */
  accountId: string;
  kind: CustomerTransactionKind;
  /** Positive integer amount in INR paise. */
  amountPaise: number;
  /** ISO date/timestamp of transaction. */
  occurredAt: string;
  /** Reference label (e.g. OPN-01, INV-1012, RCT-204). */
  reference: string;
}

/** Owner-only read-only balance summary derived strictly from transactions. */
export interface CustomerFinancialSummary {
  accountId: string;
  /** Total debits (opening dues + credit sales) minus credits (receipts + return credits), in paise. */
  outstandingPaise: number;
  totalBilledPaise: number;
  totalReceivedPaise: number;
  transactionCount: number;
  hasTransactions: boolean;
  lastPurchaseAt: string | null;
  balanceStatus: CustomerBalanceStatus;
}

/** Directory view projection strictly omitting financial fields for employees. */
export interface CustomerViewItem {
  customer: CustomerRecord;
  /** Display title: shopName for wholesale (fallback customerName), customerName for retail. */
  displayName: string;
  /** Owner-only derived financial summary; ALWAYS null when role !== "owner". */
  financial: CustomerFinancialSummary | null;
}

export interface CustomerFormValues {
  customerType: CustomerType;
  shopName: string;
  customerName: string;
  contactPerson: string;
  primaryPhone: string;
  alternativePhone: string;
  location: string;
  address: string;
  district: string;
  state: string;
  pinCode: string;
  email: string;
  notes: string;
}

export type CustomerFormErrors = Partial<
  Record<keyof CustomerFormValues, string>
>;

export type DuplicateSeverity = "exact" | "similar";

export interface CustomerDuplicateMatch {
  customer: CustomerRecord;
  displayName: string;
  severity: DuplicateSeverity;
  reasons: string[];
}

export interface CustomerFilterState {
  query: string;
  type: CustomerTypeFilter;
  status: CustomerStatusFilter;
  balance: CustomerBalanceFilter;
  sort: CustomerSortOption;
}

export interface CustomerSummaryMetrics {
  totalCustomers: number;
  wholesaleCustomers: number;
  retailCustomers: number;
  /** Null when viewer is not authorized to see financial counts. */
  customersWithOutstanding: number | null;
  /** Null when viewer is not authorized to see total receivables. */
  totalOutstandingPaise: number | null;
}
