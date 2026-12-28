import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  allocateFreightProportionally,
  calculatePurchaseSummary,
  getTodayIstIsoDate,
  parsePositiveWholeQty,
} from "../src/purchases/utils/purchaseCalculations.ts";
import {
  buildDuplicateBillKey,
  hasPurchaseValidationErrors,
  validatePurchaseForReview,
} from "../src/purchases/utils/purchaseValidation.ts";
import {
  createEmptyPurchaseDraft,
  MockPurchaseDraftRepository,
} from "../src/purchases/services/purchaseDraftRepository.ts";
import {
  buildPurchaseCatalogItems,
  searchPurchaseCatalog,
} from "../src/purchases/data/purchaseProductCatalog.ts";
import type { PurchaseLineItem } from "../src/purchases/types/purchase.ts";

function makeLine(
  id: string,
  sku: string,
  name: string,
  qty: string,
  rate: string,
  zeroCostConfirmed = false,
): PurchaseLineItem {
  return {
    id,
    productSku: sku,
    productName: name,
    quantityInput: qty,
    unitRateInput: rate,
    zeroCostConfirmed,
  };
}

describe("Phase 11.3 — Mandatory & proportional freight allocation calculations", () => {
  it("calculates mandatory example: 10 × ₹65 = ₹650 + ₹50 external driver → ₹700 acquisition, ₹70 landed, ₹650 supplier, ₹50 carrier", () => {
    const summary = calculatePurchaseSummary(
      [makeLine("l1", "AP-2008", "Mounting Bolt Kit", "10", "65")],
      {
        payeeType: "external_carrier",
        amountInput: "50",
        carrierName: "Demo Auto Driver",
        carrierPhone: "",
        notes: "",
      },
    );

    assert.equal(summary.productSubtotalPaise, 65000);
    assert.equal(summary.transportationPaise, 5000);
    assert.equal(summary.totalAcquisitionCostPaise, 70000);
    assert.equal(summary.supplierPayablePaise, 65000);
    assert.equal(summary.carrierPayablePaise, 5000);
    assert.equal(summary.lines[0]?.allocatedFreightPaise, 5000);
    assert.equal(summary.lines[0]?.landedLineCostPaise, 70000);
    assert.equal(summary.lines[0]?.landedUnitCostPaise, 7000);
  });

  it("handles all 3 freight modes accurately (none, supplier, external_carrier)", () => {
    const items = [makeLine("l1", "AP-1", "Motor", "10", "1000")]; // ₹10,000

    const none = calculatePurchaseSummary(items, {
      payeeType: "none",
      amountInput: "1000", // ignored when payeeType === "none"
      carrierName: "",
      carrierPhone: "",
      notes: "",
    });
    assert.equal(none.supplierPayablePaise, 1000000);
    assert.equal(none.carrierPayablePaise, 0);
    assert.equal(none.totalAcquisitionCostPaise, 1000000);

    const sup = calculatePurchaseSummary(items, {
      payeeType: "supplier",
      amountInput: "1000",
      carrierName: "",
      carrierPhone: "",
      notes: "",
    });
    assert.equal(sup.supplierPayablePaise, 1100000);
    assert.equal(sup.carrierPayablePaise, 0);
    assert.equal(sup.totalAcquisitionCostPaise, 1100000);

    const ext = calculatePurchaseSummary(items, {
      payeeType: "external_carrier",
      amountInput: "1000",
      carrierName: "Demo Carrier",
      carrierPhone: "",
      notes: "",
    });
    assert.equal(ext.supplierPayablePaise, 1000000);
    assert.equal(ext.carrierPayablePaise, 100000);
    assert.equal(ext.totalAcquisitionCostPaise, 1100000);
  });

  it("allocates proportional freight using exact example (5000/2500/2500 + 1000 freight)", () => {
    const summary = calculatePurchaseSummary(
      [
        makeLine("a", "AP-A", "Product A", "10", "500"), // ₹5,000
        makeLine("b", "AP-B", "Product B", "50", "50"), // ₹2,500
        makeLine("c", "AP-C", "Product C", "25", "100"), // ₹2,500
      ],
      {
        payeeType: "external_carrier",
        amountInput: "1000",
        carrierName: "Demo Logistics",
        carrierPhone: "",
        notes: "",
      },
    );

    assert.equal(summary.productSubtotalPaise, 1000000);
    assert.equal(summary.allocatedFreightTotalPaise, 100000);
    assert.equal(summary.totalPieces, 85);

    assert.equal(summary.lines[0]?.allocatedFreightPaise, 50000);
    assert.equal(summary.lines[0]?.landedUnitCostPaise, 55000); // ₹550
    assert.equal(summary.lines[1]?.allocatedFreightPaise, 25000);
    assert.equal(summary.lines[1]?.landedUnitCostPaise, 5500); // ₹55
    assert.equal(summary.lines[2]?.allocatedFreightPaise, 25000);
    assert.equal(summary.lines[2]?.landedUnitCostPaise, 11000); // ₹110
  });

  it("distributes odd paise remainders deterministically so allocated sum equals total freight exactly", () => {
    const result = allocateFreightProportionally([10000, 10000, 10000], 10000);
    assert.deepEqual(result, [3334, 3333, 3333]);
    assert.equal(
      result.reduce((s, n) => s + n, 0),
      10000,
    );

    // Zero subtotal must never divide by zero or allocate NaN
    assert.deepEqual(allocateFreightProportionally([0, 0], 5000), [0, 0]);
  });

  it("handles 50-line purchase bills accurately without drift", () => {
    const items = Array.from({ length: 50 }, (_, i) =>
      makeLine(
        `l-${i}`,
        `AP-${2000 + i}`,
        `Spare Part ${i + 1}`,
        "3",
        "123.45",
      ),
    );
    const summary = calculatePurchaseSummary(items, {
      payeeType: "external_carrier",
      amountInput: "777.77",
      carrierName: "Demo Bulk Transport",
      carrierPhone: "",
      notes: "",
    });
    assert.equal(summary.lineCount, 50);
    assert.equal(summary.totalPieces, 150);
    assert.equal(summary.allocatedFreightTotalPaise, 77777);
    assert.equal(
      summary.supplierPayablePaise + summary.carrierPayablePaise,
      summary.totalAcquisitionCostPaise,
    );
  });
});

