import { createSettingsPreviewRepository } from "../settings/settingsRepository.ts";
import type { TrackedStock } from "../home/stockAlerts.ts";
import type { InventoryProduct } from "../inventory/inventoryData.ts";
import { calculateCheckoutSummary, WALK_IN_CUSTOMER } from "./checkoutLogic.ts";
import type {
  BillingCheckoutDraft,
  BillingCustomerRecord,
  BillingPaymentMethod,
} from "./checkoutTypes.ts";
import type { BillingDraft, BillingPriceMode, UserRole } from "./types.ts";

/**
 * Isolated storage key for Phase 12.3 DEMO posted sales, stock overrides,
 * stock movements, and customer credit ledger.
 * Strictly separate from the main Dexie/IndexedDB application database.
 */
export const BILLING_POSTING_STORE_KEY = "aparts.billing.postingStore.v1";

export interface PostedSaleLine {
  serialNo: number;
  lineId: string;
  sku: string;
  name: string;
  unit: string;
  quantity: number;
  unitPricePaise: number;
  grossPaise: number;
  itemDiscountPaise: number;
  allocatedBillDiscountPaise: number;
  totalDiscountPaise: number;
  finalLinePaise: number;
}

export interface PostedSalePayment {
  method: BillingPaymentMethod;
  cashReceivedPaise: number;
  upiReceivedPaise: number;
  upiReference: string;
  upiManuallyConfirmed: boolean;
  totalReceivedPaise: number;
  appliedToBillPaise: number;
  changeToReturnPaise: number;
  balanceDuePaise: number;
}

/**
 * Immutable posted sale snapshot for Phase 12.3 invoice preview, printing,
 * sharing, and future Phase 13 Sales History integration.
 * Intentionally excludes purchase costs, profit margins, private notes,
 * and internal stock counts.
 */
export interface PostedSaleInvoice {
  id: string;
  operationId: string;
  draftId: string;
  invoiceNumber: string;
  shopName?: string;
  isDemo: true;
  createdAt: string;
  priceMode: BillingPriceMode;
  createdByRole: UserRole;
  customer: {
    id: string;
    name: string;
    phone: string;
    location: string;
    type: BillingPriceMode;
    isWalkIn: boolean;
  };
  lines: PostedSaleLine[];
  itemCount: number;
  totalQuantity: number;
  subtotalPaise: number;
  itemDiscountsTotalPaise: number;
  billDiscountPaise: number;
  totalDiscountPaise: number;
  grandTotalPaise: number;
  payment: PostedSalePayment;
}

/**
 * Phase 10 Stock Management compatible movement record.
 */
export interface BillingStockMovement {
  id: string;
  operationId: string;
  invoiceId: string;
  invoiceNumber: string;
  sku: string;
  productName: string;
  kind: "sale_out";
  quantityDelta: number;
  previousStock: TrackedStock;
  nextStock: TrackedStock;
  note?: string;
  createdAt: string;
  actorRole: UserRole;
}

/**
 * Phase 14 Customers & Credit compatible ledger entry.
 */
export interface CustomerCreditLedgerEntry {
  id: string;
  operationId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  kind: "sale_credit";
  amountPaise: number;
  previousBalancePaise: number;
  nextBalancePaise: number;
  createdAt: string;
  actorRole: UserRole;
}

export interface BillingPostingStore {
  version: 1;
  nextInvoiceSeq: number;
  invoices: PostedSaleInvoice[];
  stockOverrides: Record<string, TrackedStock>;
  stockMovements: BillingStockMovement[];
  creditLedger: CustomerCreditLedgerEntry[];
  /** Extra balance deltas keyed by customerId (applied over base customer records). */
  customerBalanceDeltas: Record<string, number>;
  /** Processed operationIds for strict retry/double-submit idempotency. */
  processedOperationIds: Record<string, string>;
  /** Posted draftIds so the same draft can never be posted twice. */
  postedDraftIds: Record<string, string>;
}

export type ConfirmBillResult =
  | {
      ok: true;
      invoice: PostedSaleInvoice;
      store: BillingPostingStore;
      deduplicated: boolean;
    }
  | {
      ok: false;
      errors: string[];
      store: BillingPostingStore;
    };

export function createEmptyPostingStore(): BillingPostingStore {
  return {
    version: 1,
    nextInvoiceSeq: 1,
    invoices: [],
    stockOverrides: {},
    stockMovements: [],
    creditLedger: [],
    customerBalanceDeltas: {},
    processedOperationIds: {},
    postedDraftIds: {},
  };
}

