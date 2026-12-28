import type { InventoryProduct } from "../inventory/inventoryData.ts";
import {
  calculateDraftTotals,
  calculateLineReturnValuePaise,
  getRemainingEligibleNetPaise,
  getRemainingReturnableQty,
  isInvoiceEligibleForReturn,
} from "./returnLogic.ts";
import type {
  ReturnableInvoice,
  ReturnCondition,
  ReturnDraft,
  ReturnResolutionOption,
  SalesReturnRecord,
  UserRole,
} from "./types.ts";

/**
 * Isolated storage key for Phase 15.2 DEMO completed returns, stock movements,
 * damaged/inspection records, and customer ledger adjustments.
 * Strictly separate from the main Dexie/IndexedDB database.
 */
export const SALES_RETURNS_STORE_KEY = "aparts.salesReturns.postingStore.v1";

export interface ExchangeItemSelection {
  sku: string;
  productName: string;
  unitPricePaise: number;
  quantity: number;
  trackingMode: "counted" | "manual";
  availableQty: number | null;
}

export interface RefundBreakdown {
  originalInvoiceTotalPaise: number;
  amountAlreadyReceivedPaise: number;
  currentInvoiceOutstandingPaise: number;
  eligibleReturnValuePaise: number;
  creditAdjustmentPaise: number;
  refundPayablePaise: number;
  remainingInvoiceBalancePaise: number;
  /** Positive = customer pays extra (exchange); Negative = refund due; 0 = settled */
  exchangeNetDeltaPaise: number;
  customerPaysExtraPaise: number;
}

export interface ReturnStockMovement {
  id: string;
  operationId: string;
  returnId: string;
  returnRef: string;
  sku: string;
  productName: string;
  kind:
    | "good_restock"
    | "damaged_quarantine"
    | "defective_inspection"
    | "pending_inspection_hold"
    | "exchange_sale_out";
  trackingMode: "counted" | "manual";
  /** Numeric delta ONLY for counted good_restock (+) and exchange_sale_out (-); null for manual/quarantine */
  sellableQtyDelta: number | null;
  quarantineQty: number;
  note: string;
  createdAt: string;
  actorRole: UserRole;
}

export interface ReturnDamagedRecord {
  id: string;
  returnId: string;
  returnRef: string;
  sku: string;
  productName: string;
  condition: "damaged" | "defective" | "pending_inspection";
  quantity: number;
  reason: string;
  createdAt: string;
}

export interface ReturnCustomerLedgerEntry {
  id: string;
  operationId: string;
  returnId: string;
  returnRef: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  amountPaise: number;
  kind: "return_credit_adjustment";
  createdAt: string;
}

export interface CompletedSalesReturnLine {
  lineId: string;
  sku: string;
  productName: string;
  quantity: number;
  returnValuePaise: number;
  conditions: Record<ReturnCondition, number>;
  reason: string;
  notes: string;
}

export interface CompletedSalesReturn {
  id: string;
  operationId: string;
  draftId: string;
  returnRef: string;
  isDemo: true;
  createdAt: string;
  actorRole: UserRole;
  actorName: string;
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  resolution: ReturnResolutionOption;
  upiRefundRef: string;
  upiRefundConfirmed: boolean;
  lines: CompletedSalesReturnLine[];
  exchangeItems: ExchangeItemSelection[];
  breakdown: RefundBreakdown;
  exchangeSaleRef?: string;
}

export interface InvoiceReturnOverlay {
  returnedQtyByLineId: Record<string, number>;
  returnedNetByLineId: Record<string, number>;
  outstandingReductionPaise: number;
}

export interface SalesReturnsPostingStore {
  version: 1;
  nextReturnSeq: number;
  nextExchangeSeq: number;
  completedReturns: CompletedSalesReturn[];
  stockMovements: ReturnStockMovement[];
  damagedRecords: ReturnDamagedRecord[];
  customerLedgerEntries: ReturnCustomerLedgerEntry[];
  invoiceOverlays: Record<string, InvoiceReturnOverlay>;
  processedOperationIds: Record<string, string>;
  postedDraftIds: Record<string, string>;
}

