import { createCustomerRepository } from "../customers/repository/customerRepository";
import { loadPostingStore } from "../billing/postingService";
import { loadSalesOverlay } from "../sales/salesRepositoryAdapter";
import { loadSalesReturnsStore } from "../sales-returns/resolutionService";
import {
  readPurchases,
  readCollections,
  checkoutPayments,
} from "../integration/records";
import { SAMPLE_SUPPLIER_PAYMENTS_V2 } from "../suppliers/data/sampleSupplierTransactions";
import type { TransactionRecord } from "./recentTransactions";
import type { SummaryTransactionRecord } from "./salesSummary";
import { createSampleRecentTransactions } from "./recentTransactionsSampleData";

export function dashboardSales(): SummaryTransactionRecord[] | undefined {
  const store = loadPostingStore(),
    overlay = loadSalesOverlay();
  if (!store.invoices.length)
    return browserTransactions().length ? [] : undefined;
  return store.invoices.map((i) => ({
    id: i.id,
    kind: "sale",
    status: overlay.cancellations[i.id] ? "cancelled" : "completed",
    saleType: i.priceMode,
    occurredAt: i.createdAt,
    totalPaise: i.grandTotalPaise,
    payments: checkoutPayments(i).map((p) => ({
      ...p,
      againstCurrentSale: true,
    })),
  }));
}

export function browserTransactions(): TransactionRecord[] {
  const result: TransactionRecord[] = [];
  const overlay = loadSalesOverlay(),
    purchase = readPurchases();
  const returns = loadSalesReturnsStore();
  const receipts = readCollections().filter(
    (r) =>
      !r.isHistoricalReference &&
      r.source !== "historical_reference" &&
      r.source !== "immediate_sale",
  );
  const names = new Map(
    receipts.length
      ? createCustomerRepository({ integrated: true })
          .listCustomers()
          .map((c) => [c.accountId, c.shopName || c.customerName] as const)
      : [],
  );
  for (const i of loadPostingStore().invoices) {
    const extra = overlay.additionalPayments[i.id] ?? [];
    const paid = receipts
      .flatMap((r) => r.allocations)
      .filter((a) => a.targetType === "bill" && a.targetId === i.id)
      .reduce((s, a) => s + a.amountPaise, 0);
    result.push({
      id: "invoice-" + i.id,
      type: "sale",
      status: overlay.cancellations[i.id] ? "cancelled" : "completed",
      saleMode: i.priceMode,
      reference: i.invoiceNumber,
      partyName: i.customer.name,
      occurredAt: i.createdAt,
      totalPaise: i.grandTotalPaise,
      returnCreditPaise:
        returns.invoiceOverlays[i.id]?.outstandingReductionPaise,
      paidPaise:
        i.payment.appliedToBillPaise +
        paid +
        extra.reduce((s, p) => s + p.amountPaise, 0),
      paymentMethod: i.payment.method.toUpperCase(),
    });
    for (const p of extra)
      result.push({
        id: "payment-" + p.id,
        type: "payment_received",
        status: "completed",
        reference: p.receiptRef,
        partyName: i.customer.name,
        occurredAt: p.timestamp,
        totalPaise: p.amountPaise,
        paymentMethod: p.method.toUpperCase(),
      });
  }
  for (const r of receipts)
    result.push({
      id: "receipt-" + r.id,
      type: "payment_received",
      status: "completed",
      reference: r.reference,
      partyName: names.get(r.accountId) || r.accountId,
      occurredAt: r.receivedAt,
      totalPaise: r.amountPaise,
      paymentMethod: r.method,
    });
  for (const r of returns.completedReturns)
    result.push({
      id: "return-" + r.id,
      type: "sales_return",
      status: "completed",
      reference: r.returnRef,
      partyName: r.customerName,
      occurredAt: r.createdAt,
      totalPaise: r.breakdown.eligibleReturnValuePaise,
      paymentMethod: r.resolution.replaceAll("_", " "),
    });
  for (const p of purchase?.purchases ?? [])
    if (!p.operationId.startsWith("seed-") && p.documentStatus === "posted")
      result.push({
        id: "purchase-" + p.id,
        type: "purchase",
        status: "completed",
        reference: p.billRef || p.internalRef,
        partyName: p.supplierNameSnapshot,
        occurredAt: p.postedAt,
        totalPaise: p.supplierPayablePaise,
        paidPaise: purchase?.supplierPayments
          .flatMap((v) => v.allocations)
          .filter((a) => a.purchaseId === p.id)
          .reduce((s, a) => s + a.amountPaise, 0),
      });
  for (const p of purchase?.supplierPayments ?? [])
    if (!SAMPLE_SUPPLIER_PAYMENTS_V2.some((s) => s.id === p.id))
      result.push({
        id: "supplier-" + p.id,
        type: "payment_made",
        status: "completed",
        reference: p.reference,
        partyName:
          purchase?.purchases.find((b) => b.supplierId === p.supplierId)
            ?.supplierNameSnapshot ?? p.supplierId,
        occurredAt: `${p.paymentDate}T${p.paymentTime || "12:00"}:00+05:30`,
        totalPaise: p.amountPaise,
        paymentMethod: p.method,
      });
  for (const p of purchase?.carrierPayments ?? []) {
    if (p.operationId.startsWith("seed-")) continue;
    // Freight paid directly to a carrier never settles the supplier bill.
    result.push({
      id: "carrier-" + p.id,
      type: "payment_made",
      status: "completed",
      reference: p.reference,
      partyName: p.carrierName,
      occurredAt:
        p.paymentDate +
        "T" +
        new Date(p.timestamp).toLocaleTimeString("en-GB", {
          timeZone: "Asia/Kolkata",
          hourCycle: "h23",
        }) +
        "+05:30",
      totalPaise: p.amountPaise,
      paymentMethod: p.method,
    });
  }
  return result;
}
export function readTransactions(referenceDate: Date) {
  const browser = browserTransactions();
  return browser.length
    ? browser
    : createSampleRecentTransactions(referenceDate);
}
