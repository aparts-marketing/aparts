import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deriveSupplierFinancialSummaries } from "../src/suppliers/data/sampleSupplierFinancials.ts";
import { SAMPLE_SUPPLIERS } from "../src/suppliers/data/sampleSuppliers.ts";
import {
  EXTERNAL_CARRIER_PAYMENTS,
  SAMPLE_PURCHASE_BILLS,
  SAMPLE_SUPPLIER_PAYMENTS_V2,
} from "../src/suppliers/data/sampleSupplierTransactions.ts";
import {
  buildSupplierLedger,
  computeDerivedPurchaseBill,
  computeSupplierFinancialSummaryFromTransactions,
  getFrequentlyPurchasedProducts,
  getOutstandingBillsBreakdown,
} from "../src/suppliers/utils/supplierLedger.ts";
import type {
  SupplierPaymentRecord,
  SupplierPurchaseBill,
} from "../src/suppliers/types/supplier.ts";

describe("Phase 11.2 — Mandatory freight separation & landed cost calculation", () => {
  it("computes ₹650 purchase + ₹50 external driver / 10 pcs = ₹700 acquisition, ₹70 landed, ₹650 supplier due unchanged after driver payment", () => {
    const bill = SAMPLE_PURCHASE_BILLS.find((b) => b.id === "pb-021");
    assert.ok(bill, "Mandatory pb-021 fixture must exist");

    const derived = computeDerivedPurchaseBill(
      bill,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
      "2026-12-28",
    );
    assert.equal(derived.totalReceivedQty, 10);
    assert.equal(derived.productSubtotalPaise, 65000); // ₹650
    assert.equal(derived.supplierFreightPaise, 0);
    assert.equal(derived.externalFreightPaise, 5000); // ₹50
    assert.equal(derived.supplierPayablePaise, 65000); // ₹650
    assert.equal(derived.totalAcquisitionCostPaise, 70000); // ₹700
    assert.equal(derived.landedUnitCostPaise, 7000); // ₹70/pc
    assert.equal(derived.balanceDuePaise, 65000); // ₹650 unchanged

    // Confirm external carrier payment fixture exists separately and NEVER enters supplier payments
    const driverPayment = EXTERNAL_CARRIER_PAYMENTS.find(
      (p) => p.purchaseId === "pb-021",
    );
    assert.ok(driverPayment);
    assert.equal(driverPayment.amountPaise, 5000);
    assert.equal(
      SAMPLE_SUPPLIER_PAYMENTS_V2.some((p) => p.id === driverPayment.id),
      false,
    );

    // Supplier ledger for sup-012 must not contain external driver payment
    const ledger = buildSupplierLedger(
      "sup-012",
      SAMPLE_PURCHASE_BILLS,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
    );
    assert.equal(
      ledger.entries.some((e) => e.reference === driverPayment.reference),
      false,
    );
    assert.equal(ledger.closingBalancePaise, 65000);
  });

  it("includes supplier-paid freight in supplier payable (without double counting)", () => {
    const bill = SAMPLE_PURCHASE_BILLS.find((b) => b.id === "pb-001")!;
    const derived = computeDerivedPurchaseBill(
      bill,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
      "2026-12-28",
    );
    // 20*185 + 30*60 = 3700 + 1800 = 5500; supplier freight = 200 -> payable = 5700
    assert.equal(derived.productSubtotalPaise, 550000);
    assert.equal(derived.supplierFreightPaise, 20000);
    assert.equal(derived.externalFreightPaise, 0);
    assert.equal(derived.supplierPayablePaise, 570000);
    assert.equal(derived.totalAcquisitionCostPaise, 570000);
    assert.equal(derived.paidPaise, 570000);
    assert.equal(derived.balanceDuePaise, 0);
    assert.equal(derived.paymentStatus, "paid");
  });
});