export type ConfirmReturnResult =
  | {
      ok: true;
      record: CompletedSalesReturn;
      store: SalesReturnsPostingStore;
      deduplicated: boolean;
    }
  | {
      ok: false;
      errors: string[];
      store: SalesReturnsPostingStore;
    };

export function createEmptySalesReturnsStore(): SalesReturnsPostingStore {
  return {
    version: 1,
    nextReturnSeq: 1004,
    nextExchangeSeq: 1,
    completedReturns: [],
    stockMovements: [],
    damagedRecords: [],
    customerLedgerEntries: [],
    invoiceOverlays: {},
    processedOperationIds: {},
    postedDraftIds: {},
  };
}

export function loadSalesReturnsStore(): SalesReturnsPostingStore {
  if (typeof window === "undefined") return createEmptySalesReturnsStore();
  try {
    const raw = window.localStorage.getItem(SALES_RETURNS_STORE_KEY);
    if (!raw) return createEmptySalesReturnsStore();
    const parsed = JSON.parse(raw) as Partial<SalesReturnsPostingStore>;
    if (
      parsed &&
      parsed.version === 1 &&
      Array.isArray(parsed.completedReturns)
    ) {
      return {
        version: 1,
        nextReturnSeq:
          typeof parsed.nextReturnSeq === "number"
            ? parsed.nextReturnSeq
            : 1004,
        nextExchangeSeq:
          typeof parsed.nextExchangeSeq === "number"
            ? parsed.nextExchangeSeq
            : 1,
        completedReturns: parsed.completedReturns,
        stockMovements: Array.isArray(parsed.stockMovements)
          ? parsed.stockMovements
          : [],
        damagedRecords: Array.isArray(parsed.damagedRecords)
          ? parsed.damagedRecords
          : [],
        customerLedgerEntries: Array.isArray(parsed.customerLedgerEntries)
          ? parsed.customerLedgerEntries
          : [],
        invoiceOverlays: parsed.invoiceOverlays ?? {},
        processedOperationIds: parsed.processedOperationIds ?? {},
        postedDraftIds: parsed.postedDraftIds ?? {},
      };
    }
  } catch {
    // Graceful recovery
  }
  return createEmptySalesReturnsStore();
}

