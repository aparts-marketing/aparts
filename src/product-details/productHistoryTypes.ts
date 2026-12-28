import type { UserRole } from "../more/menuConfig.ts";
import type { ProductDetailsRecord } from "./types.ts";

export type ProductHistoryTab =
  | "all"
  | "purchases"
  | "sales"
  | "stock_movements"
  | "price_changes"
  | "product_updates";

export type ProductActivityType =
  | "product_created"
  | "product_updated"
  | "opening_stock"
  | "purchase_received"
  | "sale_completed"
  | "sales_return"
  | "purchase_return"
  | "stock_adjustment"
  | "damaged_stock"
  | "price_updated"
  | "product_archived"
  | "product_restored";

export type ProductHistoryDatePreset =
  "all" | "today" | "last_7_days" | "last_30_days" | "custom";

export type ProductHistorySortOrder = "newest" | "oldest";

export type ProductPriceHistoryType =
  "retail" | "wholesale" | "mrp" | "purchase";

export type ProductHistorySource = "sample" | "recorded";

export interface ProductHistoryFieldDiff {
  /** Machine key for privacy filtering (e.g. "purchasePricePaise", "internalNotes"). */
  field: string;
  /** Human-readable label shown in UI. */
  label: string;
  previousValue: string;
  nextValue: string;
}

export interface ProductHistoryEntry {
  /** Stable unique ID used for deduplication and deterministic sorting. */
  id: string;
  sku: string;
  activityType: ProductActivityType;
  /** ISO 8601 UTC timestamp. */
  timestamp: string;
  /** Human-readable reference (e.g. PUR-2026-014, INV-1042, ADJ-009). */
  referenceNumber?: string | null;
  /** Clearly separates fictional sample history from real recorded edits/actions. */
  source: ProductHistorySource;
  staffMember?: string | null;
  notesOrReason?: string | null;

  // --- Stock movement fields (applicable only to stock-affecting events) ---
  movementDirection?: "in" | "out" | "level_change" | null;
  /** Signed delta for counted stock (positive = In, negative = Out). Never invented for manual stock. */
  quantityChanged?: number | null;
  previousQty?: number | null;
  updatedQty?: number | null;
  previousManualLevel?: string | null;
  updatedManualLevel?: string | null;
  unit?: string | null;
  /** True when resulting stock requires review (e.g., negative counted stock). */
  needsReview?: boolean;

  // --- Purchase / Sale fields ---
  partyName?: string | null;
  receiptStatus?: string | null;
  returnStatus?: string | null;
  /** Purchase rate or selling unit price in integer INR paise. */
  unitRatePaise?: number | null;
  discountPaise?: number | null;
  totalAmountPaise?: number | null;
  /** True when monetary values on this event are owner-only (purchase cost/total). */
  isOwnerOnlyFinancial?: boolean;

  // --- Price change fields ---
  priceType?: ProductPriceHistoryType | null;
  previousPricePaise?: number | null;
  newPricePaise?: number | null;

  // --- Product update / lifecycle diffs (never stores image blobs/base64) ---
  changes?: readonly ProductHistoryFieldDiff[];

  /** Route path to original transaction details ONLY when genuinely implemented. */
  originalRoute?: string | null;
}

export interface ProductHistoryFilterState {
  tab: ProductHistoryTab;
  activityType: ProductActivityType | "all";
  searchQuery: string;
  datePreset: ProductHistoryDatePreset;
  customStartDate: string; // YYYY-MM-DD (Indian local date)
  customEndDate: string; // YYYY-MM-DD (Indian local date)
  sortOrder: ProductHistorySortOrder;
}

export interface ProductHistoryFilterResult {
  entries: ProductHistoryEntry[];
  totalVisibleForRole: number;
  hasActiveFilters: boolean;
}

export interface ProductArchiveMutationResult {
  record: ProductDetailsRecord;
  historyEntry: ProductHistoryEntry;
}

export interface ProductHistoryPermissionsInput {
  role: UserRole;
  hideFinancialAmounts?: boolean;
}