describe("Phase 11.2 — Unified reconciliation, allocations, credit & reused bill refs", () => {
  it("contains at least 25 sample purchase bills", () => {
    assert.ok(SAMPLE_PURCHASE_BILLS.length >= 25);
  });

  it("reconciles every supplier summary with ledger closing balance and outstanding breakdown", () => {
    const ids = SAMPLE_SUPPLIERS.map((s) => s.id);
    const summaries = deriveSupplierFinancialSummaries(ids);

    for (const id of ids) {
      const summary = summaries[id]!;
      const ledger = buildSupplierLedger(
        id,
        SAMPLE_PURCHASE_BILLS,
        SAMPLE_SUPPLIER_PAYMENTS_V2,
      );
      const breakdown = getOutstandingBillsBreakdown(
        id,
        SAMPLE_PURCHASE_BILLS,
        SAMPLE_SUPPLIER_PAYMENTS_V2,
        "2026-12-28",
      );
      const breakdownTotal = breakdown.reduce(
        (acc, r) => acc + r.derived.balanceDuePaise,
        0,
      );

      assert.equal(
        ledger.closingBalancePaise,
        summary.netBalancePaise,
        `Ledger closing balance mismatch for ${id}`,
      );
      if (summary.status !== "credit") {
        assert.equal(
          breakdownTotal,
          summary.outstandingPaise,
          `Outstanding breakdown mismatch for ${id}`,
        );
      }
      assert.equal(
        summary.netBalancePaise,
        summary.totalPurchasedPaise - summary.totalPaidPaise,
      );
    }
  });

  it("preserves Supplier Credit as negative net balance instead of coercing to zero", () => {
    const summary = computeSupplierFinancialSummaryFromTransactions(
      "sup-009",
      SAMPLE_PURCHASE_BILLS,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
      "2026-12-28",
    );
    assert.equal(summary.status, "credit");
    assert.equal(summary.totalPurchasedPaise, 450000);
    assert.equal(summary.totalPaidPaise, 600000);
    assert.equal(summary.netBalancePaise, -150000);
    assert.equal(summary.outstandingPaise, 0);
    assert.equal(summary.creditPaise, 150000);
  });

  it("supports multiple payments on one bill and one payment split across multiple bills", () => {
    const pb1 = computeDerivedPurchaseBill(
      SAMPLE_PURCHASE_BILLS.find((b) => b.id === "pb-001")!,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
    );
    assert.equal(pb1.payments.length, 2); // spay-001 + spay-002
    assert.equal(pb1.paidPaise, 570000);

    const spay2 = SAMPLE_SUPPLIER_PAYMENTS_V2.find((p) => p.id === "spay-002")!;
    assert.equal(spay2.allocations.length, 2); // split across pb-001 and pb-002
    assert.equal(
      spay2.allocations.reduce((s, a) => s + a.amountPaise, 0),
      spay2.amountPaise,
    );
  });

  it("ignores duplicate payment IDs safely without double-counting", () => {
    const duplicate = SAMPLE_SUPPLIER_PAYMENTS_V2.find(
      (p) => p.id === "spay-007",
    )!;
    const withDup: SupplierPaymentRecord[] = [
      ...SAMPLE_SUPPLIER_PAYMENTS_V2,
      duplicate,
    ];
    const clean = computeSupplierFinancialSummaryFromTransactions(
      "sup-003",
      SAMPLE_PURCHASE_BILLS,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
    );
    const deduped = computeSupplierFinancialSummaryFromTransactions(
      "sup-003",
      SAMPLE_PURCHASE_BILLS,
      withDup,
    );
    assert.deepEqual(deduped, clean);
  });

  it("keeps reused bill numbers isolated across different suppliers", () => {
    const sup1Inv = SAMPLE_PURCHASE_BILLS.find(
      (b) => b.supplierId === "sup-001" && b.billRef === "INV-101",
    )!;
    const sup12Inv = SAMPLE_PURCHASE_BILLS.find(
      (b) => b.supplierId === "sup-012" && b.billRef === "INV-101",
    )!;
    assert.notEqual(sup1Inv.id, sup12Inv.id);
    const d1 = computeDerivedPurchaseBill(sup1Inv, SAMPLE_SUPPLIER_PAYMENTS_V2);
    const d12 = computeDerivedPurchaseBill(
      sup12Inv,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
    );
    assert.equal(d1.supplierPayablePaise, 250000);
    assert.equal(d12.supplierPayablePaise, 150000);
  });

  it("preserves full history for archived suppliers and reports empty state accurately", () => {
    const archivedPending = computeSupplierFinancialSummaryFromTransactions(
      "sup-014",
      SAMPLE_PURCHASE_BILLS,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
    );
    assert.equal(archivedPending.status, "outstanding");
    assert.equal(archivedPending.outstandingPaise, 960000);

    const noTx = computeSupplierFinancialSummaryFromTransactions(
      "sup-010",
      SAMPLE_PURCHASE_BILLS,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
    );
    assert.equal(noTx.status, "no_history");
    assert.equal(noTx.purchaseCount, 0);
    assert.equal(noTx.paymentCount, 0);
  });
});