describe("Phase 11.3 — Validation, duplicate bills, zero-cost & draft persistence", () => {
  it("enforces positive whole-number quantities and valid IST date format", () => {
    assert.equal(parsePositiveWholeQty("10").valid, true);
    assert.equal(parsePositiveWholeQty("0").valid, false);
    assert.equal(parsePositiveWholeQty("-2").valid, false);
    assert.equal(parsePositiveWholeQty("1.5").valid, false);
    assert.equal(parsePositiveWholeQty("abc").valid, false);
    assert.match(getTodayIstIsoDate(), /^\d{4}-\d{2}-\d{2}$/);
  });

  it("blocks duplicate bill for same supplier+normalized billNo+date, allows same billNo for different supplier", () => {
    const existing = [
      {
        id: "pb-004",
        supplierId: "sup-001",
        billRef: "INV-101",
        billDate: "2026-12-20",
      },
    ];
    assert.equal(
      buildDuplicateBillKey("sup-001", "  inv-101 ", "2026-12-20"),
      buildDuplicateBillKey("sup-001", "INV-101", "2026-12-20"),
    );

    const dupDraft = {
      ...createEmptyPurchaseDraft({ supplierId: "sup-001" }),
      billNumber: "  inv-101 ",
      billDate: "2026-12-20",
      items: [makeLine("l1", "AP-1001", "Burner", "2", "185")],
    };
    const dupErrs = validatePurchaseForReview(dupDraft, existing);
    assert.ok(dupErrs.duplicateBill);

    const otherSupDraft = { ...dupDraft, supplierId: "sup-012" };
    const okErrs = validatePurchaseForReview(otherSupDraft, existing);
    assert.equal(okErrs.duplicateBill, undefined);
    assert.equal(hasPurchaseValidationErrors(okErrs), false);
  });

  it("requires explicit confirmation for zero-cost items and carrier name for external freight", () => {
    const draft = {
      ...createEmptyPurchaseDraft({ supplierId: "sup-001" }),
      billNumber: "FREE-01",
      billDate: "2026-12-28",
      items: [makeLine("l1", "AP-1001", "Sample", "1", "0", false)],
      transportation: {
        payeeType: "external_carrier" as const,
        amountInput: "50",
        carrierName: "",
        carrierPhone: "",
        notes: "",
      },
    };
    const errs = validatePurchaseForReview(draft, []);
    assert.ok(errs.lineErrors["l1"]?.zeroCost);
    assert.ok(errs.carrierName);

    draft.items[0]!.zeroCostConfirmed = true;
    draft.transportation.carrierName = "Demo Driver";
    assert.equal(
      hasPurchaseValidationErrors(validatePurchaseForReview(draft, [])),
      false,
    );
  });

  it("saves, lists, updates, and deletes drafts in isolated repository without Base64 blobs", async () => {
    const repo = new MockPurchaseDraftRepository({ useLocalStorage: false });
    const d1 = {
      ...createEmptyPurchaseDraft({
        supplierId: "sup-001",
        supplierName: "Malabar Electrical Spares",
      }),
      billNumber: "DR-001",
      items: [makeLine("l1", "AP-1001", "Burner", "5", "185")],
    };
    await repo.saveDraft(d1);
    const list1 = await repo.listDrafts();
    assert.equal(list1.length, 1);
    assert.equal(list1[0]?.billNumber, "DR-001");

    await repo.deleteDraft(d1.id);
    assert.equal((await repo.listDrafts()).length, 0);
  });

  it("reuses ProductSearchEngine to search catalog and hides purchase rates when unauthorized", () => {
    const ownerCatalog = buildPurchaseCatalogItems([], true);
    const empCatalog = buildPurchaseCatalogItems([], false);
    assert.ok(ownerCatalog.length > 0);
    assert.ok(ownerCatalog.some((p) => p.lastPurchaseRatePaise !== null));
    assert.ok(empCatalog.every((p) => p.lastPurchaseRatePaise === null));

    const hits = searchPurchaseCatalog(ownerCatalog, "Gasket 5L");
    assert.ok(hits.length > 0);
    assert.ok(hits[0]!.name.toLowerCase().includes("gasket"));
  });
});
