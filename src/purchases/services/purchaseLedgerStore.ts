import { sampleInventoryProducts } from "../../inventory/inventoryData.ts";
import { SAMPLE_SUPPLIERS } from "../../suppliers/data/sampleSuppliers.ts";
import {
  EXTERNAL_CARRIER_PAYMENTS,
  SAMPLE_PURCHASE_BILLS,
  SAMPLE_SUPPLIER_PAYMENTS_V2,
} from "../../suppliers/data/sampleSupplierTransactions.ts";
import type {
  PurchaseFreightEntry,
  SupplierPaymentMethod,
  SupplierPaymentRecord,
  SupplierPurchaseBill,
} from "../../suppliers/types/supplier.ts";
import type {
  CarrierPaymentRecord,
  CarrierPaymentStatus,
  DerivedPhase11Purchase,
  GoodsReceiptLineRecord,
  GoodsReceiptRecord,
  GoodsReceiptStatus,
  MockInventoryCostState,
  Phase11AuditEvent,
  Phase11LedgerState,
  PostedPurchaseLine,
  PostedPurchaseRecord,
  PurchaseCostHistoryEntry,
  StockMovementRecord,
} from "../types/phase114.ts";
import type { PurchaseDraftRecord } from "../types/purchase.ts";
import {
  allocateFreightProportionally,
  calculatePurchaseSummary,
  getTodayIstIsoDate,
} from "../utils/purchaseCalculations.ts";
import {
  buildDuplicateBillKey,
  hasPurchaseValidationErrors,
  validatePurchaseForReview,
} from "../utils/purchaseValidation.ts";
import { validateSupplierPaymentAllocation } from "../utils/paymentAllocation.ts";
import {
  computeMovingWeightedAverageCost,
  computePartialReceiptLandedValue,
} from "../utils/weightedAverageCost.ts";

/**
 * Isolated Phase 11 unified preview transaction storage key.
 * NEVER touches shared Dexie `aparts-prototype` DB or contact-only `aparts.preview.suppliers.v1`.
 */
export const PHASE11_TRANSACTIONS_STORAGE_KEY = "aparts.preview.phase11.tx.v1";

