import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  filterInventoryProducts,
  getActiveInventoryProducts,
  getCategoryCounts,
  getToolbarLabel,
  sampleInventoryProducts,
} from "../src/inventory/inventoryData.ts";

describe("inventoryData helpers", () => {
  it("excludes archived products from active count (14 active out of 15 sample items)", () => {
    const active = getActiveInventoryProducts(sampleInventoryProducts);
    assert.equal(sampleInventoryProducts.length, 15);
    assert.equal(active.length, 14);
    assert.equal(
      active.some((p) => p.sku === "AP-1010"),
      false,
    );
    assert.equal(
      active.some((p) => p.sku === "AP-1006"),
      true,
    );
  });

  it("computes accurate category counts across all active products and stock alerts", () => {
    const allCounts = getCategoryCounts(sampleInventoryProducts);
    assert.deepEqual(allCounts, {
      All: 14,
      "Pressure Cooker": 3,
      "Gas Stove": 4,
      "Washing Machine": 3,
      Refrigerator: 4,
      Others: 0,
    });

    const alertCounts = getCategoryCounts(sampleInventoryProducts, {
      stockAlertsOnly: true,
    });
    assert.deepEqual(alertCounts, {
      All: 8,
      "Pressure Cooker": 2,
      "Gas Stove": 2,
      "Washing Machine": 1,
      Refrigerator: 3,
      Others: 0,
    });
  });

  it("filters by category, name/SKU search query, and stock-alerts mode with priority sorting", () => {
    const cooker = filterInventoryProducts(sampleInventoryProducts, {
      category: "Pressure Cooker",
      query: "",
    });
    assert.equal(cooker.length, 3);

    const bySku = filterInventoryProducts(sampleInventoryProducts, {
      category: "All",
      query: "ap-1004",
    });
    assert.deepEqual(
      bySku.map((p) => p.sku),
      ["AP-1004"],
    );

    const emptyCategory = filterInventoryProducts(sampleInventoryProducts, {
      category: "Others",
      query: "",
    });
    assert.deepEqual(emptyCategory, []);

    const alerts = filterInventoryProducts(sampleInventoryProducts, {
      category: "All",
      query: "",
      stockAlertsOnly: true,
    });
    assert.equal(alerts.length, 8);
    assert.equal(alerts[0].sku, "AP-1011"); // Out of Stock
    assert.equal(alerts[1].sku, "AP-1004"); // Out of Stock
    assert.equal(alerts[2].sku, "AP-1012"); // Very Low
    assert.equal(alerts[3].sku, "AP-1016"); // 1 pc left
  });

  it("formats toolbar labels cleanly for All, Stock Alerts, and categories", () => {
    assert.equal(getToolbarLabel("All", false), "All Products");
    assert.equal(getToolbarLabel("All", true), "Stock Alerts");
    assert.equal(getToolbarLabel("Gas Stove", false), "Gas Stove");
  });
});
