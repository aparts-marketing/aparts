import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleStockProducts } from "../src/home/lowStockSampleData.ts";
import {
  evaluateProductStock,
  getStockAlertSummary,
  type StockAlertProduct,
} from "../src/home/stockAlerts.ts";

describe("stockAlerts business rules", () => {
  it("handles zero stock, singular 1 pc left, exact threshold, above threshold, and per-product thresholds", () => {
    const zero: StockAlertProduct = {
      sku: "T-01",
      name: "Zero Part",
      photo: null,
      stock: { mode: "counted", qty: 0, lowStockThreshold: 5 },
    };
    const one: StockAlertProduct = {
      sku: "T-02",
      name: "One Part",
      photo: null,
      stock: { mode: "counted", qty: 1, lowStockThreshold: 2 },
    };
    const atThreshold: StockAlertProduct = {
      sku: "T-03",
      name: "At Threshold",
      photo: null,
      stock: { mode: "counted", qty: 5, lowStockThreshold: 5 },
    };
    const aboveThreshold: StockAlertProduct = {
      sku: "T-04",
      name: "Above Threshold",
      photo: null,
      stock: { mode: "counted", qty: 6, lowStockThreshold: 5 },
    };
    const customLow: StockAlertProduct = {
      sku: "T-05",
      name: "Bulk Gasket",
      photo: null,
      stock: { mode: "counted", qty: 10, lowStockThreshold: 12 },
    };

    assert.deepEqual(evaluateProductStock(zero), {
      severity: "out_of_stock",
      priority: 1,
      label: "Out of Stock",
      sortOrder: 0,
    });
    assert.deepEqual(evaluateProductStock(one), {
      severity: "low",
      priority: 3,
      label: "1 pc left",
      sortOrder: 1,
    });
    assert.deepEqual(evaluateProductStock(atThreshold), {
      severity: "low",
      priority: 3,
      label: "5 pcs left",
      sortOrder: 5,
    });
    assert.equal(evaluateProductStock(aboveThreshold), null);
    assert.deepEqual(evaluateProductStock(customLow), {
      severity: "low",
      priority: 3,
      label: "10 pcs left",
      sortOrder: 10,
    });
  });

  it("handles manual stock levels without estimating quantities and ignores High/Medium", () => {
    const levels = [
      { level: "Out of Stock" as const, expected: "Out of Stock", priority: 1 },
      { level: "Very Low" as const, expected: "Very Low", priority: 2 },
      { level: "Low" as const, expected: "Low", priority: 3 },
      { level: "Medium" as const, expected: null, priority: null },
      { level: "High" as const, expected: null, priority: null },
    ];

    for (const testCase of levels) {
      const product: StockAlertProduct = {
        sku: `M-${testCase.level}`,
        name: `Manual ${testCase.level}`,
        photo: null,
        stock: { mode: "manual", level: testCase.level },
      };
      const result = evaluateProductStock(product);
      if (testCase.expected === null) {
        assert.equal(result, null);
      } else {
        assert.equal(result?.label, testCase.expected);
        assert.equal(result?.priority, testCase.priority);
        assert.equal(result?.label.includes("pc"), false);
      }
    }
  });

  it("excludes archived and unconfigured opening stock products", () => {
    const products: StockAlertProduct[] = [
      {
        sku: "U-1",
        name: "Unconfigured Counted",
        photo: null,
        stock: { mode: "counted", qty: null, lowStockThreshold: 5 },
      },
      {
        sku: "U-2",
        name: "Unconfigured Manual",
        photo: null,
        stock: { mode: "manual", level: null },
      },
      {
        sku: "A-1",
        name: "Archived Zero",
        photo: null,
        stock: { mode: "counted", qty: 0, lowStockThreshold: 5 },
        archived: true,
      },
    ];

    const summary = getStockAlertSummary(products);
    assert.equal(summary.trackedCount, 0);
    assert.equal(summary.totalAlertCount, 0);
    assert.deepEqual(summary.alerts, []);
  });

  it("distinguishes healthy all-stocked state from no-tracked-products state", () => {
    const healthy: StockAlertProduct[] = [
      {
        sku: "H-1",
        name: "Healthy Counted",
        photo: null,
        stock: { mode: "counted", qty: 10, lowStockThreshold: 3 },
      },
      {
        sku: "H-2",
        name: "Healthy Manual",
        photo: null,
        stock: { mode: "manual", level: "High" },
      },
    ];
    const summary = getStockAlertSummary(healthy);
    assert.equal(summary.trackedCount, 2);
    assert.equal(summary.totalAlertCount, 0);
  });

  it("sorts sample dataset by priority (Out of Stock -> Very Low -> Low/qty) and counts all 8 alerts", () => {
    const summary = getStockAlertSummary(sampleStockProducts);
    assert.equal(summary.trackedCount, 12);
    assert.equal(summary.totalAlertCount, 8);
    assert.deepEqual(
      summary.alerts.map((a) => ({
        sku: a.product.sku,
        priority: a.alert.priority,
        label: a.alert.label,
      })),
      [
        { sku: "AP-1011", priority: 1, label: "Out of Stock" },
        { sku: "AP-1004", priority: 1, label: "Out of Stock" },
        { sku: "AP-1012", priority: 2, label: "Very Low" },
        { sku: "AP-1016", priority: 3, label: "1 pc left" },
        { sku: "AP-1002", priority: 3, label: "2 pcs left" },
        { sku: "AP-1007", priority: 3, label: "3 pcs left" },
        { sku: "AP-1013", priority: 3, label: "4 pcs left" },
        { sku: "AP-1014", priority: 3, label: "Low" },
      ],
    );
  });
});
