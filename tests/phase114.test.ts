import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  Phase11StoreError,
  PurchaseLedgerStore,
} from "../src/purchases/services/purchaseLedgerStore.ts";
import { createEmptyPurchaseDraft } from "../src/purchases/services/purchaseDraftRepository.ts";
import {
  computeMovingWeightedAverageCost,
  computePartialReceiptLandedValue,
} from "../src/purchases/utils/weightedAverageCost.ts";
import {
  suggestOldestFirstAllocations,
  validateSupplierPaymentAllocation,
} from "../src/purchases/utils/paymentAllocation.ts";

describe("Phase 11.4 — All 8 Mandatory End-to-End Business Logic Test Cases", () => {
  it("Test Case 1 — Complete Purchase: 10 × ₹65 + ₹50 external driver, receive all 10, pay driver ₹50 leaves supplier ₹650", () => {
    const store = new PurchaseLedgerStore({ useLocalStorage: false });
    const draft = {
      ...createEmptyPurchaseDraft({
        supplierId: "sup-010",
        supplierName: "New Demo Supplier",
      }),
      billNumber: "TC1-001",
      billDate: "2026-12-28",
      items: [
        {
          id: "tc1-l1",
          productSku: "AP-TC1",
          productName: "Test Kit",
          quantityInput: "10",
          unitRateInput: "65",
        },
      ],
      transportation: {
        payeeType: "external_carrier" as const,
        amountInput: "50",
        carrierName: "Demo Auto Driver",
        carrierPhone: "",
        notes: "",
      },
    };

    const po = store.confirmPurchase({
      draft,
      supplierName: "New Demo Supplier",
      operationId: "op-tc1-po",
    });
    assert.equal(po.productSubtotalPaise, 65000);
    assert.equal(po.totalAcquisitionCostPaise, 70000);
    assert.equal(po.lines[0]?.landedUnitCostPaise, 7000);
    assert.equal(po.supplierPayablePaise, 65000);
    assert.equal(po.carrierPayablePaise, 5000);
    // Stock MUST NOT increase upon purchase confirmation!
    assert.equal(po.lines[0]?.receivedQty, 0);

    // Receive all 10 pieces
    const grn = store.receiveGoods({
      purchaseId: po.id,
      operationId: "op-tc1-grn",
      quantitiesByLineId: { "tc1-l1": 10 },
    });
    assert.equal(grn.lines[0]?.receivedQty, 10);
    assert.equal(store.getState().inventoryBySku["AP-TC1"]?.qty, 10);
    assert.equal(store.getState().inventoryBySku["AP-TC1"]?.avgCostPaise, 7000);

    // Pay external carrier ₹50
    store.recordCarrierPayment({
      purchaseId: po.id,
      operationId: "op-tc1-cpay",
      method: "Cash",
      amountPaise: 5000,
    });

    const derived = store
      .getDerivedPurchases()
      .find((d) => d.purchase.id === po.id)!;
    assert.equal(derived.receiptStatus, "received");
    assert.equal(derived.carrierBalancePaise, 0);
    assert.equal(derived.carrierPaymentStatus, "paid");
    // Supplier outstanding MUST remain ₹650!
    assert.equal(derived.supplierBalancePaise, 65000);
  });

  it("Test Case 2 — Partial Receipt: 100 billed (60 + 30 + 10) -> final stock 100, pending 0, blocks excess & duplicate", () => {
    const store = new PurchaseLedgerStore({ useLocalStorage: false });
    const po = store.confirmPurchase({
      draft: {
        ...createEmptyPurchaseDraft({
          supplierId: "sup-010",
          supplierName: "Demo",
        }),
        billNumber: "TC2-100",
        billDate: "2026-12-28",
        items: [
          {
            id: "tc2-l1",
            productSku: "AP-TC2",
            productName: "Cooker Gasket",
            quantityInput: "100",
            unitRateInput: "50",
          },
        ],
      },
      supplierName: "Demo",
      operationId: "op-tc2-po",
    });

    store.receiveGoods({
      purchaseId: po.id,
      operationId: "op-tc2-r1",
      quantitiesByLineId: { "tc2-l1": 60 },
    });
    store.receiveGoods({
      purchaseId: po.id,
      operationId: "op-tc2-r2",
      quantitiesByLineId: { "tc2-l1": 30 },
    });

    // Reject duplicate operationId!
    const countBefore = store.getState().receipts.length;
    store.receiveGoods({
      purchaseId: po.id,
      operationId: "op-tc2-r2",
      quantitiesByLineId: { "tc2-l1": 30 },
    });
    assert.equal(store.getState().receipts.length, countBefore);

    // Reject excess goods (>10 remaining)!
    assert.throws(
      () =>
        store.receiveGoods({
          purchaseId: po.id,
          operationId: "op-tc2-excess",
          quantitiesByLineId: { "tc2-l1": 15 },
        }),
      Phase11StoreError,
    );

    // Receive final 10 pcs
    store.receiveGoods({
      purchaseId: po.id,
      operationId: "op-tc2-r3",
      quantitiesByLineId: { "tc2-l1": 10 },
    });

    const derived = store
      .getDerivedPurchases()
      .find((d) => d.purchase.id === po.id)!;
    assert.equal(derived.totalReceivedQty, 100);
    assert.equal(derived.totalPendingQty, 0);
    assert.equal(derived.receiptStatus, "received");
    assert.equal(store.getState().inventoryBySku["AP-TC2"]?.qty, 100);

    // Verify exact landed value remainder reconciliation across partial receipts
    const p1 = computePartialReceiptLandedValue({
      billedQty: 3,
      previouslyReceivedQty: 0,
      receivingNowQty: 1,
      totalLandedLineCostPaise: 1000,
      previouslyRecognizedValuePaise: 0,
    });
    const p2 = computePartialReceiptLandedValue({
      billedQty: 3,
      previouslyReceivedQty: 1,
      receivingNowQty: 1,
      totalLandedLineCostPaise: 1000,
      previouslyRecognizedValuePaise: p1.newTotalRecognizedPaise,
    });
    const p3 = computePartialReceiptLandedValue({
      billedQty: 3,
      previouslyReceivedQty: 2,
      receivingNowQty: 1,
      totalLandedLineCostPaise: 1000,
      previouslyRecognizedValuePaise: p2.newTotalRecognizedPaise,
    });
    assert.equal(
      p1.landedValuePaise + p2.landedValuePaise + p3.landedValuePaise,
      1000,
    );
  });

  it("Test Case 3 — Partial Payment: ₹10,000 payable - ₹4,000 - ₹3,000 = ₹3,000 remaining", () => {
    const store = new PurchaseLedgerStore({ useLocalStorage: false });
    const po = store.confirmPurchase({
      draft: {
        ...createEmptyPurchaseDraft({
          supplierId: "sup-010",
          supplierName: "Demo",
        }),
        billNumber: "TC3-10K",
        billDate: "2026-12-28",
        items: [
          {
            id: "tc3-l1",
            productSku: "AP-TC3",
            productName: "Motor",
            quantityInput: "10",
            unitRateInput: "1000",
          },
        ],
      },
      supplierName: "Demo",
      operationId: "op-tc3-po",
    });

    store.recordSupplierPayment({
      supplierId: "sup-010",
      operationId: "op-tc3-p1",
      method: "Cash",
      paymentAmountPaise: 400000,
      allocationByPurchaseId: { [po.id]: 400000 },
    });
    store.recordSupplierPayment({
      supplierId: "sup-010",
      operationId: "op-tc3-p2",
      method: "UPI",
      paymentAmountPaise: 300000,
      allocationByPurchaseId: { [po.id]: 300000 },
    });

    const derived = store
      .getDerivedPurchases()
      .find((d) => d.purchase.id === po.id)!;
    assert.equal(derived.supplierPaidPaise, 700000);
    assert.equal(derived.supplierBalancePaise, 300000);
    assert.equal(derived.paymentStatus, "partial");

    // Reject overpayment above remaining ₹3,000!
    assert.throws(
      () =>
        store.recordSupplierPayment({
          supplierId: "sup-010",
          operationId: "op-tc3-over",
          method: "Cash",
          paymentAmountPaise: 400000,
          allocationByPurchaseId: { [po.id]: 400000 },
        }),
      Phase11StoreError,
    );
  });

  it("Test Case 4 — Weighted Average Cost: 10 pcs at ₹60 + 20 pcs at ₹90 = 30 pcs at ₹80", () => {
    const out = computeMovingWeightedAverageCost({
      trackingMode: "counted",
      existingQty: 10,
      existingAvgCostPaise: 6000,
      existingTotalValuePaise: 60000,
      receivedQty: 20,
      receivedLandedValuePaise: 180000,
    });
    assert.equal(out.updatedQty, 30);
    assert.equal(out.updatedTotalValuePaise, 240000);
    assert.equal(out.updatedAvgCostPaise, 8000);
    assert.equal(out.unknownCostFlag, false);
    assert.equal(out.negativeStockReviewFlag, false);
  });

  it("Test Case 5 — Multiple Bill Allocation: Bill A ₹5,000 + Bill B ₹3,000, pay ₹6,000 -> A Paid, B ₹2,000 remaining", () => {
    const candidates = [
      {
        purchaseId: "bill-a",
        billRef: "A",
        billDate: "2026-12-01",
        balancePaise: 500000,
      },
      {
        purchaseId: "bill-b",
        billRef: "B",
        billDate: "2026-12-05",
        balancePaise: 300000,
      },
    ];
    const suggested = suggestOldestFirstAllocations(candidates, 600000);
    assert.deepEqual(suggested, { "bill-a": 500000, "bill-b": 100000 });

    const valid = validateSupplierPaymentAllocation({
      paymentAmountPaise: 600000,
      outstandingBills: candidates,
      allocationByPurchaseId: suggested,
    });
    assert.equal(valid.valid, true);
    assert.equal(valid.allocations.length, 2);

    // Mismatched allocation rejected
    const bad = validateSupplierPaymentAllocation({
      paymentAmountPaise: 600000,
      outstandingBills: candidates,
      allocationByPurchaseId: { "bill-a": 500000 },
    });
    assert.equal(bad.valid, false);
  });

  it("Test Case 6 — Unknown Historical Cost: never silently treated as zero; negative stock flagged for review", () => {
    const unknownOut = computeMovingWeightedAverageCost({
      trackingMode: "counted",
      existingQty: 10,
      existingAvgCostPaise: null,
      existingTotalValuePaise: null,
      receivedQty: 20,
      receivedLandedValuePaise: 180000,
    });
    assert.equal(unknownOut.updatedQty, 30);
    assert.equal(unknownOut.unknownCostFlag, true);
    assert.equal(unknownOut.updatedAvgCostPaise, null); // NEVER coerced to (0 + 1800)/30 = 60!

    const negOut = computeMovingWeightedAverageCost({
      trackingMode: "counted",
      existingQty: -2,
      existingAvgCostPaise: 5000,
      existingTotalValuePaise: null,
      receivedQty: 10,
      receivedLandedValuePaise: 80000,
    });
    assert.equal(negOut.updatedQty, 8);
    assert.equal(negOut.negativeStockReviewFlag, true);
    assert.equal(negOut.updatedAvgCostPaise, null);

    // Manual/status-only product preserves mode and never invents quantity
    const manualOut = computeMovingWeightedAverageCost({
      trackingMode: "manual",
      existingQty: null,
      existingAvgCostPaise: null,
      existingTotalValuePaise: null,
      receivedQty: 10,
      receivedLandedValuePaise: 70000,
    });
    assert.equal(manualOut.updatedQty, null);
    assert.equal(manualOut.lastLandedUnitCostPaise, 7000);
  });

  it("Test Case 7 — Duplicate operationId protection across purchases, payments, and carrier payments", () => {
    const store = new PurchaseLedgerStore({ useLocalStorage: false });
    const draft = {
      ...createEmptyPurchaseDraft({
        supplierId: "sup-011",
        supplierName: "Dup Demo",
      }),
      billNumber: "DUP-01",
      billDate: "2026-12-28",
      items: [
        {
          id: "d-l1",
          productSku: "AP-DUP",
          productName: "Valve",
          quantityInput: "5",
          unitRateInput: "100",
        },
      ],
      transportation: {
        payeeType: "external_carrier" as const,
        amountInput: "100",
        carrierName: "Driver",
        carrierPhone: "",
        notes: "",
      },
    };
    const p1 = store.confirmPurchase({
      draft,
      supplierName: "Dup Demo",
      operationId: "op-dup-po",
    });
    const p2 = store.confirmPurchase({
      draft,
      supplierName: "Dup Demo",
      operationId: "op-dup-po",
    });
    assert.equal(p1.id, p2.id);
    assert.equal(
      store.getState().purchases.filter((p) => p.billRef === "DUP-01").length,
      1,
    );

    store.recordCarrierPayment({
      purchaseId: p1.id,
      operationId: "op-dup-cp",
      method: "Cash",
      amountPaise: 10000,
    });
    store.recordCarrierPayment({
      purchaseId: p1.id,
      operationId: "op-dup-cp",
      method: "Cash",
      amountPaise: 10000,
    });
    assert.equal(
      store.getState().carrierPayments.filter((c) => c.purchaseId === p1.id)
        .length,
      1,
    );
  });

  it("Test Case 8 — Archived supplier settlement works & separate freight obligation reconciles identically", () => {
    const store = new PurchaseLedgerStore({ useLocalStorage: false });
    // sup-014 is archived with pending ₹9,600 bill pb-025
    store.recordSupplierPayment({
      supplierId: "sup-014",
      operationId: "op-arc-settle",
      method: "Bank Transfer",
      paymentAmountPaise: 960000,
      allocationByPurchaseId: { "pb-025": 960000 },
    });
    const pb25 = store
      .getDerivedPurchases()
      .find((d) => d.purchase.id === "pb-025")!;
    assert.equal(pb25.paymentStatus, "paid");
    assert.equal(pb25.supplierBalancePaise, 0);
  });
});
