import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyEditValuesToRecord,
  findIncompatibleDynamicSpecs,
  hasEditProductChanges,
  recordToEditFormValues,
  validateEditProductForm,
} from "../src/product-details/editProductUtils.ts";
import { createProductDetailsPreviewRepository } from "../src/product-details/productDetailsRepository.ts";
import {
  findSampleProductDetailsBySku,
  sampleProductDetailsList,
} from "../src/product-details/sampleProductDetails.ts";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

const ALL_CANDIDATES = sampleProductDetailsList.map((r) => r.product);

describe("Edit Product rules, privacy & repository", () => {
  it("pre-fills existing product data and hides confidential fields for employees", () => {
    const ap1001 = findSampleProductDetailsBySku("AP-1001")!;

    const ownerVals = recordToEditFormValues(ap1001, "owner");
    assert.equal(ownerVals.name, "Brass Gas Stove Burner – Large");
    assert.equal(ownerVals.categoryId, "gas-stove");
    assert.equal(ownerVals.subcategoryId, "gas-stove--burner");
    assert.equal(ownerVals.purchasePrice, "175");
    assert.equal(ownerVals.retailPrice, "280");
    assert.equal(ownerVals.lowStockThreshold, "5");
    assert.ok(ownerVals.internalNotes.length > 0);
    assert.equal(ownerVals.photos.length, 5);

    const empVals = recordToEditFormValues(ap1001, "admin");
    assert.equal(empVals.purchasePrice, "");
    assert.equal(empVals.internalNotes, "");
    assert.equal(hasEditProductChanges(ownerVals, ownerVals, "owner"), false);
  });

  it("blocks exact duplicates (including archived) while excluding self", () => {
    const ap1001 = findSampleProductDetailsBySku("AP-1001")!;
    const vals = recordToEditFormValues(ap1001, "owner");

    // Keeping own name is valid (excludes self)
    const selfCheck = validateEditProductForm(
      vals,
      ap1001,
      ALL_CANDIDATES,
      "owner",
    );
    assert.equal(selfCheck.valid, true);

    // Renaming to another active product's name is BLOCKED
    const dupActive = validateEditProductForm(
      { ...vals, name: "Pressure Cooker Gasket 5L" },
      ap1001,
      ALL_CANDIDATES,
      "owner",
    );
    assert.equal(dupActive.valid, false);
    assert.ok(dupActive.errors.name);

    // Renaming to an archived product's name (AP-1010 Pulsator Plate) is BLOCKED
    const dupArchived = validateEditProductForm(
      { ...vals, name: "Pulsator Plate" },
      ap1001,
      ALL_CANDIDATES,
      "owner",
    );
    assert.equal(dupArchived.valid, false);
    assert.match(dupArchived.errors.name ?? "", /archived/i);

    // Empty name is blocked
    const emptyName = validateEditProductForm(
      { ...vals, name: "   " },
      ap1001,
      ALL_CANDIDATES,
      "owner",
    );
    assert.equal(emptyName.valid, false);
  });

  it("enforces mandatory photo rule and validates optional prices / threshold", () => {
    const ap1001 = findSampleProductDetailsBySku("AP-1001")!;
    const vals = recordToEditFormValues(ap1001, "owner");

    const noPhotos = validateEditProductForm(
      { ...vals, photos: [] },
      ap1001,
      ALL_CANDIDATES,
      "owner",
    );
    assert.equal(noPhotos.valid, false);
    assert.ok(noPhotos.errors.photos);

    // Negative / invalid price rejected; blank stays valid (null)
    const badPrice = validateEditProductForm(
      { ...vals, retailPrice: "-10", wholesalePrice: "12.345", mrpPrice: "" },
      ap1001,
      ALL_CANDIDATES,
      "owner",
    );
    assert.equal(badPrice.valid, false);
    assert.ok(badPrice.errors.retailPrice);
    assert.ok(badPrice.errors.wholesalePrice);
    assert.equal(badPrice.errors.mrpPrice, undefined);

    // Fractional threshold rejected for counted mode
    const badThreshold = validateEditProductForm(
      { ...vals, lowStockThreshold: "2.5" },
      ap1001,
      ALL_CANDIDATES,
      "owner",
    );
    assert.equal(badThreshold.valid, false);
    assert.ok(badThreshold.errors.lowStockThreshold);
  });

  it("detects incompatible dynamic specs on category change", () => {
    const ap1001 = findSampleProductDetailsBySku("AP-1001")!;
    const vals = recordToEditFormValues(ap1001, "owner");
    const incompatible = findIncompatibleDynamicSpecs(
      vals.dynamicValues,
      "refrigerator",
      null,
    );
    assert.ok(incompatible.keys.length > 0);
    assert.ok(incompatible.labels.length > 0);
  });

  it("preserves protected fields (SKU, id, createdAt, stock qty/mode) and hidden owner-only fields on employee save", () => {
    const ap1001 = findSampleProductDetailsBySku("AP-1001")!;
    const empVals = recordToEditFormValues(ap1001, "admin");
    const updated = applyEditValuesToRecord(
      ap1001,
      {
        ...empVals,
        name: "Brass Gas Stove Burner – Large Updated",
        retailPrice: "295.50",
        lowStockThreshold: "8",
      },
      "admin",
      "2026-12-28T05:00:00.000Z",
    );

    // Protected fields preserved identically
    assert.equal(updated.product.sku, "AP-1001");
    assert.equal(updated.createdAt, ap1001.createdAt);
    assert.equal(updated.productReference, ap1001.productReference);
    assert.equal(updated.product.stock.mode, "counted");
    assert.equal(
      updated.product.stock.mode === "counted"
        ? updated.product.stock.qty
        : null,
      24,
    );
    assert.equal(
      updated.product.stock.mode === "counted"
        ? updated.product.stock.lowStockThreshold
        : null,
      8,
    );

    // Owner-only hidden fields strictly preserved during Employee edit!
    assert.equal(updated.ownerOnly?.purchasePricePaise, 17500);
    assert.equal(
      updated.ownerOnly?.internalNotes,
      ap1001.ownerOnly?.internalNotes,
    );

    // Updated fields persisted
    assert.equal(
      updated.product.name,
      "Brass Gas Stove Burner – Large Updated",
    );
    assert.equal(updated.product.retailPricePaise, 29550);
    assert.equal(updated.updatedAt, "2026-12-28T05:00:00.000Z");
  });

  it("handles blank optional prices as null (never 0) and genuine 0 as 0", () => {
    const ap1001 = findSampleProductDetailsBySku("AP-1001")!;
    const vals = recordToEditFormValues(ap1001, "owner");
    const updated = applyEditValuesToRecord(
      ap1001,
      { ...vals, retailPrice: "0", wholesalePrice: "", mrpPrice: "" },
      "owner",
    );
    assert.equal(updated.product.retailPricePaise, 0);
    assert.equal(updated.product.wholesalePricePaise, null);
    assert.equal(updated.mrpPaise, null);
  });

  it("persists edits across reload in isolated preview repository and rolls back cleanly on simulated failure", () => {
    const storage = memoryStorage();
    const repo = createProductDetailsPreviewRepository({ storage });
    const orig = repo.getProductBySku("AP-1001")!;
    const vals = recordToEditFormValues(orig, "owner");

    // Simulated failure throws WITHOUT mutating state
    assert.throws(
      () =>
        repo.saveProductEdit({
          sku: "AP-1001",
          values: { ...vals, name: "Should Not Persist" },
          role: "owner",
          simulateFailure: true,
        }),
      /storage error/i,
    );
    assert.equal(
      repo.getProductBySku("AP-1001")!.product.name,
      orig.product.name,
    );

    // Real save persists across fresh repo instance (simulating page reload)
    const reordered = [
      { ...orig.photos[1]!, isMain: true, order: 0 },
      { ...orig.photos[0]!, isMain: false, order: 1 },
      ...orig.photos
        .slice(2)
        .map((p, i) => ({ ...p, isMain: false, order: i + 2 })),
    ];
    repo.saveProductEdit({
      sku: "AP-1001",
      values: {
        ...vals,
        name: "Brass Gas Burner Pro",
        photos: reordered,
      },
      role: "owner",
    });

    const reloadedRepo = createProductDetailsPreviewRepository({ storage });
    const reloaded = reloadedRepo.getProductBySku("AP-1001")!;
    assert.equal(reloaded.product.name, "Brass Gas Burner Pro");
    assert.equal(reloaded.product.sku, "AP-1001");
    assert.equal(reloaded.photos[0]!.id, orig.photos[1]!.id);
  });
});
