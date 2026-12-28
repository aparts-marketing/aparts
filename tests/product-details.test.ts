import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateProfitMargin,
  extractProductDynamicAttributes,
  formatOptionalPrice,
  formatProductTimestamp,
  getStockUnitDisplay,
  getSyncStatusLabel,
  normalizeCompatibleModels,
  projectProductDetailsForRole,
} from "../src/product-details/productDetailsUtils.ts";
import {
  findSampleProductDetailsBySku,
  sampleProductDetailsList,
} from "../src/product-details/sampleProductDetails.ts";
import { formatProductStockStatus } from "../src/inventory/StockStatusFormatter.ts";
import {
  getAddToBillAvailability,
  getStockActionLabel,
} from "../src/inventory/productQuickActions.ts";

describe("Product Details utilities & business rules", () => {
  it("formats optional prices safely: null -> Not set, genuine 0 -> ₹0, masked -> ₹••••", () => {
    assert.equal(formatOptionalPrice(null), "Not set");
    assert.equal(formatOptionalPrice(undefined), "Not set");
    assert.equal(formatOptionalPrice(0), "₹0");
    assert.equal(formatOptionalPrice(10050), "₹100.50");
    assert.equal(formatOptionalPrice(28000), "₹280");
    assert.equal(formatOptionalPrice(28000, true), "₹••••");
    assert.equal(formatOptionalPrice(null, true), "Not set");
  });

  it("calculates profit margin ONLY for owner when both cost and selling price exist", () => {
    // Owner with valid prices: sell ₹280, cost ₹175 -> profit ₹105 (37.5%)
    const ok = calculateProfitMargin(17500, 28000, "owner");
    assert.deepEqual(ok, {
      profitPaise: 10500,
      marginPercent: 37.5,
      isLoss: false,
    });

    // Loss detection: sell ₹90, cost ₹100 -> -₹10 (-11.1%)
    const loss = calculateProfitMargin(10000, 9000, "owner");
    assert.deepEqual(loss, {
      profitPaise: -1000,
      marginPercent: -11.1,
      isLoss: true,
    });

    // Genuine ₹0 selling price -> marginPercent null (no divide-by-zero)
    const zeroSell = calculateProfitMargin(5000, 0, "owner");
    assert.deepEqual(zeroSell, {
      profitPaise: -5000,
      marginPercent: null,
      isLoss: true,
    });

    // Unknown cost or unknown selling price -> null
    assert.equal(calculateProfitMargin(null, 28000, "owner"), null);
    assert.equal(calculateProfitMargin(17500, null, "owner"), null);

    // Employee ("admin") MUST NEVER receive profit margin
    assert.equal(calculateProfitMargin(17500, 28000, "admin"), null);
  });

  it("strips owner-only purchase cost and internal notes for employee projections", () => {
    const rec = findSampleProductDetailsBySku("AP-1001")!;
    assert.ok(rec.ownerOnly?.purchasePricePaise);
    assert.ok(rec.ownerOnly?.internalNotes);

    const emp = projectProductDetailsForRole(rec, "admin");
    assert.equal(emp.ownerOnly, null);

    const owner = projectProductDetailsForRole(rec, "owner");
    assert.equal(owner.ownerOnly?.purchasePricePaise, 17500);
  });

  it("extracts dynamic attributes and compatible models without inventing missing values", () => {
    const ap1001 = findSampleProductDetailsBySku("AP-1001")!;
    assert.ok(ap1001.dynamicAttributes.length >= 4);
    assert.deepEqual(
      normalizeCompatibleModels(ap1001.product.compatibleModels),
      ["Prestige Marvel 3B", "Butterfly Smart 2B", "Sunflame GT"],
    );

    const ap1015 = findSampleProductDetailsBySku("AP-1015")!;
    assert.equal(ap1015.dynamicAttributes.length, 0);
    assert.deepEqual(
      normalizeCompatibleModels(ap1015.product.compatibleModels),
      [],
    );

    // Explicit boolean false in customFieldMeta renders as "No"
    const attrs = extractProductDynamicAttributes({
      sku: "AP-TEST",
      name: "Test Valve",
      photo: null,
      category: "Others",
      stock: { mode: "manual", level: null },
      retailPricePaise: null,
      wholesalePricePaise: null,
      customAttributes: { heavyDuty: "false", voltage: "220" },
      customFieldMeta: {
        heavyDuty: {
          attributeKey: "heavyDuty",
          booleanValue: false,
        },
        voltage: {
          attributeKey: "voltage",
          value: "220",
          unit: "V",
        },
      },
    });
    assert.equal(attrs.find((a) => a.key === "heavyDuty")?.value, "No");
    assert.equal(attrs.find((a) => a.key === "voltage")?.value, "220 V");
  });

  it("reuses StockStatusFormatter for counted, manual, unset, and negative stock without inventing manual quantities", () => {
    const countedHealthy = findSampleProductDetailsBySku("AP-1001")!;
    assert.equal(getStockUnitDisplay(countedHealthy), "pcs");
    assert.equal(
      formatProductStockStatus(countedHealthy.product).statusLabel,
      "In Stock",
    );

    const manualHigh = findSampleProductDetailsBySku("AP-1005")!;
    const manualStatus = formatProductStockStatus(manualHigh.product);
    assert.equal(manualStatus.trackingMode, "manual");
    assert.equal(manualStatus.quantityText, null);
    assert.equal(manualStatus.thresholdText, null);
    assert.equal(getStockUnitDisplay(manualHigh), null);
    assert.equal(getStockActionLabel(manualHigh.product), "Update Stock Level");

    const unset = findSampleProductDetailsBySku("AP-1015")!;
    assert.equal(
      formatProductStockStatus(unset.product).statusLabel,
      "Stock not set",
    );
    assert.equal(getStockActionLabel(unset.product), "Set Opening Stock");
    assert.equal(getAddToBillAvailability(unset.product).allowed, false);

    const neg = findSampleProductDetailsBySku("AP-9901")!;
    const negStatus = formatProductStockStatus(neg.product);
    assert.equal(negStatus.isNegative, true);
    assert.equal(negStatus.quantityText, "-2 pcs");
    assert.equal(getAddToBillAvailability(neg.product).allowed, false);
  });

  it("formats timestamps honestly and maps sync states cleanly", () => {
    assert.equal(formatProductTimestamp(null), null);
    assert.equal(formatProductTimestamp("invalid-date"), null);
    assert.ok(formatProductTimestamp("2026-12-20T11:15:00.000Z"));
    assert.equal(getSyncStatusLabel("local").label, "Saved locally");
    assert.equal(getSyncStatusLabel("pending").label, "Pending sync");
    assert.equal(getSyncStatusLabel("offline").label, "Offline only");
    assert.equal(getSyncStatusLabel("synced").label, "Synced");
  });

  it("covers all required sample cases including archived and missing-photo products", () => {
    assert.ok(sampleProductDetailsList.length >= 16);
    assert.equal(
      findSampleProductDetailsBySku("AP-1010")?.product.archived,
      true,
    );
    assert.equal(findSampleProductDetailsBySku("AP-9902")?.photos.length, 0);
    assert.equal(
      findSampleProductDetailsBySku("AP-9902")?.product.retailPricePaise,
      0,
    );
    assert.equal(
      findSampleProductDetailsBySku("AP-9902")?.product.wholesalePricePaise,
      null,
    );
  });
});
