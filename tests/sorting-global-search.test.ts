import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getAvailableSortOptions,
  resolveEffectiveSort,
  sortProducts,
  type SortableProduct,
} from "../src/inventory/productSortEngine.ts";

const SAMPLE: readonly SortableProduct[] = [
  {
    sku: "S-10",
    name: "Gasket 10L",
    photo: 1,
    retailPricePaise: 15000,
    wholesalePricePaise: null, // missing wholesale
    stock: { mode: "counted", qty: 20, lowStockThreshold: 5 }, // Available
    createdAt: "2026-01-05T10:00:00Z",
    updatedAt: "2026-03-01T10:00:00Z",
  },
  {
    sku: "S-2",
    name: "Gasket 2L",
    photo: 1,
    retailPricePaise: null, // missing retail
    wholesalePricePaise: 0, // genuine zero!
    stock: { mode: "counted", qty: 0, lowStockThreshold: 3 }, // Out of Stock
    createdAt: "2026-02-10T10:00:00Z",
    updatedAt: "2026-02-12T10:00:00Z",
  },
  {
    sku: "S-5",
    name: "Gasket 5L",
    photo: 1,
    retailPricePaise: 12050,
    wholesalePricePaise: 9025,
    stock: { mode: "manual", level: "Very Low" },
    createdAt: "2026-03-01T10:00:00Z",
    updatedAt: null, // missing updatedAt
  },
  {
    sku: "S-LOW",
    name: "Valve Low",
    photo: 2,
    retailPricePaise: 0, // genuine zero retail!
    wholesalePricePaise: 5000,
    stock: { mode: "counted", qty: 2, lowStockThreshold: 5 }, // Low Stock
    createdAt: null,
    updatedAt: "2026-03-20T10:00:00Z",
  },
  {
    sku: "S-MED",
    name: "Knob Medium",
    photo: 11,
    retailPricePaise: 4500,
    wholesalePricePaise: 3000,
    stock: { mode: "manual", level: "Medium" },
  },
  {
    sku: "S-UNSET",
    name: "Bulb Unset",
    photo: 14,
    retailPricePaise: 8000,
    wholesalePricePaise: 6000,
    stock: { mode: "counted", qty: null, lowStockThreshold: 2 }, // Stock Not Set
  },
  {
    sku: "S-NEG",
    name: "Relay Review",
    photo: 3,
    retailPricePaise: 18000,
    wholesalePricePaise: 14000,
    stock: { mode: "counted", qty: -2, lowStockThreshold: 2 }, // Review Required
  },
];

describe("Phase 06.4 — ProductSortEngine (Unit)", () => {
  it("sorts names naturally (2L -> 5L -> 10L) and preserves order when Default", () => {
    assert.deepEqual(
      sortProducts(SAMPLE, "default").map((p) => p.sku),
      SAMPLE.map((p) => p.sku),
    );

    const gasketsAsc = sortProducts(
      SAMPLE.filter((p) => p.name.startsWith("Gasket")),
      "name_asc",
    );
    assert.deepEqual(
      gasketsAsc.map((p) => p.name),
      ["Gasket 2L", "Gasket 5L", "Gasket 10L"],
    );

    const gasketsDesc = sortProducts(
      SAMPLE.filter((p) => p.name.startsWith("Gasket")),
      "name_desc",
    );
    assert.deepEqual(
      gasketsDesc.map((p) => p.name),
      ["Gasket 10L", "Gasket 5L", "Gasket 2L"],
    );
  });

  it("sorts retail and wholesale prices numerically, keeping genuine 0 valid and missing LAST", () => {
    const retailAsc = sortProducts(SAMPLE, "retail_asc").map((p) => p.sku);
    assert.equal(retailAsc[0], "S-LOW"); // genuine ₹0
    assert.equal(retailAsc[retailAsc.length - 1], "S-2"); // missing last

    const retailDesc = sortProducts(SAMPLE, "retail_desc").map((p) => p.sku);
    assert.equal(retailDesc[0], "S-NEG"); // ₹180
    assert.equal(retailDesc[retailDesc.length - 1], "S-2"); // missing STILL last

    const wholesaleAsc = sortProducts(SAMPLE, "wholesale_asc").map(
      (p) => p.sku,
    );
    assert.equal(wholesaleAsc[0], "S-2"); // genuine ₹0
    assert.equal(wholesaleAsc[wholesaleAsc.length - 1], "S-10"); // missing last
  });

  it("sorts mixed counted and manual stock by urgency groups without inventing quantities and keeps Not Set LAST", () => {
    const asc = sortProducts(SAMPLE, "stock_asc").map((p) => p.sku);
    assert.deepEqual(asc, [
      "S-NEG", // Review Required (urgent)
      "S-2", // Out of Stock
      "S-5", // Very Low
      "S-LOW", // Low Stock (counted 2)
      "S-MED", // Medium
      "S-10", // Available / High (counted 20)
      "S-UNSET", // Stock Not Set LAST
    ]);

    const desc = sortProducts(SAMPLE, "stock_desc").map((p) => p.sku);
    assert.deepEqual(desc, [
      "S-10", // Available / High
      "S-MED", // Medium
      "S-LOW", // Low Stock
      "S-5", // Very Low
      "S-2", // Out of Stock
      "S-NEG", // Review Required
      "S-UNSET", // Stock Not Set STILL LAST
    ]);
  });

  it("sorts by real createdAt / updatedAt timestamps and keeps missing dates consistently last", () => {
    const added = sortProducts(SAMPLE, "recently_added").map((p) => p.sku);
    assert.deepEqual(added.slice(0, 3), ["S-5", "S-2", "S-10"]);

    const updated = sortProducts(SAMPLE, "recently_updated").map((p) => p.sku);
    assert.deepEqual(updated.slice(0, 3), ["S-LOW", "S-10", "S-2"]);
  });

  it("enforces price visibility mode compatibility and falls back to default", () => {
    const hiddenOpts = getAvailableSortOptions("hidden").map((o) => o.value);
    assert.ok(!hiddenOpts.includes("retail_asc"));
    assert.ok(!hiddenOpts.includes("wholesale_desc"));
    assert.equal(resolveEffectiveSort("retail_asc", "hidden"), "default");

    const retailOpts = getAvailableSortOptions("retail").map((o) => o.value);
    assert.ok(retailOpts.includes("retail_asc"));
    assert.ok(!retailOpts.includes("wholesale_asc"));
    assert.equal(resolveEffectiveSort("wholesale_desc", "retail"), "default");

    const wholesaleOpts = getAvailableSortOptions("wholesale").map(
      (o) => o.value,
    );
    assert.ok(wholesaleOpts.includes("wholesale_desc"));
    assert.ok(!wholesaleOpts.includes("retail_asc"));
    assert.equal(resolveEffectiveSort("retail_asc", "wholesale"), "default");
  });
});
