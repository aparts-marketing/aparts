import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildInitialTrackedStock,
  createDefaultStockTrackingConfig,
  DEFAULT_LOW_STOCK_THRESHOLD,
  hasStockTrackingChanges,
  isStockAlreadyConfigured,
  isValidManualStockLevel,
  validateLowStockThreshold,
  validateOpeningQuantity,
} from "../src/products/stockTrackingLogic.ts";

describe("Phase 07.5 — Stock Tracking configuration & Opening Stock logic", () => {
  it("defaults to Counted Stock with project default threshold and never auto-sets opening stock", () => {
    const def = createDefaultStockTrackingConfig();
    assert.equal(def.mode, "counted");
    assert.equal(def.lowStockThreshold, String(DEFAULT_LOW_STOCK_THRESHOLD));

    const built = buildInitialTrackedStock(def);
    assert.equal(built.ok, true);
    if (built.ok) {
      assert.deepEqual(built.stock, {
        mode: "counted",
        qty: null,
        lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
      });
      assert.equal(isStockAlreadyConfigured(built.stock), false);
    }
  });

  it("validates non-negative whole-number Low Stock Alert Level (0 allowed, rejects negative/decimals/text)", () => {
    assert.deepEqual(validateLowStockThreshold("0"), { valid: true, value: 0 });
    assert.deepEqual(validateLowStockThreshold("10"), {
      valid: true,
      value: 10,
    });
    assert.deepEqual(validateLowStockThreshold("1"), { valid: true, value: 1 });

    for (const bad of ["", "   ", "-1", "2.5", "abc", "10pcs", "1000000001"]) {
      const res = validateLowStockThreshold(bad);
      assert.equal(res.valid, false, `Expected "${bad}" to be invalid`);
      assert.equal(res.value, null);
      assert.ok(res.error);
    }
  });

  it("builds Manual Stock without numeric threshold or auto-assigned opening level", () => {
    const built = buildInitialTrackedStock({
      mode: "manual",
      lowStockThreshold: "99", // must be ignored & stripped for Manual mode!
    });
    assert.equal(built.ok, true);
    if (built.ok) {
      assert.deepEqual(built.stock, { mode: "manual", level: null });
      assert.equal("lowStockThreshold" in built.stock, false);
      assert.equal("qty" in built.stock, false);
      assert.equal(isStockAlreadyConfigured(built.stock), false);
    }
  });

  it("validates explicit counted Opening Quantity (0 allowed, rejects blank/negative/decimals)", () => {
    assert.deepEqual(validateOpeningQuantity("0"), { valid: true, value: 0 });
    assert.deepEqual(validateOpeningQuantity("25"), { valid: true, value: 25 });

    for (const bad of ["", "  ", "-5", "1.5", "ten"]) {
      const res = validateOpeningQuantity(bad);
      assert.equal(res.valid, false, `Expected "${bad}" to be invalid`);
      assert.equal(res.value, null);
      assert.ok(res.error);
    }
  });

  it("recognizes valid manual stock levels and tracks configured/dirty state accurately", () => {
    for (const level of ["High", "Medium", "Low", "Very Low", "Out of Stock"]) {
      assert.equal(isValidManualStockLevel(level), true);
    }
    assert.equal(isValidManualStockLevel("Unknown"), false);
    assert.equal(isValidManualStockLevel(null), false);

    assert.equal(
      isStockAlreadyConfigured({
        mode: "counted",
        qty: 0,
        lowStockThreshold: 5,
      }),
      true,
    );
    assert.equal(
      isStockAlreadyConfigured({ mode: "manual", level: "Out of Stock" }),
      true,
    );
    assert.equal(
      isStockAlreadyConfigured({
        mode: "counted",
        qty: null,
        lowStockThreshold: 5,
      }),
      false,
    );
    assert.equal(
      isStockAlreadyConfigured({ mode: "manual", level: null }),
      false,
    );

    const initial = createDefaultStockTrackingConfig();
    assert.equal(hasStockTrackingChanges({ ...initial }, initial), false);
    assert.equal(
      hasStockTrackingChanges(
        { mode: "manual", lowStockThreshold: "5" },
        initial,
      ),
      true,
    );
    assert.equal(
      hasStockTrackingChanges(
        { mode: "counted", lowStockThreshold: "10" },
        initial,
      ),
      true,
    );
  });
});