function persistStore(store: SalesReturnsPostingStore): boolean {
  if (typeof window === "undefined") return true;
  try {
    window.localStorage.setItem(SALES_RETURNS_STORE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

/**
 * Overlays completed DEMO return quantities/outstanding onto base invoices
 * without mutating the source array.
 */
export function applyInvoiceReturnOverlays(
  invoices: readonly ReturnableInvoice[],
  store: SalesReturnsPostingStore,
): ReturnableInvoice[] {
  return invoices.map((inv) => {
    const ov = store.invoiceOverlays[inv.id];
    if (!ov) return inv;
    return {
      ...inv,
      invoiceOutstandingPaise: Math.max(
        0,
        inv.invoiceOutstandingPaise - ov.outstandingReductionPaise,
      ),
      lines: inv.lines.map((line) => ({
        ...line,
        previouslyReturnedQty:
          line.previouslyReturnedQty +
          (ov.returnedQtyByLineId[line.lineId] ?? 0),
        previouslyReturnedNetPaise:
          line.previouslyReturnedNetPaise +
          (ov.returnedNetByLineId[line.lineId] ?? 0),
      })),
    };
  });
}

/**
 * Exact integer-paise refund/credit/exchange breakdown following Examples A, B, and C.
 *
 * Example A (Paid ₹1,000, Return ₹300):
 *   creditAdjustment = 0, refundPayable = 30000, remainingDue = 0
 * Example B (Credit ₹1,000, Paid ₹0, Return ₹300):
 *   creditAdjustment = 30000, refundPayable = 0, remainingDue = 70000
 * Example C (Paid ₹600, Out ₹400, Return ₹500, outstanding-first):
 *   creditAdjustment = 40000, refundPayable = 10000, remainingDue = 0
 */
export function calculateRefundBreakdown(params: {
  invoice: ReturnableInvoice;
  eligibleReturnValuePaise: number;
  resolution: ReturnResolutionOption;
  replacementTotalPaise?: number;
  outstandingFirst?: boolean;
}): RefundBreakdown {
  const {
    invoice,
    eligibleReturnValuePaise,
    resolution,
    replacementTotalPaise = 0,
    outstandingFirst = true,
  } = params;

  const amountAlreadyReceivedPaise =
    invoice.cashPaidPaise + invoice.upiPaidPaise;
  const currentOut = Math.max(0, invoice.invoiceOutstandingPaise);
  const retVal = Math.max(0, eligibleReturnValuePaise);

  if (resolution === "credit_adjustment") {
    const creditAdjustmentPaise = retVal;
    return {
      originalInvoiceTotalPaise: invoice.grandTotalPaise,
      amountAlreadyReceivedPaise,
      currentInvoiceOutstandingPaise: currentOut,
      eligibleReturnValuePaise: retVal,
      creditAdjustmentPaise,
      refundPayablePaise: 0,
      remainingInvoiceBalancePaise: Math.max(0, currentOut - retVal),
      exchangeNetDeltaPaise: 0,
      customerPaysExtraPaise: 0,
    };
  }

  if (resolution === "product_exchange") {
    const repl = Math.max(0, replacementTotalPaise);
    // Unpaid original balances handled separately (reduce existing due first if permitted)
    const creditAdjustmentPaise =
      !invoice.isWalkIn && outstandingFirst ? Math.min(retVal, currentOut) : 0;
    const netAvailableForExchange = retVal - creditAdjustmentPaise;
    const delta = repl - netAvailableForExchange; // + pays extra, - refund due
    return {
      originalInvoiceTotalPaise: invoice.grandTotalPaise,
      amountAlreadyReceivedPaise,
      currentInvoiceOutstandingPaise: currentOut,
      eligibleReturnValuePaise: retVal,
      creditAdjustmentPaise,
      refundPayablePaise: delta < 0 ? Math.abs(delta) : 0,
      remainingInvoiceBalancePaise: Math.max(
        0,
        currentOut - creditAdjustmentPaise,
      ),
      exchangeNetDeltaPaise: delta,
      customerPaysExtraPaise: delta > 0 ? delta : 0,
    };
  }

  // Cash Refund / UPI Refund (outstanding-first adjustment where permitted)
  const creditAdjustmentPaise =
    !invoice.isWalkIn && outstandingFirst ? Math.min(retVal, currentOut) : 0;
  const maxRefundableByPaid = Math.max(0, amountAlreadyReceivedPaise);
  const rawRefund = Math.max(0, retVal - creditAdjustmentPaise);
  const refundPayablePaise = Math.min(rawRefund, maxRefundableByPaid);

  return {
    originalInvoiceTotalPaise: invoice.grandTotalPaise,
    amountAlreadyReceivedPaise,
    currentInvoiceOutstandingPaise: currentOut,
    eligibleReturnValuePaise: retVal,
    creditAdjustmentPaise,
    refundPayablePaise,
    remainingInvoiceBalancePaise: Math.max(
      0,
      currentOut - creditAdjustmentPaise,
    ),
    exchangeNetDeltaPaise: 0,
    customerPaysExtraPaise: 0,
  };
}

function makeId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Atomically validates and commits a Sales Return (refund, credit adjustment,
 * or product exchange) into the isolated DEMO store.
 * Idempotent by BOTH `operationId` and `draft.id`.
 */
export function confirmReturnAtomically(params: {
  store: SalesReturnsPostingStore;
  invoice: ReturnableInvoice;
  draft: ReturnDraft;
  resolution: ReturnResolutionOption;
  exchangeItems: readonly ExchangeItemSelection[];
  catalogProducts?: readonly InventoryProduct[];
  upiRefundRef?: string;
  upiRefundConfirmed?: boolean;
  role: UserRole;
  actorName: string;
  operationId: string;
  nowIso?: string;
  persist?: boolean;
}): ConfirmReturnResult {
  const {
    store,
    invoice,
    draft,
    resolution,
    exchangeItems,
    catalogProducts = [],
    upiRefundRef = "",
    upiRefundConfirmed = false,
    role,
    actorName,
    operationId,
    nowIso = new Date().toISOString(),
    persist = true,
  } = params;

  const opId = operationId.trim();
  if (!opId) {
    return { ok: false, errors: ["Missing operation ID."], store };
  }

  // 1. Idempotency check
  const existingId =
    store.processedOperationIds[opId] ?? store.postedDraftIds[draft.id];
  if (existingId) {
    const existing = store.completedReturns.find((r) => r.id === existingId);
    if (existing) {
      return { ok: true, record: existing, store, deduplicated: true };
    }
  }

  // 2. Revalidate invoice eligibility & draft totals (stale invoice guard)
  const errors: string[] = [];
  if (!isInvoiceEligibleForReturn(invoice)) {
    return {
      ok: false,
      errors: ["Invoice is cancelled or already fully returned."],
      store,
    };
  }

  const totals = calculateDraftTotals(invoice, draft);
  if (!totals.canReview) {
    return { ok: false, errors: totals.validationErrors, store };
  }

  const lineById = new Map(invoice.lines.map((l) => [l.lineId, l]));
  for (const dl of draft.lines) {
    if (!dl.selected || dl.returnQty <= 0) continue;
    const orig = lineById.get(dl.lineId);
    if (!orig) {
      errors.push(`${dl.productName}: Line missing on original invoice.`);
      continue;
    }
    const remQty = getRemainingReturnableQty(orig);
    if (dl.returnQty > remQty) {
      errors.push(
        `${dl.productName}: Stale invoice — only ${remQty} returnable now.`,
      );
    }
    const retVal = calculateLineReturnValuePaise(orig, dl.returnQty);
    if (retVal > getRemainingEligibleNetPaise(orig)) {
      errors.push(
        `${dl.productName}: Return value exceeds remaining net amount.`,
      );
    }
  }

  const replacementTotalPaise =
    resolution === "product_exchange"
      ? exchangeItems.reduce((s, e) => s + e.unitPricePaise * e.quantity, 0)
      : 0;

  if (resolution === "product_exchange") {
    if (exchangeItems.length === 0) {
      errors.push("Select at least one replacement product for exchange.");
    }
    const catBySku = new Map(catalogProducts.map((p) => [p.sku, p]));
    for (const ex of exchangeItems) {
      if (ex.quantity <= 0 || !Number.isInteger(ex.quantity)) {
        errors.push(
          `${ex.productName}: Enter a valid whole exchange quantity.`,
        );
      }
      if (ex.trackingMode === "counted") {
        const prod = catBySku.get(ex.sku);
        const avail =
          prod &&
          prod.stock.mode === "counted" &&
          typeof prod.stock.qty === "number"
            ? prod.stock.qty
            : ex.availableQty;
        if (avail !== null && ex.quantity > avail) {
          errors.push(
            `${ex.productName}: Only ${avail} available in stock for exchange.`,
          );
        }
      }
    }
  }

  if (resolution === "credit_adjustment" && invoice.isWalkIn) {
    errors.push("Credit adjustment requires a named customer (not Walk-in).");
  }

  const breakdown = calculateRefundBreakdown({
    invoice,
    eligibleReturnValuePaise: totals.totalReturnPaise,
    resolution,
    replacementTotalPaise,
  });

  if (
    resolution === "upi_refund" &&
    breakdown.refundPayablePaise > 0 &&
    !upiRefundConfirmed
  ) {
    errors.push("Confirm external UPI refund payment manually before saving.");
  }

  if (
    (resolution === "cash_refund" || resolution === "upi_refund") &&
    breakdown.refundPayablePaise === 0 &&
    breakdown.creditAdjustmentPaise === 0
  ) {
    errors.push("No refundable or credit-adjustable amount available.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, store };
  }

  // 3. Build immutable return snapshot
  const returnId = makeId("sr");
  const returnRef = `SR-${store.nextReturnSeq}`;
  const exchangeSaleRef =
    resolution === "product_exchange"
      ? `EX-${String(store.nextExchangeSeq).padStart(4, "0")}`
      : undefined;

  const committedLines: CompletedSalesReturnLine[] = [];
  const nextMovements: ReturnStockMovement[] = [];
  const nextDamaged: ReturnDamagedRecord[] = [];
  const nextOverlay: InvoiceReturnOverlay = {
    returnedQtyByLineId: {
      ...(store.invoiceOverlays[invoice.id]?.returnedQtyByLineId ?? {}),
    },
    returnedNetByLineId: {
      ...(store.invoiceOverlays[invoice.id]?.returnedNetByLineId ?? {}),
    },
    outstandingReductionPaise:
      (store.invoiceOverlays[invoice.id]?.outstandingReductionPaise ?? 0) +
      breakdown.creditAdjustmentPaise,
  };

  for (const dl of draft.lines) {
    if (!dl.selected || dl.returnQty <= 0) continue;
    const orig = lineById.get(dl.lineId)!;
    const retVal = calculateLineReturnValuePaise(orig, dl.returnQty);

    committedLines.push({
      lineId: dl.lineId,
      sku: orig.sku,
      productName: orig.productName,
      quantity: dl.returnQty,
      returnValuePaise: retVal,
      conditions: { ...dl.conditions },
      reason: dl.reason,
      notes: dl.notes,
    });

    nextOverlay.returnedQtyByLineId[orig.lineId] =
      (nextOverlay.returnedQtyByLineId[orig.lineId] ?? 0) + dl.returnQty;
    nextOverlay.returnedNetByLineId[orig.lineId] =
      (nextOverlay.returnedNetByLineId[orig.lineId] ?? 0) + retVal;

    // Condition-based stock movements (never double-deducts damaged!)
    if (dl.conditions.good > 0) {
      nextMovements.push({
        id: makeId("rmov"),
        operationId: opId,
        returnId,
        returnRef,
        sku: orig.sku,
        productName: orig.productName,
        kind: "good_restock",
        trackingMode: orig.trackingMode,
        sellableQtyDelta:
          orig.trackingMode === "counted" ? dl.conditions.good : null,
        quarantineQty: 0,
        note:
          orig.trackingMode === "counted"
            ? "Good condition restored to sellable stock."
            : "Manual stock item — update level manually.",
        createdAt: nowIso,
        actorRole: role,
      });
    }
    for (const ck of ["damaged", "defective", "pending_inspection"] as const) {
      const qty = dl.conditions[ck];
      if (qty <= 0) continue;
      nextMovements.push({
        id: makeId("rmov"),
        operationId: opId,
        returnId,
        returnRef,
        sku: orig.sku,
        productName: orig.productName,
        kind:
          ck === "damaged"
            ? "damaged_quarantine"
            : ck === "defective"
              ? "defective_inspection"
              : "pending_inspection_hold",
        trackingMode: orig.trackingMode,
        sellableQtyDelta: null, // Never adds to sellable stock!
        quarantineQty: qty,
        note: `Held separately (${ck.replace("_", " ")}).`,
        createdAt: nowIso,
        actorRole: role,
      });
      nextDamaged.push({
        id: makeId("rdmg"),
        returnId,
        returnRef,
        sku: orig.sku,
        productName: orig.productName,
        condition: ck,
        quantity: qty,
        reason: dl.reason || "Unspecified",
        createdAt: nowIso,
      });
    }
  }

  // Exchange replacement stock deduction
  if (resolution === "product_exchange") {
    for (const ex of exchangeItems) {
      nextMovements.push({
        id: makeId("rmov"),
        operationId: opId,
        returnId,
        returnRef,
        sku: ex.sku,
        productName: ex.productName,
        kind: "exchange_sale_out",
        trackingMode: ex.trackingMode,
        sellableQtyDelta: ex.trackingMode === "counted" ? -ex.quantity : null,
        quarantineQty: 0,
        note: `Exchange replacement (${exchangeSaleRef}).`,
        createdAt: nowIso,
        actorRole: role,
      });
    }
  }

  const nextLedger = [...store.customerLedgerEntries];
  if (breakdown.creditAdjustmentPaise > 0 && !invoice.isWalkIn) {
    nextLedger.unshift({
      id: makeId("rled"),
      operationId: opId,
      returnId,
      returnRef,
      invoiceNumber: invoice.invoiceNumber,
      customerId: invoice.customerId,
      customerName: invoice.customerName,
      amountPaise: breakdown.creditAdjustmentPaise,
      kind: "return_credit_adjustment",
      createdAt: nowIso,
    });
  }

  const record: CompletedSalesReturn = {
    id: returnId,
    operationId: opId,
    draftId: draft.id,
    returnRef,
    isDemo: true,
    createdAt: nowIso,
    actorRole: role,
    actorName,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    invoiceDate: invoice.date,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    customerPhone: invoice.customerPhone,
    resolution,
    upiRefundRef: resolution === "upi_refund" ? upiRefundRef.trim() : "",
    upiRefundConfirmed: resolution === "upi_refund" && upiRefundConfirmed,
    lines: committedLines,
    exchangeItems: resolution === "product_exchange" ? [...exchangeItems] : [],
    breakdown,
    exchangeSaleRef,
  };

  const nextStore: SalesReturnsPostingStore = {
    version: 1,
    nextReturnSeq: store.nextReturnSeq + 1,
    nextExchangeSeq:
      resolution === "product_exchange"
        ? store.nextExchangeSeq + 1
        : store.nextExchangeSeq,
    completedReturns: [record, ...store.completedReturns],
    stockMovements: [...nextMovements, ...store.stockMovements],
    damagedRecords: [...nextDamaged, ...store.damagedRecords],
    customerLedgerEntries: nextLedger,
    invoiceOverlays: {
      ...store.invoiceOverlays,
      [invoice.id]: nextOverlay,
    },
    processedOperationIds: {
      ...store.processedOperationIds,
      [opId]: returnId,
    },
    postedDraftIds: {
      ...store.postedDraftIds,
      [draft.id]: returnId,
    },
  };

  if (persist && !persistStore(nextStore)) {
    return {
      ok: false,
      errors: [
        "Could not save return to browser storage. Your draft is preserved.",
      ],
      store,
    };
  }

  return { ok: true, record, store: nextStore, deduplicated: false };
}

/** Projects completed DEMO returns into dashboard summary rows. */
export function toDashboardReturnRecords(
  store: SalesReturnsPostingStore,
): SalesReturnRecord[] {
  return store.completedReturns.map((r) => ({
    id: r.id,
    returnRef: r.returnRef,
    invoiceId: r.invoiceId,
    invoiceNumber: r.invoiceNumber,
    customerName: r.customerName,
    date: r.createdAt.slice(0, 10),
    totalQty: r.lines.reduce((s, l) => s + l.quantity, 0),
    amountPaise: r.breakdown.eligibleReturnValuePaise,
    status: "resolved",
    reasonSummary: r.lines.map((l) => l.reason).join(", "),
    resolutionPlanned: r.resolution,
    isRefunded: r.breakdown.refundPayablePaise > 0,
  }));
}
