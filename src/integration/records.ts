import type { StockManagementState } from "../stock-management/types.ts";
import {
  loadPostingStore,
  type PostedSaleInvoice,
} from "../billing/postingService.ts";
import { loadSalesOverlay } from "../sales/salesRepositoryAdapter.ts";
import { loadSalesReturnsStore } from "../sales-returns/resolutionService.ts";
import type { Phase11LedgerState } from "../purchases/types/phase114.ts";
import type { CustomerReceiptRecord } from "../customers/types/customerLedgerTypes.ts";
import type { InventoryProduct } from "../inventory/inventoryData.ts";
import type {
  InvoicePaymentEntry,
  PostedInvoiceRecord,
} from "../sales/types.ts";
import type { ReturnableInvoice } from "../sales-returns/types.ts";
import { getKolkataDateKey } from "../home/salesSummary.ts";

export function readLocal<T>(key: string): T | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
export function readPurchases() {
  const state = readLocal<Phase11LedgerState>("aparts.preview.phase11.tx.v1");
  return state?.version === 1 ? state : null;
}
export function readCollections() {
  const data = readLocal<{ addedReceipts: CustomerReceiptRecord[] }>(
    "aparts.preview.customer-ledger.v1",
  );
  return (
    data?.addedReceipts?.filter(
      (r) => r.status === undefined || r.status === "posted",
    ) ?? []
  );
}
export const shopDay = (iso: string) => getKolkataDateKey(new Date(iso));
export function checkoutPayments(i: PostedSaleInvoice): InvoicePaymentEntry[] {
  const upi = Math.min(
    i.payment.appliedToBillPaise,
    i.payment.upiReceivedPaise,
  );
  return (["cash", "upi"] as const)
    .map((method) => ({
      id: i.id + "-" + method,
      method,
      amountPaise: method === "upi" ? upi : i.payment.appliedToBillPaise - upi,
      isCheckout: true,
      recordedBy: "Shop Owner",
      timestamp: i.createdAt,
    }))
    .filter((p) => p.amountPaise > 0);
}
// Read the immutable checkout exactly once. SalesApp applies its own payment overlay.
export function salesInvoices(): PostedInvoiceRecord[] {
  const returns = loadSalesReturnsStore(),
    receipts = readCollections();
  return loadPostingStore().invoices.map((i): PostedInvoiceRecord => {
    const payments = checkoutPayments(i);
    for (const r of receipts)
      for (const a of r.allocations) {
        if (a.targetType === "bill" && a.targetId === i.id)
          payments.push({
            id: r.id,
            receiptRef: r.reference,
            method: r.method === "UPI" ? "upi" : "cash",
            amountPaise: a.amountPaise,
            isCheckout: false,
            recordedBy: r.actor ?? "Shop Owner",
            timestamp: r.receivedAt,
          });
      }
    const received = payments.reduce((s, p) => s + p.amountPaise, 0);
    const reduction =
      returns.invoiceOverlays[i.id]?.outstandingReductionPaise ?? 0;
    const due = Math.max(0, i.grandTotalPaise - received - reduction);
    const entries = returns.completedReturns
      .filter((r) => r.invoiceId === i.id)
      .map((r) => ({
        id: r.id,
        returnRef: r.returnRef,
        itemsSummary: r.lines.map((l) => l.productName).join(", "),
        returnedQty: r.lines.reduce((s, l) => s + l.quantity, 0),
        amountPaise: r.breakdown.eligibleReturnValuePaise,
        reason: r.lines[0]?.reason ?? "",
        recordedBy: r.actorName,
        timestamp: r.createdAt,
      }));
    return {
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      shopName: i.shopName,
      timestamp: i.createdAt,
      priceMode: i.priceMode,
      customerId: i.customer.id,
      customerName: i.customer.name,
      customerPhone: i.customer.phone,
      customerLocation: i.customer.location,
      recordedBy: "Shop Owner",
      recordedByRole: "owner",
      items: i.lines.map((l) => ({
        lineId: l.lineId,
        sku: l.sku,
        name: l.name,
        qty: l.quantity,
        unit: l.unit,
        unitPricePaise: l.unitPricePaise,
        discountPaise: l.itemDiscountPaise,
        lineTotalPaise: l.grossPaise - l.itemDiscountPaise,
      })),
      subtotalPaise: i.subtotalPaise - i.itemDiscountsTotalPaise,
      billDiscountPaise: i.billDiscountPaise,
      roundingPaise: 0,
      grandTotalPaise: i.grandTotalPaise,
      paymentMethod:
        i.payment.method === "partial" ? "credit" : i.payment.method,
      paymentStatus: due === 0 ? "paid" : received ? "partial" : "unpaid",
      returnStatus: !entries.length
        ? "none"
        : entries.reduce((s, r) => s + r.returnedQty, 0) >= i.totalQuantity
          ? "returned"
          : "partially_returned",
      payments,
      amountReceivedPaise: received,
      changeReturnedPaise: i.payment.changeToReturnPaise,
      remainingBalancePaise: due,
      returns: entries,
    };
  });
}
export function returnInvoices(
  products: readonly InventoryProduct[],
): ReturnableInvoice[] {
  const sales = new Map(salesInvoices().map((s) => [s.id, s])),
    overlay = loadSalesOverlay();
  return loadPostingStore().invoices.map((i) => {
    const payments = [
      ...sales.get(i.id)!.payments,
      ...(overlay.additionalPayments[i.id] ?? []),
    ];
    const paid = (method: string) =>
      payments.reduce(
        (s, p) => s + (p.method === method ? p.amountPaise : 0),
        0,
      );
    return {
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      date: shopDay(i.createdAt),
      priceMode: i.priceMode,
      status: overlay.cancellations[i.id] ? "cancelled" : "posted",
      customerId: i.customer.id,
      customerName: i.customer.name,
      customerPhone: i.customer.phone,
      isWalkIn: i.customer.isWalkIn,
      paymentMethod: i.payment.method,
      grandTotalPaise: i.grandTotalPaise,
      cashPaidPaise: paid("cash"),
      upiPaidPaise: paid("upi"),
      invoiceOutstandingPaise: Math.max(
        0,
        i.grandTotalPaise - paid("cash") - paid("upi"),
      ),
      lines: i.lines.map((l) => {
        const product = products.find((p) => p.sku === l.sku);
        return {
          lineId: l.lineId,
          sku: l.sku,
          productName: l.name,
          photo: product?.photo ?? null,
          trackingMode: product?.stock.mode ?? "manual",
          unit: l.unit,
          originalQty: l.quantity,
          previouslyReturnedQty: 0,
          originalUnitPricePaise: l.unitPricePaise,
          originalGrossPaise: l.grossPaise,
          allocatedDiscountPaise: l.totalDiscountPaise,
          originalNetPaise: l.finalLinePaise,
          previouslyReturnedNetPaise: 0,
        };
      }),
    };
  });
}

