import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { StockAlertProduct } from "../src/home/stockAlerts.ts";
import {
  findInventoryProductBySku,
  sampleInventoryProducts,
} from "../src/inventory/inventoryData.ts";
import {
  formatOptionalINRPaise,
  getProductStockDisplay,
} from "../src/inventory/productDisplay.ts";

describe("Phase 05.2 productDisplay helpers", () => {
  it("formats optional Indian Rupee prices, supports decimals and large values, and never replaces missing values with ₹0", () => {
    assert.equal(formatOptionalINRPaise(null), "—");
    assert.equal(formatOptionalINRPaise(undefined), "—");
    assert.equal(formatOptionalINRPaise(Number.NaN), "—");
    assert.equal(formatOptionalINRPaise(0), "₹0");
    assert.equal(formatOptionalINRPaise(12000), "₹120");
    assert.equal(formatOptionalINRPaise(10050), "₹100.50");
    assert.equal(formatOptionalINRPaise(7525), "₹75.25");
    assert.equal(formatOptionalINRPaise(320000), "₹3,200");
    assert.equal(formatOptionalINRPaise(12500000), "₹1,25,000");
    assert.equal(formatOptionalINRPaise(12500075), "₹1,25,000.75");
  });

  it("maps counted stock modes using per-product low-stock thresholds and singular/plural units", () => {
    const makeCounted = (
      qty: number | null,
      lowStockThreshold: number,
    ): StockAlertProduct => ({
      sku: "T-COUNT",
      name: "Test Counted Part",
      photo: null,
      stock: { mode: "counted", qty, lowStockThreshold },
    });

    assert.deepEqual(getProductStockDisplay(makeCounted(24, 5)), {
      severity: "in_stock",
      label: "24 pcs",
    });
    assert.deepEqual(getProductStockDisplay(makeCounted(1, 0)), {
      severity: "in_stock",
      label: "1 pc",
    });
    assert.deepEqual(getProductStockDisplay(makeCounted(3, 5)), {
      severity: "low",
      label: "3 pcs left",
    });
    assert.deepEqual(getProductStockDisplay(makeCounted(5, 5)), {
      severity: "low",
      label: "5 pcs left",
    });
    assert.deepEqual(getProductStockDisplay(makeCounted(1, 3)), {
      severity: "low",
      label: "1 pc left",
    });
    assert.deepEqual(getProductStockDisplay(makeCounted(0, 5)), {
      severity: "out_of_stock",
      label: "Out of Stock",
    });
    assert.deepEqual(getProductStockDisplay(makeCounted(null, 5)), {
      severity: "unset",
      label: "Stock not set",
    });
  });

  it("maps every manual stock level and unconfigured manual stock without inferring quantities", () => {
    const cases = [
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

    for (const c of cases) {
      const display = getProductStockDisplay({
        sku: "T-MAN",
        name: "Test Manual Part",
        photo: null,
        stock: { mode: "manual", level: c.level },
      });
      assert.deepEqual(display, { severity: c.severity, label: c.label });
      assert.equal(display.label.includes("pc"), false);
    }
  });

  it("ensures sample inventory covers required spare part types, price edge cases, and excludes purchase costs", () => {
    for (const product of sampleInventoryProducts) {
      assert.equal("cost" in product, false);
      assert.equal("purchasePricePaise" in product, false);
      assert.equal("profit" in product, false);
    }

    const expectedSkus = [
      "AP-1001", // Brass Gas Stove Burner
      "AP-1002", // Pressure Cooker Gasket 5L
      "AP-1003", // Washing Machine Inlet Valve
      "AP-1004", // Refrigerator Compressor
      "AP-1006", // Washing Machine Drain Pump
      "AP-1007", // Refrigerator Thermostat
      "AP-1012", // Gas Stove Control Knob
      "AP-1013", // Pressure Cooker Safety Valve
    ];
    for (const sku of expectedSkus) {
      assert.ok(findInventoryProductBySku(sku), `missing ${sku}`);
    }

    // Missing wholesale price
    assert.equal(
      findInventoryProductBySku("AP-1005")?.wholesalePricePaise,
      null,
    );
    assert.notEqual(
      findInventoryProductBySku("AP-1005")?.retailPricePaise,
      null,
    );

    // Missing retail price
    assert.equal(findInventoryProductBySku("AP-1008")?.retailPricePaise, null);
    assert.notEqual(
      findInventoryProductBySku("AP-1008")?.wholesalePricePaise,
      null,
    );

    // Both prices missing + unconfigured stock
    const unset = findInventoryProductBySku("AP-1015");
    assert.equal(unset?.retailPricePaise, null);
    assert.equal(unset?.wholesalePricePaise, null);
    assert.deepEqual(getProductStockDisplay(unset!), {
      severity: "unset",
      label: "Stock not set",
    });

    // Decimal prices
    assert.equal(findInventoryProductBySku("AP-1014")?.retailPricePaise, 10050);
    assert.equal(
      findInventoryProductBySku("AP-1014")?.wholesalePricePaise,
      7525,
    );
  });
});
