import { computeCustomerDetailsFinancials } from "../customers/services/customerLedgerEngine.ts";
import { createCustomerLedgerRepository } from "../customers/repository/customerLedgerRepository.ts";
import { loadPostingStore } from "../billing/postingService.ts";
import { loadSalesOverlay } from "../sales/salesRepositoryAdapter.ts";
import { loadSalesReturnsStore } from "../sales-returns/resolutionService.ts";
import { SAMPLE_SUPPLIER_PAYMENTS_V2 } from "../suppliers/data/sampleSupplierTransactions.ts";
import type { InventoryProduct } from "../inventory/inventoryData.ts";
import type {
  ReportsDataset,
  ReportProductCatalogItem,
} from "../reports/types.ts";
import {
  readPurchases,
  readCollections,
  shopDay,
  checkoutPayments,
} from "./records.ts";
import { createCustomerRepository } from "../customers/repository/customerRepository.ts";

export function browserReport(
  products: readonly InventoryProduct[],
): ReportsDataset {
  const store = loadPostingStore(),
    overlay = loadSalesOverlay(),
    purchase = readPurchases();
  const invoices = store.invoices.filter((i) => !overlay.cancellations[i.id]);
  const customers = new Map(
    createCustomerRepository({ integrated: true })
      .listCustomers()
      .map((c) => [c.accountId, c.shopName || c.customerName]),
  );
  const ledger = createCustomerLedgerRepository({
    integrated: true,
  }).getDataset();
  const receipts = readCollections();
  const returns = loadSalesReturnsStore().completedReturns;
  const customerOpeningDues = Array.from(customers, ([partyId, partyName]) => {
    const closing = computeCustomerDetailsFinancials(
      partyId,
      ledger,
    ).outstandingPaise;
    const credit = invoices
      .filter((i) => i.customer.id === partyId)
      .reduce((sum, i) => sum + i.payment.balanceDuePaise, 0);
    const collected =
      receipts
        .filter((r) => r.accountId === partyId)
        .reduce((sum, r) => sum + r.amountPaise, 0) +
      invoices
        .filter((i) => i.customer.id === partyId)
        .flatMap((i) => overlay.additionalPayments[i.id] ?? [])
        .reduce((sum, p) => sum + p.amountPaise, 0);
    const adjustments = returns
      .filter(
        (r) =>
          r.customerId === partyId &&
          invoices.some((i) => i.id === r.invoiceId),
      )
      .reduce((sum, r) => sum + r.breakdown.creditAdjustmentPaise, 0);
    return {
      id: "base-" + partyId,
      partyId,
      partyName,
      label: "Prior balance",
      date: null,
      amountPaise: closing - credit + collected + adjustments,
    };
  }).filter((r) => r.amountPaise !== 0);
  const catalog = products.map((p): ReportProductCatalogItem => ({
    sku: p.sku,
    name: p.name,
    unit: "pcs",
    category:
      p.category === "Pressure Cooker" ||
      p.category === "Refrigerator" ||
      p.category === "Gas Stove" ||
      p.category === "Washing Machine"
        ? p.category
        : "Others",
  }));
  const category = (sku: string) =>
    catalog.find((p) => p.sku === sku)?.category ?? "Others";
  const purchases =
    purchase?.purchases.filter(
      (p) =>
        p.documentStatus === "posted" && !p.operationId.startsWith("seed-"),
    ) ?? [];
  const payments =
    purchase?.supplierPayments.filter(
      (p) => !SAMPLE_SUPPLIER_PAYMENTS_V2.some((s) => s.id === p.id),
    ) ?? [];
  return {
    referenceToday: shopDay(new Date().toISOString()),
    timezone: "Asia/Kolkata",
    isDemoData: true,
    customerOpeningDues,
    openingBalances: {
      receivablesPaise: customerOpeningDues.reduce(
        (s, d) => s + d.amountPaise,
        0,
      ),
      supplierPayablesPaise: 0,
      carrierPayablesPaise: 0,
    },
    products: catalog,
    inventorySnapshot: products.map((p, index) => ({
      ...catalog[index]!,
      trackingMode: p.stock.mode,
      qty: p.stock.mode === "counted" ? p.stock.qty : null,
      lowStockThreshold:
        p.stock.mode === "counted" ? p.stock.lowStockThreshold : null,
      manualLevel: p.stock.mode === "manual" ? p.stock.level : null,
      avgCostPaise: null,
      retailPricePaise: p.retailPricePaise,
      wholesalePricePaise: p.wholesalePricePaise,
      archived: p.archived,
    })),
    sales: invoices.map((i) => {
      const paid = checkoutPayments(i);
      return {
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        date: shopDay(i.createdAt),
        timestampIso: i.createdAt,
        priceMode: i.priceMode,
        customerId: i.customer.id,
        customerName: i.customer.name,
        staffId: "owner",
        staffName: "Shop Owner",
        paymentMethod: i.payment.method,
        lines: i.lines.map((l) => ({
          lineId: l.lineId,
          sku: l.sku,
          productName: l.name,
          category: category(l.sku),
          quantity: l.quantity,
          unitPricePaise: l.unitPricePaise,
          grossPaise: l.grossPaise,
          discountPaise: l.totalDiscountPaise,
          netPaise: l.finalLinePaise,
          historicalUnitCostPaise: null,
        })),
        grossTotalPaise: i.lines.reduce((s, l) => s + l.grossPaise, 0),
        discountTotalPaise: i.totalDiscountPaise,
        netTotalPaise: i.grandTotalPaise,
        cashTenderedPaise: i.payment.cashReceivedPaise,
        changeReturnedPaise: i.payment.changeToReturnPaise,
        cashReceivedAtBillingPaise:
          paid.find((p) => p.method === "cash")?.amountPaise ?? 0,
        upiReceivedAtBillingPaise:
          paid.find((p) => p.method === "upi")?.amountPaise ?? 0,
        creditIssuedPaise: i.payment.balanceDuePaise,
      };
    }),
    salesReturns: returns.map((r) => ({
      id: r.id,
      creditAdjustmentPaise: r.breakdown.creditAdjustmentPaise,
      refundPaidPaise: r.breakdown.refundPayablePaise,
      returnNumber: r.returnRef,
      invoiceId: r.invoiceId,
      invoiceNumber: r.invoiceNumber,
      date: shopDay(r.createdAt),
      customerId: r.customerId,
      customerName: r.customerName,
      refundMethod:
        r.resolution === "upi_refund"
          ? "upi"
          : r.resolution === "credit_adjustment"
            ? "credit_adjustment"
            : "cash",
      amountPaise: r.breakdown.eligibleReturnValuePaise,
      lines: r.lines.map((l) => ({
        sku: l.sku,
        productName: l.productName,
        category: category(l.sku),
        quantity: l.quantity,
        amountPaise: l.returnValuePaise,
        historicalUnitCostPaise: null,
      })),
    })),
    customerCollections: [
      ...receipts.map((r) => ({
        id: r.id,
        receiptNumber: r.reference,
        date: shopDay(r.receivedAt),
        customerId: r.accountId,
        customerName: customers.get(r.accountId) ?? r.accountId,
        method: r.method === "Cash" ? ("cash" as const) : ("upi" as const),
        amountPaise: r.amountPaise,
      })),
      ...invoices.flatMap((i) =>
        (overlay.additionalPayments[i.id] ?? []).map((p) => ({
          id: p.id,
          receiptNumber: p.receiptRef ?? p.id,
          date: shopDay(p.timestamp),
          customerId: i.customer.id,
          customerName: i.customer.name,
          method: p.method,
          amountPaise: p.amountPaise,
        })),
      ),
    ],
    purchases: purchases.map((p) => ({
      id: p.id,
      billNumber: p.billRef || p.internalRef,
      date: p.billDate,
      supplierId: p.supplierId,
      supplierName: p.supplierNameSnapshot,
      items: p.lines.map((l) => ({
        sku: l.productSku,
        productName: l.productName,
        category: category(l.productSku),
        billedQty: l.billedQty,
        receivedQty: l.receivedQty,
        unitCostPaise: l.unitRatePaise,
        lineSubtotalPaise: l.lineSubtotalPaise,
      })),
      productSubtotalPaise: p.productSubtotalPaise,
      supplierFreightPaise: p.supplierPayablePaise - p.productSubtotalPaise,
      externalCarrierFreightPaise: p.carrierPayablePaise,
      externalCarrierName: p.carrierName,
      supplierPayablePaise: p.supplierPayablePaise,
    })),
    supplierPayments: payments.map((p) => ({
      id: p.id,
      reference: p.reference,
      date: p.paymentDate,
      supplierId: p.supplierId,
      supplierName:
        purchase?.purchases.find((b) => b.supplierId === p.supplierId)
          ?.supplierNameSnapshot ?? p.supplierId,
      method:
        p.method === "Cash"
          ? "cash"
          : p.method === "UPI"
            ? "upi"
            : "bank_transfer",
      amountPaise: p.amountPaise,
    })),
    carrierPayments: (purchase?.carrierPayments ?? [])
      .filter((p) => !p.operationId.startsWith("seed-"))
      .map((p) => ({
        id: p.id,
        date: p.paymentDate,
        carrierName: p.carrierName,
        amountPaise: p.amountPaise,
        method: p.method === "Cash" ? "cash" : "upi",
      })),
    purchaseReturns: [],
    otherCashMovements: [],
  };
}
