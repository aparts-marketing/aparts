import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEmptyOverlayState } from "../src/sales/salesRepositoryAdapter.ts";
import {
  applyOverlayToInvoices,
  buildInvoiceCancellationAtomic,
  computeSalesSummary,
  filterAndSortInvoices,
  formatInvoiceShareText,
  formatReceiptShareText,
  recordInvoicePaymentAtomic,
} from "../src/sales/salesRules.ts";
import { createSampleInvoices } from "../src/sales/sampleSalesData.ts";
import { DEFAULT_SALES_FILTERS } from "../src/sales/types.ts";

describe("Phase 13 sales management rules", () => {
  it("reconciles gross, discounts, net, cash, UPI, credit, collections, and cancelled bills accurately in integer paise", () => {
    const invoices = createSampleInvoices();
    const m = computeSalesSummary(invoices);

    const activeRounding = invoices
      .filter((i) => i.paymentStatus !== "cancelled")
      .reduce((sum, i) => sum + i.roundingPaise, 0);

    assert.equal(m.grossSalesPaise - m.discountsPaise + activeRounding, m.netSalesPaise);
    assert.equal(
      m.cashReceivedPaise + m.upiReceivedPaise + m.creditIssuedPaise,
      m.netSalesPaise,
    );
    assert.equal(m.totalBills, invoices.length - 1);
    assert.equal(m.cancelledBills, 1);
    assert.equal(m.subsequentCollectionsPaise, 50000);
    assert.equal(m.outstandingBalancePaise, 125000 + 346000);
    assert.equal(m.returnsPaise, 9000 + 19000);
  });

  it("handles partial and full payments without altering snapshots, double-counting sales, or allowing overpayment", () => {
    const invoices = createSampleInvoices();
    const target = invoices.find((i) => i.invoiceNumber === "B-1026")!; // ₹1,250 remaining
    const baseNet = computeSalesSummary(invoices).netSalesPaise;
    const overlay = createEmptyOverlayState();

    // Viewer blocked
    const denied = recordInvoicePaymentAtomic(invoices, overlay, {
      operationId: "op-view",
      invoiceId: target.id,
      method: "cash",
      amountPaise: 10000,
      recordedBy: "Viewer",
      recordedByRole: "viewer",
    });
    assert.equal(denied.ok, false);

    // Overpayment blocked
    const over = recordInvoicePaymentAtomic(invoices, overlay, {
      operationId: "op-over",
      invoiceId: target.id,
      method: "cash",
      amountPaise: 125001,
      recordedBy: "Owner",
      recordedByRole: "owner",
    });
    assert.equal(over.ok, false);

    // Partial payment ₹500
    const part = recordInvoicePaymentAtomic(invoices, overlay, {
      operationId: "op-part-1",
      invoiceId: target.id,
      method: "upi",
      amountPaise: 50000,
      reference: "UTR-9981",
      recordedBy: "Shop Owner",
      recordedByRole: "owner",
      timestamp: "2026-12-28T11:00:00.000Z",
    });
    assert.equal(part.ok, true);
    if (!part.ok) return;
    assert.equal(part.payment.receiptRef, "RCPT-1001");
    assert.equal(part.payment.isCheckout, false);
    assert.equal(part.updatedInvoice.remainingBalancePaise, 75000);
    assert.equal(part.updatedInvoice.paymentStatus, "partial");

    // Duplicate operationId is idempotent
    const dup = recordInvoicePaymentAtomic(invoices, part.overlay, {
      operationId: "op-part-1",
      invoiceId: target.id,
      method: "upi",
      amountPaise: 50000,
      recordedBy: "Shop Owner",
      recordedByRole: "owner",
    });
    assert.equal(dup.ok, true);
    if (!dup.ok) return;
    assert.equal(dup.duplicate, true);
    assert.equal(dup.updatedInvoice.remainingBalancePaise, 75000);

    // Net Sales revenue MUST NOT increase after collecting due
    const effective = applyOverlayToInvoices(invoices, part.overlay);
    const afterSummary = computeSalesSummary(effective);
    assert.equal(afterSummary.netSalesPaise, baseNet);
    assert.equal(afterSummary.subsequentCollectionsPaise, 100000);
    assert.equal(afterSummary.outstandingBalancePaise, 75000 + 346000);

    // Original invoice snapshot remains untouched
    assert.equal(target.remainingBalancePaise, 125000);

    // Settle remaining ₹750
    const settled = recordInvoicePaymentAtomic(invoices, part.overlay, {
      operationId: "op-part-2",
      invoiceId: target.id,
      method: "cash",
      amountPaise: 75000,
      recordedBy: "Shop Owner",
      recordedByRole: "owner",
    });
    assert.equal(settled.ok, true);
    if (!settled.ok) return;
    assert.equal(settled.updatedInvoice.paymentStatus, "paid");
    assert.equal(settled.updatedInvoice.remainingBalancePaise, 0);

    // Settled bill blocks further payment
    const extra = recordInvoicePaymentAtomic(invoices, settled.overlay, {
      operationId: "op-part-3",
      invoiceId: target.id,
      method: "cash",
      amountPaise: 100,
      recordedBy: "Shop Owner",
      recordedByRole: "owner",
    });
    assert.equal(extra.ok, false);

    // Share text never leaks cost or profit
    assert.equal(/cost|profit|margin/i.test(formatReceiptShareText(settled.updatedInvoice, settled.payment)), false);
  });

  it("enforces owner authorization, explicit confirmation, and no assumed refund on cancellation", () => {
    const invoices = createSampleInvoices();
    const target = invoices.find((i) => i.invoiceNumber === "B-1028")!;
    const overlay = createEmptyOverlayState();

    const empDenied = buildInvoiceCancellationAtomic(invoices, overlay, {
      operationId: "op-c1",
      invoiceId: target.id,
      reason: "Duplicate Invoice",
      confirmed: true,
      authorizedBy: "Staff",
      authorizedRole: "employee",
    });
    assert.equal(empDenied.ok, false);

    const noConfirm = buildInvoiceCancellationAtomic(invoices, overlay, {
      operationId: "op-c2",
      invoiceId: target.id,
      reason: "Duplicate Invoice",
      confirmed: false,
      authorizedBy: "Owner",
      authorizedRole: "owner",
    });
    assert.equal(noConfirm.ok, false);

    const cancelled = buildInvoiceCancellationAtomic(invoices, overlay, {
      operationId: "op-c3",
      invoiceId: target.id,
      reason: "Duplicate Invoice",
      confirmed: true,
      authorizedBy: "Owner",
      authorizedRole: "owner",
      timestamp: "2026-12-28T11:30:00.000Z",
    });
    assert.equal(cancelled.ok, true);
    if (!cancelled.ok) return;
    assert.equal(cancelled.cancellation.refundAssumed, false);

    const effective = applyOverlayToInvoices(invoices, cancelled.overlay);
    const invAfter = effective.find((i) => i.id === target.id)!;
    assert.equal(invAfter.paymentStatus, "cancelled");
    assert.equal(invAfter.remainingBalancePaise, 0);
    // Original invoice is never deleted
    assert.equal(effective.length, invoices.length);

    // Payment on cancelled bill blocked
    const payCancelled = recordInvoicePaymentAtomic(invoices, cancelled.overlay, {
      operationId: "op-c-pay",
      invoiceId: target.id,
      method: "cash",
      amountPaise: 1000,
      recordedBy: "Owner",
      recordedByRole: "owner",
    });
    assert.equal(payCancelled.ok, false);
  });

  it("keeps payment and return statuses separate and hides cost/profit in customer share text", () => {
    const invoices = createSampleInvoices();
    const partialRet = filterAndSortInvoices(invoices, {
      ...DEFAULT_SALES_FILTERS,
      datePreset: "all",
      returnStatus: "partially_returned",
    });
    assert.equal(partialRet.length, 1);
    assert.equal(partialRet[0]?.paymentStatus, "paid");
    assert.equal(/cost|profit|margin/i.test(formatInvoiceShareText(partialRet[0]!)), false);
  });
});
