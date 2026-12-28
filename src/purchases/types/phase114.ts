/**
 * Phase 11.4 — Goods Receipt, Weighted Average Cost, Supplier & Carrier Payments,
 * and Unified Purchase Management data model.
 *
 * Strictly integer INR paise. Unknown historical costs stay `null` (NEVER 0).
 * External carrier obligations stay strictly isolated from supplier payables.
 */

import type {
  PurchasePaymentStatus,
  SupplierPaymentMethod,
} from "../../suppliers/types/supplier.ts";
import type { FreightPayeeType } from "./purchase.ts";

export type PurchaseDocumentStatus =
  "draft" | "ready_for_review" | "posted" | "cancelled";

export type GoodsReceiptStatus = "not_received" | "partial" | "received";

export type CarrierPaymentStatus = "unpaid" | "partial" | "paid";

export interface PostedPurchaseLine {
  id: string;
  productSku: string;
  productName: string;
  photoIndex?: number | null;
  category?: string;
  billedQty: number;
  unitRatePaise: number;
  lineSubtotalPaise: number;
  /** Exact proportional freight allocated to this full billed line (integer paise). */
  allocatedFreightPaise: number;
  /** Total landed value for this full billed line (lineSubtotalPaise + allocatedFreightPaise). */
  landedLineCostPaise: number;
  /** Rounded per-unit landed cost for display (exact totals remain in landedLineCostPaise). */
  landedUnitCostPaise: number;
  /** Cumulative landed value already posted across prior partial receipts (for final remainder reconciliation!). */
  recognizedLandedValuePaise?: number;
  /** Cumulative qty received so far across all receipt transactions. */
  receivedQty: number;
  /** Explicit confirmation when unitRatePaise === 0. */
  zeroCostConfirmed?: boolean;
}

export interface PostedPurchaseRecord {
  id: string;
  /** Stable idempotency token preventing duplicate confirmation. */
  operationId: string;
  internalRef: string;
  supplierId: string;
  /** Snapshot of supplier name captured at posting time (historical immutability). */
  supplierNameSnapshot: string;
  billRef: string;
  billDate: string; // ISO YYYY-MM-DD
  dueDate?: string;
  documentStatus: PurchaseDocumentStatus;
  lines: PostedPurchaseLine[];
  freightPayeeType: FreightPayeeType;
  transportationPaise: number;
  carrierName?: string;
  carrierPhone?: string;
  transportationNotes?: string;
  productSubtotalPaise: number;
  supplierPayablePaise: number;
  carrierPayablePaise: number;
  totalAcquisitionCostPaise: number;
  notes?: string;
  createdAt: string;
  postedAt: string;
  actor: string;
}

export interface GoodsReceiptLineRecord {
  purchaseLineId: string;
  productSku: string;
  productName: string;
  receivedQty: number;
  /** Exact landed value attributed to this partial receipt (reconciled on final receipt). */
  landedValuePaise: number;
  previousStockQty: number | null;
  updatedStockQty: number | null;
  previousAvgCostPaise: number | null;
  updatedAvgCostPaise: number | null;
  unknownCostFlag?: boolean;
  negativeStockReviewFlag?: boolean;
  manualStatusConfirmed?: string;
}

export interface GoodsReceiptRecord {
  id: string;
  operationId: string;
  receiptRef: string;
  purchaseId: string;
  supplierId: string;
  billRef: string;
  receiptDate: string; // ISO YYYY-MM-DD
  lines: GoodsReceiptLineRecord[];
  notes?: string;
  actor: string;
  timestamp: string;
}

export interface StockMovementRecord {
  id: string;
  operationId: string;
  productSku: string;
  productName: string;
  purchaseId: string;
  purchaseLineId: string;
  receiptId: string;
  supplierRef: string;
  previousQty: number | null;
  receivedQty: number;
  updatedQty: number | null;
  trackingMode: "counted" | "manual";
  manualStatusConfirmed?: string;
  timestamp: string;
  actor: string;
  notes?: string;
}

export interface MockInventoryCostState {
  sku: string;
  name: string;
  trackingMode: "counted" | "manual";
  /** Exact qty for counted products; null for manual status-only products. */
  qty: number | null;
  manualLevel?: string;
  /** Moving weighted average cost in integer paise; null when historical cost is UNKNOWN (NEVER 0!). */
  avgCostPaise: number | null;
  /** Exact total inventory valuation in integer paise when both qty>=0 and avgCostPaise!=null. */
  totalValuePaise: number | null;
  /** True when historical cost was unknown or negative stock requires valuation review. */
  needsValuationReview?: boolean;
  /** Latest known landed unit cost estimate (especially for manual status-only goods). */
  lastLandedUnitCostPaise: number | null;
  updatedAt: string;
}

export interface PurchaseCostHistoryEntry {
  id: string;
  productSku: string;
  purchaseId: string;
  receiptId: string;
  receivedQty: number;
  receivedLandedValuePaise: number;
  previousAvgCostPaise: number | null;
  updatedAvgCostPaise: number | null;
  unknownPreviousCost: boolean;
  negativeStockReview: boolean;
  timestamp: string;
  actor: string;
}

export interface CarrierPaymentRecord {
  id: string;
  operationId: string;
  reference: string;
  purchaseId: string;
  purchaseRef: string;
  carrierName: string;
  paymentDate: string;
  method: SupplierPaymentMethod;
  amountPaise: number;
  notes?: string;
  actor: string;
  timestamp: string;
}

export interface Phase11AuditEvent {
  id: string;
  operationId: string;
  action:
    | "purchase_confirmed"
    | "draft_cancelled"
    | "goods_received"
    | "supplier_payment_posted"
    | "carrier_payment_posted";
  actor: string;
  timestamp: string;
  reference: string;
  previousState: string;
  updatedState: string;
}

export interface DerivedPhase11Purchase {
  purchase: PostedPurchaseRecord;
  documentStatus: PurchaseDocumentStatus;
  receiptStatus: GoodsReceiptStatus;
  paymentStatus: PurchasePaymentStatus;
  carrierPaymentStatus: CarrierPaymentStatus;
  totalBilledQty: number;
  totalReceivedQty: number;
  totalPendingQty: number;
  supplierPaidPaise: number;
  supplierBalancePaise: number;
  carrierPaidPaise: number;
  carrierBalancePaise: number;
  totalOutstandingPaise: number;
  receipts: GoodsReceiptRecord[];
  supplierPayments: import("../../suppliers/types/supplier.ts").SupplierPaymentRecord[];
  carrierPayments: CarrierPaymentRecord[];
}

export interface Phase11LedgerState {
  version: 1;
  purchases: PostedPurchaseRecord[];
  supplierPayments: import("../../suppliers/types/supplier.ts").SupplierPaymentRecord[];
  carrierPayments: CarrierPaymentRecord[];
  receipts: GoodsReceiptRecord[];
  stockMovements: StockMovementRecord[];
  inventoryBySku: Record<string, MockInventoryCostState>;
  costHistory: PurchaseCostHistoryEntry[];
  auditLog: Phase11AuditEvent[];
  processedOperationIds: string[];
}