// Rebuild from opening stock, never from the previous projection or posting overrides.
export function projectStock(products: InventoryProduct[]) {
  const delta = new Map<string, number>();
  const add = (sku: string, n: number) =>
    delta.set(sku, (delta.get(sku) ?? 0) + n);
  const overlay = loadSalesOverlay();
  for (const m of readPurchases()?.stockMovements ?? [])
    add(m.productSku, m.receivedQty);
  for (const m of loadPostingStore().stockMovements)
    if (!overlay.cancellations[m.invoiceId]) add(m.sku, m.quantityDelta);
  for (const m of loadSalesReturnsStore().stockMovements)
    if (m.sellableQtyDelta !== null) add(m.sku, m.sellableQtyDelta);
  const local = readLocal<StockManagementState>(
    "aparts.stockManagement.preview.v1",
  );
  const manual = new Map<string, InventoryProduct["stock"]>();
  for (const m of local?.movements ?? []) {
    if (
      m.isSampleExternal ||
      m.operationId.startsWith("seed-") ||
      !m.affectsSellableStock
    )
      continue;
    if (m.updatedStock.mode === "manual") {
      if (!manual.has(m.sku)) manual.set(m.sku, m.updatedStock);
    } else add(m.sku, (m.stockIn ?? 0) - (m.stockOut ?? 0));
  }
  return products.map((p) => {
    if (p.stock.mode === "manual" && manual.has(p.sku))
      return { ...p, stock: manual.get(p.sku)! };
    const n = delta.get(p.sku);
    if (!n || p.stock.mode !== "counted" || p.stock.qty === null) return p;
    return { ...p, stock: { ...p.stock, qty: p.stock.qty + n } };
  });
}

// Phase 11 can receive a part that was listed only in a supplier's purchase catalog.
// The received units are counted by projectStock, so start the projection at zero.
export function receiptProducts(): InventoryProduct[] {
  const ledger = readPurchases();
  const result = new Map<string, InventoryProduct>();
  for (const m of ledger?.stockMovements ?? []) {
    if (!m.productSku || result.has(m.productSku)) continue;
    const line = ledger?.purchases
      .find((p) => p.id === m.purchaseId)
      ?.lines.find((l) => l.id === m.purchaseLineId);
    if (!line) continue;
    result.set(m.productSku, {
      sku: m.productSku,
      name: m.productName,
      category: line.category ?? "Spare Parts",
      photo: line.photoIndex ?? null,
      retailPricePaise: null,
      wholesalePricePaise: null,
      stock:
        m.trackingMode === "manual"
          ? { mode: "manual", level: null }
          : { mode: "counted", qty: 0, lowStockThreshold: 0 },
    });
  }
  return [...result.values()];
}
