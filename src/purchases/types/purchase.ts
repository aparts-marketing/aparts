/**
 * Phase 11.3 — New Purchase Entry data model.
 *
 * Strictly uses integer INR paise for all monetary amounts.
 * Empty/unknown rates remain `null` (NEVER coerced to `0`).
 * Drafts never mutate stock, supplier outstanding, or ledger records.
 */

export type FreightPayeeType = "none" | "supplier" | "external_carrier";

export type PurchaseDraftStatus = "draft" | "ready_for_receipt";

export interface PurchaseLineItem {
  /** Stable unique line ID (never derived from array index). */
  id: string;
  /** Internal product ID or SKU reference. */
  productSku: string;
  productName: string;
  /** Optional sprite index (0–15) or temporary session-only photo key (never Base64 in localStorage). */
  photoIndex?: number | null;
  /** True when created inline inside this preview session (not yet in shared Dexie catalog). */
  isPreviewCreatedProduct?: boolean;
  /** Category label for display only. */
  category?: string;
  /** Positive whole-number billed quantity string while editing (parsed to integer in calculations). */
  quantityInput: string;
  /** Raw decimal INR input string (empty string = unknown `null`; "0" = explicit zero cost). */
  unitRateInput: string;
  /** True once user explicitly confirms a zero-cost line item. */
  zeroCostConfirmed?: boolean;
}

export interface PurchaseTransportation {
  payeeType: FreightPayeeType;
  /** Raw decimal INR input string (empty = unset). */
  amountInput: string;
  carrierName: string;
  carrierPhone: string;
  notes: string;
}

export interface PurchaseDraftRecord {
  /** Stable unique draft ID. */
  id: string;
  /** Generated unique internal reference (e.g. PO-DRAFT-20261228-A1B2). */
  internalRef: string;
  status: PurchaseDraftStatus;
  /** Selected active supplier ID (empty string when unselected). */
  supplierId: string;
  /** Snapshot display name so drafts list renders immediately even before lookup. */
  supplierName: string;
  /** Supplier's invoice / bill number (may be reused across different suppliers). */
  billNumber: string;
  /** ISO YYYY-MM-DD (defaults to today in Indian Standard Time). */
  billDate: string;
  items: PurchaseLineItem[];
  transportation: PurchaseTransportation;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalculatedPurchaseLine {
  lineId: string;
  productSku: string;
  productName: string;
  quantity: number;
  /** Unit purchase rate in integer paise (null when unset/invalid). */
  unitRatePaise: number | null;
  /** Quantity × Unit Rate in integer paise. */
  lineSubtotalPaise: number;
  /** Deterministically allocated proportional freight in integer paise. */
  allocatedFreightPaise: number;
  /** Line Subtotal + Allocated Freight in integer paise. */
  landedLineCostPaise: number;
  /** Exact landed unit cost in integer paise (rounded to nearest paisa for display). */
  landedUnitCostPaise: number | null;
  /** True when landedLineCostPaise is not evenly divisible by quantity. */
  hasFractionalUnitCost: boolean;
}

export interface PurchaseCostSummary {
  lineCount: number;
  totalPieces: number;
  productSubtotalPaise: number;
  freightPayeeType: FreightPayeeType;
  transportationPaise: number;
  totalAcquisitionCostPaise: number;
  supplierPayablePaise: number;
  carrierPayablePaise: number;
  allocatedFreightTotalPaise: number;
  lines: CalculatedPurchaseLine[];
}

export interface PurchaseValidationErrors {
  supplierId?: string;
  billNumber?: string;
  billDate?: string;
  duplicateBill?: string;
  items?: string;
  lineErrors: Record<
    string,
    {
      quantity?: string;
      unitRate?: string;
      zeroCost?: string;
    }
  >;
  transportationAmount?: string;
  carrierName?: string;
  carrierPhone?: string;
}

export interface PurchaseCatalogItem {
  sku: string;
  name: string;
  category: string;
  photo: number | string | null;
  brand?: string;
  modelNumber?: string;
  compatibleModels?: readonly string[];
  capacity?: string;
  size?: string;
  material?: string;
  stockSummary: string;
  /** Owner-only last known purchase rate derived from sample bills (null when unknown). */
  lastPurchaseRatePaise: number | null;
  archived?: boolean;
  isPreviewCreated?: boolean;
}

/**
 * Replaceable purchase draft repository interface (isolated localStorage preview today;
 * shared Dexie/API adapter during main-app integration).
 */
export interface PurchaseDraftRepository {
  listDrafts(): Promise<PurchaseDraftRecord[]>;
  getDraft(id: string): Promise<PurchaseDraftRecord | null>;
  saveDraft(draft: PurchaseDraftRecord): Promise<PurchaseDraftRecord>;
  deleteDraft(id: string): Promise<void>;
}
