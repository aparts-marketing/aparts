import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { InventoryProduct } from "../src/inventory/inventoryData.ts";
import {
  getAddToBillAvailability,
  getProductQuickActions,
  getStockActionLabel,
} from "../src/inventory/productQuickActions.ts";

function makeProduct(
  overrides: Partial<InventoryProduct> & Pick<InventoryProduct, "stock">,
): InventoryProduct {
  return {
    sku: "AP-TEST",
    name: "Test Spare Part",
    photo: 1,
    category: "Gas Stove",
    retailPricePaise: 12000,
    wholesalePricePaise: 10000,
    ...overrides,
  };
}

describe("Phase 05.7 Product Quick Actions business rules", () => {
  it("returns exact action order and role-based visibility for owner vs admin", () => {
    const product = makeProduct({
      stock: { mode: "counted", qty: 10, lowStockThreshold: 3 },
    });

    const ownerActions = getProductQuickActions(product, { role: "owner" });
    assert.deepEqual(
      ownerActions.map((a) => a.id),
      [
        "view_details",
        "add_to_bill",
        "edit_product",
        "adjust_stock",
        "update_price",
        "archive_product",
      ],
    );
    assert.equal(ownerActions[1]?.tone, "brand");
    assert.equal(ownerActions[4]?.label, "Update Price");
    assert.equal(ownerActions[5]?.dividerBefore, true);
    assert.equal(ownerActions[5]?.tone, "warning");

    // Admin / Employee: NO billing access, NO archive product
    const adminActions = getProductQuickActions(product, { role: "admin" });
    assert.deepEqual(
      adminActions.map((a) => a.id),
      ["view_details", "edit_product", "adjust_stock", "update_price"],
    );
    assert.equal(adminActions[3]?.label, "Update Selling Prices");
  });

  it("adapts stock action label without allowing tracking mode conversion", () => {
    const counted = makeProduct({
      stock: { mode: "counted", qty: 5, lowStockThreshold: 2 },
    });
    const manual = makeProduct({
      stock: { mode: "manual", level: "Medium" },
    });
    const unsetCounted = makeProduct({
      stock: { mode: "counted", qty: null, lowStockThreshold: 2 },
    });
    const unsetManual = makeProduct({
      stock: { mode: "manual", level: null },
    });

    assert.equal(getStockActionLabel(counted), "Adjust Stock");
    assert.equal(getStockActionLabel(manual), "Update Stock Level");
    assert.equal(getStockActionLabel(unsetCounted), "Set Opening Stock");
    assert.equal(getStockActionLabel(unsetManual), "Set Opening Stock");
  });

  it("enforces Add to Bill safeguards for counted, manual, unset, negative, and draft quantities", () => {
    // Normal counted stock
    const inStock = makeProduct({
      stock: { mode: "counted", qty: 5, lowStockThreshold: 2 },
    });
    assert.deepEqual(getAddToBillAvailability(inStock, 0), {
      allowed: true,
      disabledReason: null,
      note: null,
    });
    assert.deepEqual(getAddToBillAvailability(inStock, 2), {
      allowed: true,
      disabledReason: null,
      note: "2 pcs already in draft",
    });
    assert.deepEqual(getAddToBillAvailability(inStock, 5), {
      allowed: false,
      disabledReason: "All 5 pcs already in draft",
      note: null,
    });

    // Zero counted stock
    const zeroStock = makeProduct({
      stock: { mode: "counted", qty: 0, lowStockThreshold: 2 },
    });
    assert.deepEqual(getAddToBillAvailability(zeroStock, 0), {
      allowed: false,
      disabledReason: "Out of Stock",
      note: null,
    });

    // Unconfigured opening stock
    const unset = makeProduct({
      stock: { mode: "counted", qty: null, lowStockThreshold: 2 },
    });
    assert.deepEqual(getAddToBillAvailability(unset, 0), {
      allowed: false,
      disabledReason: "Set opening stock first",
      note: null,
    });

    // Negative stock requiring review
    const negative = makeProduct({
      stock: { mode: "counted", qty: -2, lowStockThreshold: 2 },
    });
    assert.deepEqual(getAddToBillAvailability(negative, 0), {
      allowed: false,
      disabledReason: "Review required before billing",
      note: null,
    });

    // Manual levels: High/Medium/Low/Very Low allowed (never infers piece count)
    for (const level of ["High", "Medium", "Low", "Very Low"] as const) {
      const manual = makeProduct({ stock: { mode: "manual", level } });
      const res = getAddToBillAvailability(manual, 3);
      assert.equal(res.allowed, true, `manual ${level} should be allowed`);
      assert.equal(res.note, "3 pcs already in draft");
    }

    // Manual Out of Stock blocked
    const manualOut = makeProduct({
      stock: { mode: "manual", level: "Out of Stock" },
    });
    assert.deepEqual(getAddToBillAvailability(manualOut, 0), {
      allowed: false,
      disabledReason: "Out of Stock",
      note: null,
    });
  });

  it("preserves manual selling price note for missing prices and marks unwired actions Coming soon", () => {
    const missingBoth = makeProduct({
      stock: { mode: "counted", qty: 4, lowStockThreshold: 1 },
      retailPricePaise: null,
      wholesalePricePaise: null,
    });
    const availability = getAddToBillAvailability(missingBoth, 0, "retail");
    assert.equal(availability.allowed, true);
    assert.equal(availability.note, "Enter selling price manually");

    const unwired = getProductQuickActions(missingBoth, {
      role: "owner",
      draftMode: "retail",
    });
    const addAction = unwired.find((a) => a.id === "add_to_bill");
    assert.equal(addAction?.disabled, true);
    assert.equal(addAction?.comingSoon, true);
    assert.equal(addAction?.note, "Enter selling price manually");

    // When handler IS wired, Add to Bill becomes enabled
    const wired = getProductQuickActions(missingBoth, {
      role: "owner",
      draftMode: "retail",
      handlers: { onAddToBill: () => {} },
    });
    const wiredAdd = wired.find((a) => a.id === "add_to_bill");
    assert.equal(wiredAdd?.disabled, false);
    assert.equal(wiredAdd?.comingSoon, false);

    // Out-of-stock keeps safeguard reason even when handler IS wired
    const outProduct = makeProduct({
      stock: { mode: "counted", qty: 0, lowStockThreshold: 2 },
    });
    const outWired = getProductQuickActions(outProduct, {
      role: "owner",
      handlers: { onAddToBill: () => {} },
    });
    const outAdd = outWired.find((a) => a.id === "add_to_bill");
    assert.equal(outAdd?.disabled, true);
    assert.equal(outAdd?.disabledReason, "Out of Stock");
    assert.equal(outAdd?.comingSoon, false);
  });
});