describe("Phase 11.2 — Ledger date filtering, opening balance, overdue & frequent products", () => {
  it("computes accurate opening balance from transactions BEFORE a filtered date range", () => {
    const bills: SupplierPurchaseBill[] = [
      {
        id: "t-b1",
        supplierId: "t-sup",
        billRef: "1001",
        billDate: "2026-01-01",
        lines: [
          {
            id: "tl-1",
            sku: "AP-1",
            name: "Part A",
            billedQty: 1,
            receivedQty: 1,
            unitCostPaise: 1000000, // ₹10,000
          },
        ],
      },
      {
        id: "t-b2",
        supplierId: "t-sup",
        billRef: "1002",
        billDate: "2026-01-05",
        lines: [
          {
            id: "tl-2",
            sku: "AP-2",
            name: "Part B",
            billedQty: 1,
            receivedQty: 1,
            unitCostPaise: 500000, // ₹5,000
          },
        ],
      },
    ];
    const payments: SupplierPaymentRecord[] = [
      {
        id: "t-p1",
        supplierId: "t-sup",
        paymentDate: "2026-01-03",
        method: "Cash",
        reference: "C-1",
        amountPaise: 400000, // ₹4,000
        allocations: [{ purchaseId: "t-b1", amountPaise: 400000 }],
      },
      {
        id: "t-p2",
        supplierId: "t-sup",
        paymentDate: "2026-01-07",
        method: "UPI",
        reference: "U-1",
        amountPaise: 300000, // ₹3,000
        allocations: [{ purchaseId: "t-b2", amountPaise: 300000 }],
      },
    ];

    const full = buildSupplierLedger("t-sup", bills, payments);
    assert.deepEqual(
      full.entries.map((e) => e.runningBalancePaise),
      [1000000, 600000, 1100000, 800000],
    );
    assert.equal(full.openingBalancePaise, 0);
    assert.equal(full.closingBalancePaise, 800000);

    // Filter from 2026-01-05 onwards -> opening balance MUST be ₹6,000 (NOT ₹0!)
    const filtered = buildSupplierLedger("t-sup", bills, payments, {
      start: "2026-01-05",
      end: "2026-01-31",
    });
    assert.equal(filtered.openingBalancePaise, 600000);
    assert.equal(filtered.periodDueAddedPaise, 500000);
    assert.equal(filtered.periodPaidPaise, 300000);
    assert.deepEqual(
      filtered.entries.map((e) => e.runningBalancePaise),
      [1100000, 800000],
    );
    assert.equal(filtered.closingBalancePaise, 800000);
  });

  it("marks a bill overdue ONLY when an explicit dueDate exists and has passed", () => {
    const withDue = SAMPLE_PURCHASE_BILLS.find((b) => b.id === "pb-003")!; // dueDate 2026-12-22
    const withoutDue = SAMPLE_PURCHASE_BILLS.find((b) => b.id === "pb-021")!; // no dueDate

    const dWithOverdue = computeDerivedPurchaseBill(
      withDue,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
      "2026-12-28",
    );
    const dWithNotYet = computeDerivedPurchaseBill(
      withDue,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
      "2026-12-20",
    );
    const dWithoutDue = computeDerivedPurchaseBill(
      withoutDue,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
      "2026-12-28",
    );

    assert.equal(dWithOverdue.isOverdue, true);
    assert.equal(dWithNotYet.isOverdue, false);
    assert.equal(dWithoutDue.isOverdue, false);
  });

  it("sorts outstanding breakdown oldest-first and ranks frequently purchased products", () => {
    const rows = getOutstandingBillsBreakdown(
      "sup-004",
      SAMPLE_PURCHASE_BILLS,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
      "2026-12-28",
    );
    assert.equal(rows.length, 2);
    assert.ok(rows[0]!.derived.bill.billDate <= rows[1]!.derived.bill.billDate);

    const freq = getFrequentlyPurchasedProducts(
      "sup-004",
      SAMPLE_PURCHASE_BILLS,
      5,
    );
    assert.equal(freq[0]?.sku, "AP-1004"); // Fridge Compressor in all 3 bills
    assert.equal(freq[0]?.billCount, 3);
  });
});
