import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateProductStock,
  getNegativeStockReviewProducts,
  getStockAlertSummary,
  type StockAlertProduct,
} from "../src/home/stockAlerts.ts";
import {
  formatPieces,
  formatProductStockStatus,
} from "../src/inventory/StockStatusFormatter.ts";

function makeCounted(
  sku: string,
  qty: number | null,
  lowStockThreshold: number,
  archived = false,
): StockAlertProduct {
  return {
    sku,
    name: `Part ${sku}`,
    photo: null,
    stock: { mode: "counted", qty, lowStockThreshold },
    archived,
  };
}

function makeManual(
  sku: string,
  level: "High" | "Medium" | "Low" | "Very Low" | "Out of Stock" | null,
  archived = false,
): StockAlertProduct {
  return {
    sku,
    name: `Manual ${sku}`,
    photo: null,
    stock: { mode: "manual", level },
    archived,
  };
}

describe("Phase 05.6 StockStatusFormatter & boundaries", () => {
  it("formats singular/plural piece counts with en-IN grouping and preserves negative signs", () => {
    assert.equal(formatPieces(1), "1 pc");
    assert.equal(formatPieces(0), "0 pcs");
    assert.equal(formatPieces(25), "25 pcs");
    assert.equal(formatPieces(1250), "1,250 pcs");
    assert.equal(formatPieces(-1), "-1 pc");
    assert.equal(formatPieces(-2), "-2 pcs");
  });

  it("handles all counted stock boundary conditions and per-product thresholds", () => {
    // 100 pcs with threshold 10 -> Green
    const high = formatProductStockStatus(makeCounted("T-100", 100, 10));
    assert.equal(high.severity, "in_stock");
    assert.equal(high.label, "100 pcs");
    assert.equal(high.statusLabel, "In Stock");

    // 1,250 pcs -> Indian grouping
    assert.equal(
      formatProductStockStatus(makeCounted("T-1250", 1250, 10)).label,
      "1,250 pcs",
    );

    // 5 pcs with threshold 5 -> Amber (inclusive)
    const atLimit = formatProductStockStatus(makeCounted("T-5-5", 5, 5));
    assert.equal(atLimit.severity, "low");
    assert.equal(atLimit.label, "5 pcs left");
    assert.equal(atLimit.statusLabel, "Low Stock");

    // 5 pcs with threshold 3 -> Green (above product-specific limit)
    const aboveLimit = formatProductStockStatus(makeCounted("T-5-3", 5, 3));
    assert.equal(aboveLimit.severity, "in_stock");
    assert.equal(aboveLimit.label, "5 pcs");

    // 1 pc with threshold 1 -> Amber singular
    const oneLeft = formatProductStockStatus(makeCounted("T-1-1", 1, 1));
    assert.equal(oneLeft.severity, "low");
    assert.equal(oneLeft.label, "1 pc left");

    // Zero stock -> Red Out of Stock
    const zero = formatProductStockStatus(makeCounted("T-0", 0, 2));
    assert.equal(zero.severity, "out_of_stock");
    assert.equal(zero.label, "Out of Stock");

    // Zero low-stock threshold: qty 1 is healthy green, qty 0 is Out of Stock
    assert.equal(
      formatProductStockStatus(makeCounted("T-0TH-1", 1, 0)).severity,
      "in_stock",
    );
    assert.equal(
      formatProductStockStatus(makeCounted("T-0TH-0", 0, 0)).severity,
      "out_of_stock",
    );

    // Unconfigured opening stock -> Neutral grey (never treated as zero)
    const unset = formatProductStockStatus(makeCounted("T-NULL", null, 5));
    assert.equal(unset.severity, "unset");
    assert.equal(unset.label, "Stock not set");
    assert.equal(unset.isConfigured, false);
    assert.equal(unset.meaning, "Opening stock has not been set.");
  });

  it("handles every manual stock level without piece counts, quantities, or thresholds", () => {
    const expected = [
      { level: "High" as const, severity: "in_stock", label: "High" },
      { level: "Medium" as const, severity: "medium", label: "Medium" },
      { level: "Low" as const, severity: "low", label: "Low" },
      { level: "Very Low" as const, severity: "very_low", label: "Very Low" },
      {
        level: "Out of Stock" as const,
        severity: "out_of_stock",
        label: "Out of Stock",
      },
      { level: null, severity: "unset", label: "Stock not set" },
    ];

    for (const item of expected) {
      const formatted = formatProductStockStatus(
        makeManual(`M-${item.level}`, item.level),
      );
      assert.equal(formatted.severity, item.severity);
      assert.equal(formatted.label, item.label);
      assert.equal(formatted.trackingMode, "manual");
      assert.equal(formatted.quantityText, null);
      assert.equal(formatted.thresholdText, null);
      assert.equal(formatted.label.includes("pc"), false);
      assert.equal(formatted.label.includes("%"), false);
    }
  });

  it("preserves negative stock with Review Required warning separately from normal low-stock alerts", () => {
    const negative = makeCounted("T-NEG", -2, 5);
    const formatted = formatProductStockStatus(negative);
    assert.equal(formatted.severity, "review_required");
    assert.equal(formatted.isNegative, true);
    assert.equal(formatted.label, "-2 pcs · Review Required");
    assert.equal(formatted.quantityText, "-2 pcs");
    assert.equal(formatted.thresholdText, "5 pcs");

    // Must not be silently converted to Out of Stock inside low-stock alert classifier
    assert.equal(evaluateProductStock(negative), null);

    const mixed = [
      negative,
      makeCounted("T-OK", 10, 2),
      makeCounted("T-LOW", 2, 5),
      makeCounted("T-OUT", 0, 2),
      makeCounted("T-ARCH", -1, 5, true), // archived excluded
      makeManual("T-MLOW", "Low"),
      makeManual("T-MUNSET", null),
    ];
    const summary = getStockAlertSummary(mixed);
    assert.equal(summary.totalAlertCount, 3); // T-OUT, T-LOW, T-MLOW only
    const reviewItems = getNegativeStockReviewProducts(mixed);
    assert.deepEqual(
      reviewItems.map((p) => p.sku),
      ["T-NEG"],
    );
  });
});