function createUid(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildSeedState(): Phase11LedgerState {
  const supplierNameById = new Map(
    SAMPLE_SUPPLIERS.map((s) => [s.id, s.businessName]),
  );

  // Build initial mock inventory state (read-only copy from sampleInventoryProducts).
  // Historical costs are intentionally kept `null` (UNKNOWN — NEVER 0!).
  const inventoryBySku: Record<string, MockInventoryCostState> = {};
  for (const p of sampleInventoryProducts) {
    if (p.archived) continue;
    inventoryBySku[p.sku.toUpperCase()] = {
      sku: p.sku,
      name: p.name,
      trackingMode: p.stock.mode,
      qty: p.stock.mode === "counted" ? p.stock.qty : null,
      manualLevel:
        p.stock.mode === "manual" ? (p.stock.level ?? undefined) : undefined,
      avgCostPaise: null, // Unknown historical cost preserved explicitly as null!
      totalValuePaise: null,
      needsValuationReview:
        p.stock.mode === "counted" && p.stock.qty !== null && p.stock.qty < 0,
      lastLandedUnitCostPaise: null,
      updatedAt: "2026-12-01T09:00:00Z",
    };
  }

  // Bills kept pending in initial seed so Owner can test Receive Goods right away:
  const pendingBillIds = new Set(["pb-011", "pb-021"]);
  const partialBillIds = new Set(["pb-003"]);

  const receipts: GoodsReceiptRecord[] = [];
  const stockMovements: StockMovementRecord[] = [];

  const purchases: PostedPurchaseRecord[] = SAMPLE_PURCHASE_BILLS.map(
    (bill) => {
      const lineSubtotals = bill.lines.map(
        (l) => Math.max(0, l.receivedQty) * Math.max(0, l.unitCostPaise),
      );
      const productSubtotalPaise = lineSubtotals.reduce((s, n) => s + n, 0);
      const supplierFreightPaise = (bill.freight ?? [])
        .filter((f) => f.payeeKind === "supplier")
        .reduce((s, f) => s + Math.max(0, f.amountPaise), 0);
      const externalFreightEntry = (bill.freight ?? []).find(
        (f) => f.payeeKind === "external_carrier",
      );
      const externalFreightPaise = (bill.freight ?? [])
        .filter((f) => f.payeeKind === "external_carrier")
        .reduce((s, f) => s + Math.max(0, f.amountPaise), 0);
      const freightPayeeType =
        externalFreightPaise > 0
          ? "external_carrier"
          : supplierFreightPaise > 0
            ? "supplier"
            : "none";
      const transportationPaise =
        freightPayeeType === "external_carrier"
          ? externalFreightPaise
          : freightPayeeType === "supplier"
            ? supplierFreightPaise
            : 0;
      const allocatedFreights = allocateFreightProportionally(
        lineSubtotals,
        transportationPaise,
      );

      const postedLines: PostedPurchaseLine[] = bill.lines.map((l, idx) => {
        const subtotal = lineSubtotals[idx]!;
        const allocFr = allocatedFreights[idx] ?? 0;
        const landedLineCostPaise = subtotal + allocFr;
        const billedQty = Math.max(1, l.billedQty);
        const isPending = pendingBillIds.has(bill.id);
        const isPartial = partialBillIds.has(bill.id);
        const receivedQty = isPending
          ? 0
          : isPartial
            ? Math.max(1, Math.floor(billedQty / 2))
            : billedQty;
        const recognized = isPending
          ? 0
          : isPartial
            ? Math.floor((landedLineCostPaise * receivedQty) / billedQty)
            : landedLineCostPaise;

        // Ensure spare-parts SKUs absent from sampleInventoryProducts also exist in mock inventory
        const skuKey = l.sku.toUpperCase();
        if (!inventoryBySku[skuKey]) {
          inventoryBySku[skuKey] = {
            sku: l.sku,
            name: l.name,
            trackingMode: "counted",
            qty: isPending ? 0 : receivedQty,
            avgCostPaise: null,
            totalValuePaise: null,
            lastLandedUnitCostPaise: Math.round(
              landedLineCostPaise / billedQty,
            ),
            updatedAt: `${bill.billDate}T10:00:00Z`,
          };
        }

        return {
          id: l.id,
          productSku: l.sku,
          productName: l.name,
          photoIndex: typeof l.photoIndex === "number" ? l.photoIndex : null,
          billedQty,
          unitRatePaise: l.unitCostPaise,
          lineSubtotalPaise: subtotal,
          allocatedFreightPaise: allocFr,
          landedLineCostPaise,
          landedUnitCostPaise: Math.round(landedLineCostPaise / billedQty),
          recognizedLandedValuePaise: recognized,
          receivedQty,
        };
      });

      const receivedLines = postedLines.filter((pl) => pl.receivedQty > 0);
      if (receivedLines.length > 0) {
        const recId = `grn-seed-${bill.id}`;
        receipts.push({
          id: recId,
          operationId: `seed-grn-${bill.id}`,
          receiptRef: `GRN-${bill.billRef}`,
          purchaseId: bill.id,
          supplierId: bill.supplierId,
          billRef: bill.billRef,
          receiptDate: bill.billDate,
          lines: receivedLines.map((rl) => ({
            purchaseLineId: rl.id,
            productSku: rl.productSku,
            productName: rl.productName,
            receivedQty: rl.receivedQty,
            landedValuePaise: rl.recognizedLandedValuePaise ?? 0,
            previousStockQty: null,
            updatedStockQty: null,
            previousAvgCostPaise: null,
            updatedAvgCostPaise: null,
            unknownCostFlag: true,
          })),
          notes: "Initial seeded receipt.",
          actor: "Owner (Seed)",
          timestamp: `${bill.billDate}T12:00:00Z`,
        });
      }

      const supplierPayablePaise = productSubtotalPaise + supplierFreightPaise;
      const carrierPayablePaise = externalFreightPaise;
      return {
        id: bill.id,
        operationId: `seed-po-${bill.id}`,
        internalRef: `PO-${bill.billRef}`,
        supplierId: bill.supplierId,
        supplierNameSnapshot:
          supplierNameById.get(bill.supplierId) ?? bill.supplierId,
        billRef: bill.billRef,
        billDate: bill.billDate,
        dueDate: bill.dueDate,
        documentStatus: "posted",
        lines: postedLines,
        freightPayeeType,
        transportationPaise,
        carrierName: externalFreightEntry?.payeeName,
        transportationNotes: externalFreightEntry?.notes,
        productSubtotalPaise,
        supplierPayablePaise,
        carrierPayablePaise,
        totalAcquisitionCostPaise: supplierPayablePaise + carrierPayablePaise,
        notes: bill.notes,
        createdAt: `${bill.billDate}T09:00:00Z`,
        postedAt: `${bill.billDate}T09:30:00Z`,
        actor: "Owner (Seed)",
      };
    },
  );

  const billRefById = new Map(purchases.map((p) => [p.id, p.billRef]));
  const carrierPayments: CarrierPaymentRecord[] = EXTERNAL_CARRIER_PAYMENTS.map(
    (cp) => ({
      id: cp.id,
      operationId: `seed-${cp.id}`,
      reference: cp.reference,
      purchaseId: cp.purchaseId,
      purchaseRef: billRefById.get(cp.purchaseId) ?? cp.purchaseId,
      carrierName: cp.carrierName,
      paymentDate: cp.paymentDate,
      method: cp.method,
      amountPaise: cp.amountPaise,
      actor: "Owner (Seed)",
      timestamp: `${cp.paymentDate}T14:00:00Z`,
    }),
  );

  return {
    version: 1,
    purchases,
    supplierPayments: SAMPLE_SUPPLIER_PAYMENTS_V2.map((p) => ({
      ...p,
      allocations: p.allocations.map((a) => ({ ...a })),
    })),
    carrierPayments,
    receipts,
    stockMovements,
    inventoryBySku,
    costHistory: [],
    auditLog: [],
    processedOperationIds: [],
  };
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export function derivePhase11Purchase(
  purchase: PostedPurchaseRecord,
  allSupplierPayments: readonly SupplierPaymentRecord[],
  allCarrierPayments: readonly CarrierPaymentRecord[],
  allReceipts: readonly GoodsReceiptRecord[],
): DerivedPhase11Purchase {
  const totalBilledQty = purchase.lines.reduce((s, l) => s + l.billedQty, 0);
  const totalReceivedQty = purchase.lines.reduce(
    (s, l) => s + l.receivedQty,
    0,
  );
  const totalPendingQty = Math.max(0, totalBilledQty - totalReceivedQty);

  const receiptStatus: GoodsReceiptStatus =
    totalReceivedQty === 0
      ? "not_received"
      : totalPendingQty > 0
        ? "partial"
        : "received";

  const linkedSupPayments = allSupplierPayments.filter(
    (p) =>
      p.supplierId === purchase.supplierId &&
      p.allocations.some((a) => a.purchaseId === purchase.id),
  );
  const supplierPaidPaise = linkedSupPayments.reduce(
    (sum, p) =>
      sum +
      p.allocations
        .filter((a) => a.purchaseId === purchase.id)
        .reduce((aSum, a) => aSum + a.amountPaise, 0),
    0,
  );
  const supplierBalancePaise = Math.max(
    0,
    purchase.supplierPayablePaise - supplierPaidPaise,
  );
  const paymentStatus =
    supplierBalancePaise === 0
      ? "paid"
      : supplierPaidPaise > 0
        ? "partial"
        : "unpaid";

  const linkedCarrierPayments = allCarrierPayments.filter(
    (cp) => cp.purchaseId === purchase.id,
  );
  const carrierPaidPaise = linkedCarrierPayments.reduce(
    (sum, cp) => sum + cp.amountPaise,
    0,
  );
  const carrierBalancePaise = Math.max(
    0,
    purchase.carrierPayablePaise - carrierPaidPaise,
  );
  const carrierPaymentStatus: CarrierPaymentStatus =
    purchase.carrierPayablePaise === 0
      ? "paid"
      : carrierBalancePaise === 0
        ? "paid"
        : carrierPaidPaise > 0
          ? "partial"
          : "unpaid";

  return {
    purchase,
    documentStatus: purchase.documentStatus,
    receiptStatus,
    paymentStatus,
    carrierPaymentStatus,
    totalBilledQty,
    totalReceivedQty,
    totalPendingQty,
    supplierPaidPaise,
    supplierBalancePaise,
    carrierPaidPaise,
    carrierBalancePaise,
    totalOutstandingPaise: supplierBalancePaise + carrierBalancePaise,
    receipts: allReceipts
      .filter((r) => r.purchaseId === purchase.id)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    supplierPayments: linkedSupPayments.sort((a, b) =>
      b.paymentDate.localeCompare(a.paymentDate),
    ),
    carrierPayments: linkedCarrierPayments.sort((a, b) =>
      b.paymentDate.localeCompare(a.paymentDate),
    ),
  };
}

export class Phase11StoreError extends Error {
  code: "VALIDATION" | "DUPLICATE" | "NOT_FOUND" | "CONFLICT";

  constructor(code: Phase11StoreError["code"], message: string) {
    super(message);
    this.name = "Phase11StoreError";
    this.code = code;
  }
}

export class PurchaseLedgerStore {
  private state: Phase11LedgerState | null = null;
  private readonly useLocalStorage: boolean;
  private readonly listeners = new Set<() => void>();

  constructor(options: { useLocalStorage?: boolean } = {}) {
    this.useLocalStorage =
      options.useLocalStorage ?? typeof window !== "undefined";
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const l of this.listeners) {
      l();
    }
  }

  getState(): Phase11LedgerState {
    if (this.state) return deepClone(this.state);
    if (this.useLocalStorage && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(
          PHASE11_TRANSACTIONS_STORAGE_KEY,
        );
        if (raw) {
          const parsed = JSON.parse(raw) as Phase11LedgerState;
          if (
            parsed &&
            parsed.version === 1 &&
            Array.isArray(parsed.purchases)
          ) {
            this.state = parsed;
            return deepClone(this.state);
          }
        }
      } catch {
        // Fall through to clean idempotent seed
      }
    }
    this.state = buildSeedState();
    this.persist();
    return deepClone(this.state);
  }

  private persist(): void {
    if (!this.useLocalStorage || !this.state || typeof window === "undefined") {
      return;
    }
    window.localStorage.setItem(
      PHASE11_TRANSACTIONS_STORAGE_KEY,
      JSON.stringify(this.state),
    );
  }

  /** Atomic rollback-safe transaction wrapper. */
  private commit<T>(fn: (draftState: Phase11LedgerState) => T): T {
    const working = this.getState();
    const result = fn(working); // throws before writing state on any failure!
    this.state = working;
    this.persist();
    this.notify();
    return result;
  }

  /** Converts posted purchases into Phase 11.2 SupplierPurchaseBill format so SupplierDetails & Ledger stay 100% unified! */
  getSupplierBillsAndPayments(): {
    bills: SupplierPurchaseBill[];
    payments: SupplierPaymentRecord[];
  } {
    const s = this.getState();
    const bills: SupplierPurchaseBill[] = s.purchases
      .filter((p) => p.documentStatus === "posted")
      .map((p) => {
        const freight: PurchaseFreightEntry[] = [];
        if (p.freightPayeeType === "supplier" && p.transportationPaise > 0) {
          freight.push({
            id: `fr-sup-${p.id}`,
            payeeKind: "supplier",
            payeeName: p.supplierNameSnapshot,
            amountPaise: p.transportationPaise,
            notes: p.transportationNotes,
          });
        } else if (
          p.freightPayeeType === "external_carrier" &&
          p.transportationPaise > 0
        ) {
          freight.push({
            id: `fr-ext-${p.id}`,
            payeeKind: "external_carrier",
            payeeName: p.carrierName || "External Carrier",
            amountPaise: p.transportationPaise,
            notes: p.transportationNotes,
          });
        }
        return {
          id: p.id,
          supplierId: p.supplierId,
          billRef: p.billRef,
          billDate: p.billDate,
          dueDate: p.dueDate,
          lines: p.lines.map((l) => ({
            id: l.id,
            sku: l.productSku,
            name: l.productName,
            photoIndex:
              typeof l.photoIndex === "number" ? l.photoIndex : undefined,
            billedQty: l.billedQty,
            receivedQty: l.billedQty, // Payable is ALWAYS based on billed qty!
            unitCostPaise: l.unitRatePaise,
          })),
          freight: freight.length > 0 ? freight : undefined,
          notes: p.notes,
        };
      });
    return {
      bills,
      payments: s.supplierPayments,
    };
  }

  getDerivedPurchases(): DerivedPhase11Purchase[] {
    const s = this.getState();
    return s.purchases
      .map((p) =>
        derivePhase11Purchase(
          p,
          s.supplierPayments,
          s.carrierPayments,
          s.receipts,
        ),
      )
      .sort((a, b) => {
        const cmp = b.purchase.billDate.localeCompare(a.purchase.billDate);
        if (cmp !== 0) return cmp;
        return b.purchase.postedAt.localeCompare(a.purchase.postedAt);
      });
  }

  /**
   * Confirms and posts a validated Phase 11.3 purchase draft.
   * - Creates immutable snapshot & supplier payable (+ separate carrier obligation).
   * - Does NOT increase stock or record payment!
   * - Idempotent via `operationId`.
   */
  confirmPurchase(params: {
    draft: PurchaseDraftRecord;
    supplierName: string;
    operationId: string;
    actor?: string;
  }): PostedPurchaseRecord {
    const actor = params.actor ?? "Owner";
    return this.commit((s) => {
      if (s.processedOperationIds.includes(params.operationId)) {
        const prior = s.purchases.find(
          (p) => p.operationId === params.operationId,
        );
        if (prior) return prior;
        throw new Phase11StoreError(
          "DUPLICATE",
          "This purchase confirmation has already been processed.",
        );
      }

      const existingKeys = s.purchases
        .filter((p) => p.documentStatus === "posted")
        .map((p) => ({
          id: p.id,
          supplierId: p.supplierId,
          billRef: p.billRef,
          billDate: p.billDate,
        }));
      const errs = validatePurchaseForReview(params.draft, existingKeys);
      if (hasPurchaseValidationErrors(errs)) {
        throw new Phase11StoreError(
          "VALIDATION",
          errs.duplicateBill ??
            errs.supplierId ??
            errs.billNumber ??
            errs.items ??
            "Please fix validation errors before confirming.",
        );
      }

      const dupKey = buildDuplicateBillKey(
        params.draft.supplierId,
        params.draft.billNumber,
        params.draft.billDate,
      );
      if (
        existingKeys.some(
          (ek) =>
            buildDuplicateBillKey(ek.supplierId, ek.billRef, ek.billDate) ===
            dupKey,
        )
      ) {
        throw new Phase11StoreError(
          "DUPLICATE",
          "A posted purchase bill with this number and date already exists for this supplier.",
        );
      }

      const summary = calculatePurchaseSummary(
        params.draft.items,
        params.draft.transportation,
      );
      const nowIso = new Date().toISOString();
      const poId = createUid("po");

      const lines: PostedPurchaseLine[] = params.draft.items.map((item) => {
        const calc = summary.lines.find((l) => l.lineId === item.id)!;
        return {
          id: item.id,
          productSku: item.productSku,
          productName: item.productName,
          photoIndex:
            typeof item.photoIndex === "number" ? item.photoIndex : null,
          category: item.category,
          billedQty: calc.quantity,
          unitRatePaise: calc.unitRatePaise ?? 0,
          lineSubtotalPaise: calc.lineSubtotalPaise,
          allocatedFreightPaise: calc.allocatedFreightPaise,
          landedLineCostPaise: calc.landedLineCostPaise,
          landedUnitCostPaise: calc.landedUnitCostPaise ?? 0,
          recognizedLandedValuePaise: 0,
          receivedQty: 0, // NEVER auto-increase stock on confirmation!
          zeroCostConfirmed: item.zeroCostConfirmed,
        };
      });

      const posted: PostedPurchaseRecord = {
        id: poId,
        operationId: params.operationId,
        internalRef: params.draft.internalRef.replace("PO-DRAFT-", "PO-"),
        supplierId: params.draft.supplierId,
        supplierNameSnapshot: params.supplierName,
        billRef: params.draft.billNumber.trim(),
        billDate: params.draft.billDate.trim(),
        documentStatus: "posted",
        lines,
        freightPayeeType: summary.freightPayeeType,
        transportationPaise: summary.transportationPaise,
        carrierName:
          summary.freightPayeeType === "external_carrier"
            ? params.draft.transportation.carrierName.trim()
            : undefined,
        carrierPhone:
          summary.freightPayeeType === "external_carrier"
            ? params.draft.transportation.carrierPhone.trim() || undefined
            : undefined,
        transportationNotes:
          summary.freightPayeeType !== "none"
            ? params.draft.transportation.notes.trim() || undefined
            : undefined,
        productSubtotalPaise: summary.productSubtotalPaise,
        supplierPayablePaise: summary.supplierPayablePaise,
        carrierPayablePaise: summary.carrierPayablePaise,
        totalAcquisitionCostPaise: summary.totalAcquisitionCostPaise,
        notes: params.draft.notes.trim() || undefined,
        createdAt: params.draft.createdAt,
        postedAt: nowIso,
        actor,
      };

      s.purchases.unshift(posted);
      s.processedOperationIds.push(params.operationId);
      s.auditLog.unshift({
        id: createUid("aud"),
        operationId: params.operationId,
        action: "purchase_confirmed",
        actor,
        timestamp: nowIso,
        reference: posted.internalRef,
        previousState: "draft",
        updatedState: `posted (payable ${posted.supplierPayablePaise}p, carrier ${posted.carrierPayablePaise}p)`,
      });

      return posted;
    });
  }

  /**
   * Receives partial or full goods against a posted purchase.
   * Updates mock stock quantities, creates stock movements, updates moving
   * weighted average cost (preserving unknown cost as null!), and reconciles
   * landed freight remainder cleanly on final receipt.
   */
  receiveGoods(params: {
    purchaseId: string;
    operationId: string;
    receiptDate?: string;
    quantitiesByLineId: Readonly<Record<string, number>>;
    manualStatusByLineId?: Readonly<Record<string, string>>;
    notes?: string;
    actor?: string;
  }): GoodsReceiptRecord {
    const actor = params.actor ?? "Owner";
    const receiptDate = params.receiptDate ?? getTodayIstIsoDate();

    return this.commit((s) => {
      if (s.processedOperationIds.includes(params.operationId)) {
        const prior = s.receipts.find(
          (r) => r.operationId === params.operationId,
        );
        if (prior) return prior;
        throw new Phase11StoreError(
          "DUPLICATE",
          "This goods receipt has already been recorded.",
        );
      }

      const purchase = s.purchases.find((p) => p.id === params.purchaseId);
      if (!purchase) {
        throw new Phase11StoreError("NOT_FOUND", "Purchase not found.");
      }
      if (purchase.documentStatus !== "posted") {
        throw new Phase11StoreError(
          "VALIDATION",
          "Goods can only be received against posted purchases.",
        );
      }

      const receiptLines: GoodsReceiptLineRecord[] = [];
      const nowIso = new Date().toISOString();
      const receiptId = createUid("grn");
      const receiptRef = `GRN-${Date.now().toString(36).slice(-5).toUpperCase()}`;

      for (const line of purchase.lines) {
        const rawQty = params.quantitiesByLineId[line.id] ?? 0;
        if (rawQty === 0) continue;
        if (!Number.isInteger(rawQty) || rawQty < 0) {
          throw new Phase11StoreError(
            "VALIDATION",
            `Enter a valid whole-number quantity for ${line.productName}.`,
          );
        }
        const remaining = line.billedQty - line.receivedQty;
        if (rawQty > remaining) {
          throw new Phase11StoreError(
            "VALIDATION",
            `Cannot receive ${rawQty} pcs of ${line.productName}; only ${remaining} remaining.`,
          );
        }

        const partialVal = computePartialReceiptLandedValue({
          billedQty: line.billedQty,
          previouslyReceivedQty: line.receivedQty,
          receivingNowQty: rawQty,
          totalLandedLineCostPaise: line.landedLineCostPaise,
          previouslyRecognizedValuePaise: line.recognizedLandedValuePaise ?? 0,
        });

        const skuKey = line.productSku.toUpperCase();
        const existingInv = s.inventoryBySku[skuKey] ?? {
          sku: line.productSku,
          name: line.productName,
          trackingMode: "counted" as const,
          qty: 0,
          avgCostPaise: null,
          totalValuePaise: null,
          lastLandedUnitCostPaise: null,
          updatedAt: nowIso,
        };

        const costRes = computeMovingWeightedAverageCost({
          trackingMode: existingInv.trackingMode,
          existingQty: existingInv.qty,
          existingAvgCostPaise: existingInv.avgCostPaise,
          existingTotalValuePaise: existingInv.totalValuePaise,
          receivedQty: rawQty,
          receivedLandedValuePaise: partialVal.landedValuePaise,
        });

        const manualStatusConfirmed =
          existingInv.trackingMode === "manual"
            ? params.manualStatusByLineId?.[line.id] || existingInv.manualLevel
            : undefined;

        s.inventoryBySku[skuKey] = {
          ...existingInv,
          qty: costRes.updatedQty,
          manualLevel: manualStatusConfirmed ?? existingInv.manualLevel,
          avgCostPaise: costRes.updatedAvgCostPaise,
          totalValuePaise: costRes.updatedTotalValuePaise,
          lastLandedUnitCostPaise: costRes.lastLandedUnitCostPaise,
          needsValuationReview:
            costRes.negativeStockReviewFlag || costRes.unknownCostFlag,
          updatedAt: nowIso,
        };

        line.receivedQty += rawQty;
        line.recognizedLandedValuePaise = partialVal.newTotalRecognizedPaise;

        receiptLines.push({
          purchaseLineId: line.id,
          productSku: line.productSku,
          productName: line.productName,
          receivedQty: rawQty,
          landedValuePaise: partialVal.landedValuePaise,
          previousStockQty: existingInv.qty,
          updatedStockQty: costRes.updatedQty,
          previousAvgCostPaise: existingInv.avgCostPaise,
          updatedAvgCostPaise: costRes.updatedAvgCostPaise,
          unknownCostFlag: costRes.unknownCostFlag,
          negativeStockReviewFlag: costRes.negativeStockReviewFlag,
          manualStatusConfirmed,
        });

        s.stockMovements.unshift({
          id: createUid("mov"),
          operationId: params.operationId,
          productSku: line.productSku,
          productName: line.productName,
          purchaseId: purchase.id,
          purchaseLineId: line.id,
          receiptId,
          supplierRef: purchase.billRef,
          previousQty: existingInv.qty,
          receivedQty: rawQty,
          updatedQty: costRes.updatedQty,
          trackingMode: existingInv.trackingMode,
          manualStatusConfirmed,
          timestamp: nowIso,
          actor,
          notes: params.notes?.trim() || undefined,
        });

        s.costHistory.unshift({
          id: createUid("ch"),
          productSku: line.productSku,
          purchaseId: purchase.id,
          receiptId,
          receivedQty: rawQty,
          receivedLandedValuePaise: partialVal.landedValuePaise,
          previousAvgCostPaise: existingInv.avgCostPaise,
          updatedAvgCostPaise: costRes.updatedAvgCostPaise,
          unknownPreviousCost: costRes.unknownCostFlag,
          negativeStockReview: costRes.negativeStockReviewFlag,
          timestamp: nowIso,
          actor,
        });
      }

      if (receiptLines.length === 0) {
        throw new Phase11StoreError(
          "VALIDATION",
          "Enter at least one item quantity to receive.",
        );
      }

      const receipt: GoodsReceiptRecord = {
        id: receiptId,
        operationId: params.operationId,
        receiptRef,
        purchaseId: purchase.id,
        supplierId: purchase.supplierId,
        billRef: purchase.billRef,
        receiptDate,
        lines: receiptLines,
        notes: params.notes?.trim() || undefined,
        actor,
        timestamp: nowIso,
      };

      s.receipts.unshift(receipt);
      s.processedOperationIds.push(params.operationId);
      s.auditLog.unshift({
        id: createUid("aud"),
        operationId: params.operationId,
        action: "goods_received",
        actor,
        timestamp: nowIso,
        reference: receiptRef,
        previousState: purchase.internalRef,
        updatedState: `received ${receiptLines.reduce((n, l) => n + l.receivedQty, 0)} pcs`,
      });

      return receipt;
    });
  }

  /**
   * Posts a direct supplier payment with strict allocation validation (no overpayments!).
   * Supports archived suppliers with outstanding balances.
   * Never affects external carrier obligations.
   */
  recordSupplierPayment(params: {
    supplierId: string;
    operationId: string;
    paymentDate?: string;
    method: SupplierPaymentMethod;
    paymentAmountPaise: number;
    allocationByPurchaseId: Readonly<Record<string, number>>;
    reference?: string;
    notes?: string;
    actor?: string;
  }): SupplierPaymentRecord {
    const actor = params.actor ?? "Owner";
    const paymentDate = params.paymentDate ?? getTodayIstIsoDate();

    return this.commit((s) => {
      if (s.processedOperationIds.includes(params.operationId)) {
        const prior = s.supplierPayments.find(
          (p) => p.id === params.operationId,
        );
        if (prior) return prior;
        throw new Phase11StoreError(
          "DUPLICATE",
          "This supplier payment has already been posted.",
        );
      }

      const outstandingBills = s.purchases
        .filter(
          (p) =>
            p.supplierId === params.supplierId && p.documentStatus === "posted",
        )
        .map((p) => {
          const derived = derivePhase11Purchase(
            p,
            s.supplierPayments,
            s.carrierPayments,
            s.receipts,
          );
          return {
            purchaseId: p.id,
            billRef: p.billRef,
            billDate: p.billDate,
            balancePaise: derived.supplierBalancePaise,
          };
        })
        .filter((b) => b.balancePaise > 0);

      const check = validateSupplierPaymentAllocation({
        paymentAmountPaise: params.paymentAmountPaise,
        outstandingBills,
        allocationByPurchaseId: params.allocationByPurchaseId,
      });
      if (!check.valid) {
        throw new Phase11StoreError("VALIDATION", check.error!);
      }

      const nowIso = new Date().toISOString();
      const ref =
        params.reference?.trim() ||
        `PAY-${params.method.slice(0, 3).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;

      const record: SupplierPaymentRecord = {
        id: params.operationId,
        supplierId: params.supplierId,
        paymentDate,
        paymentTime: new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Kolkata",
        }),
        method: params.method,
        reference: ref,
        amountPaise: Math.round(params.paymentAmountPaise),
        allocations: check.allocations,
        notes: params.notes?.trim() || undefined,
      };

      s.supplierPayments.unshift(record);
      s.processedOperationIds.push(params.operationId);
      s.auditLog.unshift({
        id: createUid("aud"),
        operationId: params.operationId,
        action: "supplier_payment_posted",
        actor,
        timestamp: nowIso,
        reference: ref,
        previousState: `supplier ${params.supplierId}`,
        updatedState: `paid ${record.amountPaise}p (${record.method})`,
      });

      return record;
    });
  }

  /**
   * Records a separate payment to an external transportation provider / driver.
   * NEVER reduces supplier outstanding balance!
   */
  recordCarrierPayment(params: {
    purchaseId: string;
    operationId: string;
    paymentDate?: string;
    method: SupplierPaymentMethod;
    amountPaise: number;
    reference?: string;
    notes?: string;
    actor?: string;
  }): CarrierPaymentRecord {
    const actor = params.actor ?? "Owner";
    const paymentDate = params.paymentDate ?? getTodayIstIsoDate();

    return this.commit((s) => {
      if (s.processedOperationIds.includes(params.operationId)) {
        const prior = s.carrierPayments.find(
          (cp) => cp.operationId === params.operationId,
        );
        if (prior) return prior;
        throw new Phase11StoreError(
          "DUPLICATE",
          "This carrier payment has already been recorded.",
        );
      }

      const purchase = s.purchases.find((p) => p.id === params.purchaseId);
      if (!purchase || purchase.freightPayeeType !== "external_carrier") {
        throw new Phase11StoreError(
          "VALIDATION",
          "This purchase has no external carrier obligation.",
        );
      }
      const derived = derivePhase11Purchase(
        purchase,
        s.supplierPayments,
        s.carrierPayments,
        s.receipts,
      );
      if (params.amountPaise <= 0) {
        throw new Phase11StoreError(
          "VALIDATION",
          "Enter a payment amount greater than ₹0.",
        );
      }
      if (params.amountPaise > derived.carrierBalancePaise) {
        throw new Phase11StoreError(
          "VALIDATION",
          "Carrier payment cannot exceed the remaining transport balance.",
        );
      }

      const nowIso = new Date().toISOString();
      const ref =
        params.reference?.trim() ||
        `CAR-${Date.now().toString(36).slice(-5).toUpperCase()}`;

      const record: CarrierPaymentRecord = {
        id: createUid("cpay"),
        operationId: params.operationId,
        reference: ref,
        purchaseId: purchase.id,
        purchaseRef: purchase.billRef,
        carrierName: purchase.carrierName || "External Carrier",
        paymentDate,
        method: params.method,
        amountPaise: Math.round(params.amountPaise),
        notes: params.notes?.trim() || undefined,
        actor,
        timestamp: nowIso,
      };

      s.carrierPayments.unshift(record);
      s.processedOperationIds.push(params.operationId);
      s.auditLog.unshift({
        id: createUid("aud"),
        operationId: params.operationId,
        action: "carrier_payment_posted",
        actor,
        timestamp: nowIso,
        reference: ref,
        previousState: `carrier balance ${derived.carrierBalancePaise}p`,
        updatedState: `paid ${record.amountPaise}p (${record.method})`,
      });

      return record;
    });
  }

  /** Helper used strictly in preview/tests to restore initial fictional fixtures cleanly. */
  resetPreviewTransactions(): void {
    this.state = buildSeedState();
    this.persist();
    this.notify();
  }
}

let defaultStoreInstance: PurchaseLedgerStore | null = null;

export function getDefaultPurchaseLedgerStore(): PurchaseLedgerStore {
  if (!defaultStoreInstance) {
    defaultStoreInstance = new PurchaseLedgerStore();
  }
  return defaultStoreInstance;
}