export function formatDemoInvoiceNumber(seq: number): string {
  const safeSeq = Math.max(1, Math.trunc(seq));
  return `INV-DEMO-${String(safeSeq).padStart(4, "0")}`;
}

export function getStockOverrideMap(
  store: BillingPostingStore,
): ReadonlyMap<string, TrackedStock> {
  return new Map(Object.entries(store.stockOverrides));
}

export function applyCustomerBalanceDeltas(
  customers: readonly BillingCustomerRecord[],
  store: BillingPostingStore,
): BillingCustomerRecord[] {
  return customers.map((customer) => {
    if (customer.isWalkIn) return customer;
    const delta = store.customerBalanceDeltas[customer.id] ?? 0;
    if (delta === 0) return customer;
    return {
      ...customer,
      outstandingPaise: customer.outstandingPaise + delta,
    };
  });
}

export function loadPostingStore(): BillingPostingStore {
  if (typeof window === "undefined") return createEmptyPostingStore();
  try {
    const raw = window.localStorage.getItem(BILLING_POSTING_STORE_KEY);
    if (!raw) return createEmptyPostingStore();
    const parsed = JSON.parse(raw) as Partial<BillingPostingStore>;
    if (parsed && parsed.version === 1 && Array.isArray(parsed.invoices)) {
      return {
        version: 1,
        nextInvoiceSeq:
          typeof parsed.nextInvoiceSeq === "number" &&
          parsed.nextInvoiceSeq >= 1
            ? Math.trunc(parsed.nextInvoiceSeq)
            : parsed.invoices.length + 1,
        invoices: parsed.invoices,
        stockOverrides: parsed.stockOverrides ?? {},
        stockMovements: Array.isArray(parsed.stockMovements)
          ? parsed.stockMovements
          : [],
        creditLedger: Array.isArray(parsed.creditLedger)
          ? parsed.creditLedger
          : [],
        customerBalanceDeltas: parsed.customerBalanceDeltas ?? {},
        processedOperationIds: parsed.processedOperationIds ?? {},
        postedDraftIds: parsed.postedDraftIds ?? {},
      };
    }
  } catch {
    // Recover gracefully from corrupted or unavailable storage
  }
  return createEmptyPostingStore();
}

function persistPostingStore(store: BillingPostingStore):
  | {
      ok: true;
    }
  | {
      ok: false;
      error: string;
    } {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(
      BILLING_POSTING_STORE_KEY,
      JSON.stringify(store),
    );
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Could not save bill to browser storage. Your draft is preserved.",
    };
  }
}

/**
 * Computes next stock state after a sale line.
 * - Counted stock with known numeric qty deducts exact sold quantity (allows
 *   negative stock per existing APARTS policy instead of silently blocking).
 * - Unset counted stock (qty: null) stays unset with a movement note (never invents 0).
 * - Manual status-only products NEVER invent a numeric quantity.
 */
function computeNextStockForSale(
  previous: TrackedStock,
  soldQty: number,
): { next: TrackedStock; note?: string } {
  if (previous.mode === "counted") {
    if (typeof previous.qty === "number") {
      const nextQty = Math.trunc(previous.qty) - soldQty;
      return {
        next: { ...previous, qty: nextQty },
        note:
          nextQty < 0
            ? "Negative stock after sale — review required."
            : undefined,
      };
    }
    return {
      next: { ...previous },
      note: "Opening stock unset; quantity not deducted.",
    };
  }
  return {
    next: { ...previous },
    note: "Manual status-only product; stock level unchanged.",
  };
}

function createRecordId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Atomically validates and posts a completed bill into the isolated store.
 * Guaranteed idempotent by BOTH `operationId` and `draft.id`.
 * Never mutates the passed `store`, `products`, `draft`, or `customer`.
 */
