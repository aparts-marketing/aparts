import type { UserRole } from "../more/menuConfig.ts";

export type { UserRole };

export type ReturnCondition =
  "good" | "damaged" | "defective" | "pending_inspection";

export const RETURN_CONDITION_LABELS: Record<ReturnCondition, string> = {
  good: "Good Condition",
  damaged: "Damaged",
  defective: "Defective",
  pending_inspection: "Pending Inspection",
};

export const RETURN_REASONS = [
  "Wrong Product",
  "Incorrect Model",
  "Compatibility Issue",
  "Manufacturing Defect",
  "Damaged Product",
  "Customer Requirement Changed",
  "Billing Error",
  "Other",
] as const;

export type ReturnReason = (typeof RETURN_REASONS)[number];

/** Phase 15.2 resolution options prepared during review (no execution in 15.1). */
export type ReturnResolutionOption =
  "cash_refund" | "upi_refund" | "credit_adjustment" | "product_exchange";

export const RETURN_RESOLUTION_LABELS: Record<ReturnResolutionOption, string> =
  {
    cash_refund: "Cash Refund",
    upi_refund: "UPI Refund",
    credit_adjustment: "Credit Balance Adjustment",
    product_exchange: "Product Exchange",
  };

export type ReturnRecordStatus = "pending_resolution" | "resolved" | "draft";

/** Phase 13 / Phase 12 read-only invoice line item projection */
export interface ReturnableInvoiceLine {
  lineId: string;
  sku: string;
  productName: string;
  photo: number | string | null;
  trackingMode: "counted" | "manual";
  unit: string;
  originalQty: number;
  previouslyReturnedQty: number;
  /** Original unit selling price in integer paise (NEVER current catalog price!) */
  originalUnitPricePaise: number;
  /** originalQty * originalUnitPricePaise */
  originalGrossPaise: number;
  /** Total item + proportionally allocated bill discount in integer paise */
  allocatedDiscountPaise: number;
  /** Actual net line amount paid/billed = originalGrossPaise - allocatedDiscountPaise */
  originalNetPaise: number;
  /** Cumulative net paise already returned on prior confirmed returns */
  previouslyReturnedNetPaise: number;
}

/** Phase 13 / Phase 12 read-only posted invoice projection */
export interface ReturnableInvoice {
  id: string;
  invoiceNumber: string;
  /** YYYY-MM-DD in shop local timezone */
  date: string;
  priceMode: "retail" | "wholesale";
  status: "posted" | "cancelled";
  customerId: string;
  customerName: string;
  customerPhone: string;
  isWalkIn: boolean;
  paymentMethod: "cash" | "upi" | "credit" | "partial" | "mixed";
  grandTotalPaise: number;
  cashPaidPaise: number;
  upiPaidPaise: number;
  /** Current unpaid outstanding balance on this invoice */
  invoiceOutstandingPaise: number;
  lines: readonly ReturnableInvoiceLine[];
}

export interface ConditionSplit {
  good: number;
  damaged: number;
  defective: number;
  pending_inspection: number;
}

export interface ReturnPhotoRef {
  id: string;
  name: string;
  thumbnailUrl: string;
  sizeBytes: number;
}

export interface ReturnDraftLine {
  lineId: string;
  sku: string;
  productName: string;
  selected: boolean;
  returnQty: number;
  conditions: ConditionSplit;
  reason: ReturnReason | "";
  notes: string;
  photos: ReturnPhotoRef[];
}

export interface ReturnDraft {
  id: string;
  invoiceId: string | null;
  lines: ReturnDraftLine[];
  preferredResolution: ReturnResolutionOption | null;
  updatedAt: string;
}

/** Existing completed/pending return record displayed on Sales Returns dashboard */
export interface SalesReturnRecord {
  id: string;
  returnRef: string;
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  date: string;
  totalQty: number;
  amountPaise: number;
  status: Exclude<ReturnRecordStatus, "draft">;
  reasonSummary: string;
  resolutionPlanned?: ReturnResolutionOption;
  isRefunded: boolean;
}

/** Integration adapter contract for Phases 10, 12, 13, 14 & 16 */
export interface SalesReturnsAdapters {
  /** Phase 13 posted sales invoices (read-only) */
  invoices?: readonly ReturnableInvoice[];
  /** Existing return records (read-only) */
  existingReturns?: readonly SalesReturnRecord[];
  /** Preselect an invoice when launched from Phase 13 Sales Details */
  preselectedInvoiceId?: string;
  /** Optional Phase 15.2 continuation hook */
  onContinueToResolution?: (
    draft: ReturnDraft,
    totalReturnPaise: number,
  ) => void;
}