export function confirmBillAtomically(params: {
  store: BillingPostingStore;
  draft: BillingDraft;
  checkout: BillingCheckoutDraft;
  customer: BillingCustomerRecord;
  products: readonly InventoryProduct[];
  role: UserRole;
  operationId: string;
  nowIso?: string;
  persist?: boolean;
}): ConfirmBillResult {
  const {
    store,
    draft,
    checkout,
    customer,
    products,
    role,
    operationId,
    nowIso = new Date().toISOString(),
    persist = true,
  } = params;

  const trimmedOpId = operationId.trim();
  if (!trimmedOpId) {
    return {
      ok: false,
      errors: ["Missing operation ID. Please retry."],
      store,
    };
  }

  // 1. Idempotency check (retry-safe & double-post prevention)
  const existingInvoiceId =
    store.processedOperationIds[trimmedOpId] ?? store.postedDraftIds[draft.id];
  if (existingInvoiceId) {
    const existing = store.invoices.find((inv) => inv.id === existingInvoiceId);
    if (existing) {
      return { ok: true, invoice: existing, store, deduplicated: true };
    }
  }

  // 2. Full re-validation of cart, catalog eligibility, prices, discounts, customer & payments
  const errors: string[] = [];
  if (draft.items.length === 0) {
    return {
      ok: false,
      errors: ["Cart is empty. Add at least one product before confirming."],
      store,
    };
  }

  const productBySku = new Map<string, InventoryProduct>();
  for (const p of products) {
    productBySku.set(p.sku.toLowerCase(), p);
  }

  if (!customer.isWalkIn && customer.archived) {
    errors.push("Selected customer is archived. Choose an active customer.");
  }

  for (const item of draft.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      errors.push(`${item.name}: Enter a positive whole-number quantity.`);
    }
    const product = productBySku.get(item.sku.toLowerCase());
    if (!product) {
      errors.push(`${item.name}: Product is no longer available in catalog.`);
      continue;
    }
    if (product.archived) {
      errors.push(`${item.name}: Archived products cannot be billed.`);
    }
    if (item.unitPricePaise === null) {
      errors.push(`${item.name}: Selling price is missing.`);
    } else if (item.unitPricePaise < 0) {
      errors.push(`${item.name}: Selling price cannot be negative.`);
    } else if (item.unitPricePaise === 0 && !item.zeroPriceConfirmed) {
      errors.push(`${item.name}: Confirm explicit ₹0 selling price in cart.`);
    }
    const catalogPrice =
      draft.priceMode === "retail"
        ? product.retailPricePaise
        : product.wholesalePricePaise;
    if (
      role !== "owner" &&
      item.isPriceOverridden &&
      item.unitPricePaise !== catalogPrice
    ) {
      errors.push(`${item.name}: Only Owner can override selling prices.`);
    }
  }

  const effectiveCustomer = customer.isWalkIn
    ? WALK_IN_CUSTOMER
    : {
        ...customer,
        outstandingPaise:
          customer.outstandingPaise +
          (store.customerBalanceDeltas[customer.id] ?? 0),
      };

  const summary = calculateCheckoutSummary({
    items: draft.items,
    checkout,
    customer: effectiveCustomer,
    role,
  });

  if (!summary.canReview) {
    for (const err of summary.validationErrors) {
      if (!errors.includes(err)) errors.push(err);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, store };
  }

  // 3. Build immutable invoice snapshot
  const invoiceId = createRecordId("inv");
  const invoiceNumber = formatDemoInvoiceNumber(store.nextInvoiceSeq);
  const postedLines: PostedSaleLine[] = summary.lines.map((line, index) => ({
    serialNo: index + 1,
    lineId: line.lineId,
    sku: line.sku,
    name: line.name,
    unit: "pc",
    quantity: line.quantity,
    unitPricePaise: line.unitPricePaise ?? 0,
    grossPaise: line.grossPaise,
    itemDiscountPaise: line.itemDiscountPaise,
    allocatedBillDiscountPaise: line.allocatedBillDiscountPaise,
    totalDiscountPaise:
      line.itemDiscountPaise + line.allocatedBillDiscountPaise,
    finalLinePaise: line.finalLinePaise,
  }));

  const invoice: PostedSaleInvoice = {
    id: invoiceId,
    operationId: trimmedOpId,
    draftId: draft.id,
    invoiceNumber,
    shopName:
      createSettingsPreviewRepository().loadSettings().shopProfile.businessName,
    isDemo: true,
    createdAt: nowIso,
    priceMode: draft.priceMode,
    createdByRole: role,
    customer: {
      id: effectiveCustomer.id,
      name: effectiveCustomer.name,
      phone: effectiveCustomer.phone,
      location: effectiveCustomer.location,
      type: effectiveCustomer.type,
      isWalkIn: Boolean(effectiveCustomer.isWalkIn),
    },
    lines: postedLines,
    itemCount: summary.itemCount,
    totalQuantity: summary.totalQuantity,
    subtotalPaise: summary.grossSubtotalPaise,
    itemDiscountsTotalPaise: summary.itemDiscountsTotalPaise,
    billDiscountPaise: summary.billDiscountPaise,
    totalDiscountPaise:
      summary.itemDiscountsTotalPaise + summary.billDiscountPaise,
    grandTotalPaise: summary.grandTotalPaise,
    payment: {
      method: checkout.payment.method,
      cashReceivedPaise: summary.cashReceivedPaise,
      upiReceivedPaise: summary.upiReceivedPaise,
      upiReference:
        summary.upiReceivedPaise > 0
          ? checkout.payment.upiReference.trim()
          : "",
      upiManuallyConfirmed:
        summary.upiReceivedPaise > 0 && checkout.payment.upiConfirmed,
      totalReceivedPaise: summary.totalReceivedPaise,
      appliedToBillPaise: summary.appliedToBillPaise,
      changeToReturnPaise: summary.changeToReturnPaise,
      balanceDuePaise: summary.balanceDuePaise,
    },
  };

  // 4. Prepare isolated stock updates & movements (atomic copy-on-write)
  const nextStockOverrides: Record<string, TrackedStock> = {
    ...store.stockOverrides,
  };
  const newMovements: BillingStockMovement[] = [];

  for (const line of postedLines) {
    const product = productBySku.get(line.sku.toLowerCase())!;
    const currentStock = nextStockOverrides[line.sku] ?? product.stock;
    const { next, note } = computeNextStockForSale(currentStock, line.quantity);
    nextStockOverrides[line.sku] = next;
    newMovements.push({
      id: createRecordId("mov"),
      operationId: trimmedOpId,
      invoiceId,
      invoiceNumber,
      sku: line.sku,
      productName: line.name,
      kind: "sale_out",
      quantityDelta: -line.quantity,
      previousStock: currentStock,
      nextStock: next,
      note,
      createdAt: nowIso,
      actorRole: role,
    });
  }

  // 5. Prepare customer credit ledger update (if unpaid balance > 0)
  const nextCustomerBalanceDeltas = { ...store.customerBalanceDeltas };
  const newCreditEntries: CustomerCreditLedgerEntry[] = [];
  if (summary.balanceDuePaise > 0 && !effectiveCustomer.isWalkIn) {
    const prevDelta = nextCustomerBalanceDeltas[effectiveCustomer.id] ?? 0;
    const prevBalance = effectiveCustomer.outstandingPaise;
    const nextBalance = prevBalance + summary.balanceDuePaise;
    nextCustomerBalanceDeltas[effectiveCustomer.id] =
      prevDelta + summary.balanceDuePaise;
    newCreditEntries.push({
      id: createRecordId("cr"),
      operationId: trimmedOpId,
      invoiceId,
      invoiceNumber,
      customerId: effectiveCustomer.id,
      customerName: effectiveCustomer.name,
      kind: "sale_credit",
      amountPaise: summary.balanceDuePaise,
      previousBalancePaise: prevBalance,
      nextBalancePaise: nextBalance,
      createdAt: nowIso,
      actorRole: role,
    });
  }

  // 6. Commit atomically into nextStore snapshot
  const nextStore: BillingPostingStore = {
    version: 1,
    nextInvoiceSeq: store.nextInvoiceSeq + 1,
    invoices: [invoice, ...store.invoices],
    stockOverrides: nextStockOverrides,
    stockMovements: [...newMovements, ...store.stockMovements],
    creditLedger: [...newCreditEntries, ...store.creditLedger],
    customerBalanceDeltas: nextCustomerBalanceDeltas,
    processedOperationIds: {
      ...store.processedOperationIds,
      [trimmedOpId]: invoiceId,
    },
    postedDraftIds: {
      ...store.postedDraftIds,
      [draft.id]: invoiceId,
    },
  };

  if (persist) {
    const saved = persistPostingStore(nextStore);
    if (!saved.ok) {
      return { ok: false, errors: [saved.error], store };
    }
  }

  return { ok: true, invoice, store: nextStore, deduplicated: false };
}

/**
 * Future integration facade for Phases 09, 10, 13, and 14.
 */
export interface BillingPostingService {
  getInvoices: () => readonly PostedSaleInvoice[];
  getStockMovements: () => readonly BillingStockMovement[];
  getCreditLedger: () => readonly CustomerCreditLedgerEntry[];
  confirmBill: typeof confirmBillAtomically;
}
