import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateProductStock } from "../src/home/stockAlerts.ts";
import { ProductSearchEngine } from "../src/inventory/fuzzyProductSearch.ts";
import { sampleInventoryProducts } from "../src/inventory/inventoryData.ts";
import {
  createEmptyFilterState,
  ProductFilterEngine,
  type FilterableProduct,
} from "../src/inventory/productFilterEngine.ts";
import type { SearchableProduct } from "../src/inventory/productSearch.ts";

const RATING_PRODUCTS: readonly SearchableProduct[] = [
  { sku: "R-1", name: "Mixer Motor 500W 220V" },
  { sku: "R-2", name: "Heater Element 1500W 220V" },
  { sku: "R-3", name: "Mixer Motor 550W 110V" },
  { sku: "R-4", name: "Industrial Transformer 1220V" },
  { sku: "R-5", name: "Gas Pipe Nozzle 6mm" },
  { sku: "R-6", name: "Gas Pipe Nozzle 16mm" },
  { sku: "R-7", name: "Pressure Cooker Gasket 5L" },
  { sku: "R-8", name: "Pressure Cooker Gasket 15L" },
  { sku: "R-9", name: "Pressure Cooker Gasket 3L" },
  { sku: "R-10", name: "Pressure Cooker Gasket 1.5L" },
  { sku: "AP-1002", name: "Cooker Seal A" },
  { sku: "AP-1003", name: "Cooker Seal B" },
];

const SHOP_SCENARIO_CATALOG: readonly (FilterableProduct &
  SearchableProduct)[] = [
  {
    sku: "SC-1",
    name: "Prestige Pressure Cooker Gasket 5 Litre",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    brand: "Prestige",
    capacity: "5 L",
    material: "Rubber",
    stock: { mode: "counted", qty: 12, lowStockThreshold: 5 },
  },
  {
    sku: "SC-2",
    name: "Prestige Pressure Cooker Gasket 3 Litre",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    brand: "Prestige",
    capacity: "3 L",
    material: "Rubber",
    stock: { mode: "counted", qty: 2, lowStockThreshold: 5 },
  },
  {
    sku: "SC-3",
    name: "Hawkins Pressure Cooker Gasket 5L",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    brand: "Hawkins",
    capacity: "5 L",
    material: "Silicone",
    stock: { mode: "counted", qty: 0, lowStockThreshold: 3 },
  },
  {
    sku: "SC-4",
    name: "Hawkins Pressure Cooker Gasket 3L",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    brand: "Hawkins",
    capacity: "3 L",
    material: "Rubber",
    stock: { mode: "manual", level: "High" },
  },
  {
    sku: "SC-5",
    name: "Brass Gas Stove Burner Large",
    photo: 0,
    category: "Gas Stove",
    subcategory: "Burner",
    brand: "Butterfly",
    material: "Brass",
    stock: { mode: "counted", qty: 2, lowStockThreshold: 4 },
  },
  {
    sku: "SC-6",
    name: "Samsung Washing Machine Inlet Valve",
    photo: 2,
    category: "Washing Machine",
    subcategory: "Inlet Valve",
    brand: "Samsung",
    compatibleModels: ["WA65A4002", "WA70A4002"],
    stock: { mode: "manual", level: "Medium" },
  },
];

describe("Phase 06.5 — Final Search & Filter QA Regression Suite", () => {
  it("prevents substring cross-matching on electrical ratings (220V vs 1220V, 500W vs 1500W) and measurements (6mm vs 16mm)", () => {
    const engine = new ProductSearchEngine(RATING_PRODUCTS);

    assert.deepEqual(
      engine.search("220V").results.map((p) => p.sku),
      ["R-2", "R-1"],
    );
    assert.deepEqual(
      engine.search("500W").results.map((p) => p.sku),
      ["R-1"],
    );
    assert.deepEqual(
      engine.search("6mm").results.map((p) => p.sku),
      ["R-5"],
    );
    assert.deepEqual(
      engine.search("5L").results.map((p) => p.sku),
      ["R-7"],
    );
    assert.deepEqual(
      engine.search("1.5L").results.map((p) => p.sku),
      ["R-10"],
    );
    assert.deepEqual(
      engine.search("AP-1002").results.map((p) => p.sku),
      ["AP-1002"],
    );
  });

  it("passes all 5 Phase 06.5 combined Search + Filter shop scenarios (A–E)", () => {
    const filterEngine = new ProductFilterEngine(SHOP_SCENARIO_CATALOG);

    // Scenario A: Gasket + Pressure Cooker + Prestige + 5 L + Available
    const aFiltered = filterEngine.filter(
      createEmptyFilterState({
        categories: ["Pressure Cooker"],
        brands: ["Prestige"],
        capacities: ["5 L"],
        stockStatuses: ["available"],
      }),
    );
    assert.deepEqual(
      new ProductSearchEngine(aFiltered)
        .search("Gasket")
        .results.map((p) => p.sku),
      ["SC-1"],
    );

    // Scenario B: Burner + Gas Stove + Brass + Low Stock
    const bFiltered = filterEngine.filter(
      createEmptyFilterState({
        categories: ["Gas Stove"],
        materials: ["Brass"],
        stockStatuses: ["low_stock"],
      }),
    );
    assert.deepEqual(
      new ProductSearchEngine(bFiltered)
        .search("Burner")
        .results.map((p) => p.sku),
      ["SC-5"],
    );

    // Scenario C: Valve + Washing Machine + Samsung
    const cFiltered = filterEngine.filter(
      createEmptyFilterState({
        categories: ["Washing Machine"],
        brands: ["Samsung"],
      }),
    );
    assert.deepEqual(
      new ProductSearchEngine(cFiltered)
        .search("Valve")
        .results.map((p) => p.sku),
      ["SC-6"],
    );

    // Scenario D: Fuzzy "Gaskit" + Pressure Cooker + 3 L (must exclude 5L SC-1/SC-3)
    const dFiltered = filterEngine.filter(
      createEmptyFilterState({
        categories: ["Pressure Cooker"],
        capacities: ["3 L"],
      }),
    );
    assert.deepEqual(
      new ProductSearchEngine(dFiltered)
        .search("Gaskit")
        .results.map((p) => p.sku),
      ["SC-4", "SC-2"],
    );

    // Scenario E: (Prestige OR Hawkins) AND (3 L OR 5 L)
    const eFiltered = filterEngine.filter(
      createEmptyFilterState({
        brands: ["Prestige", "Hawkins"],
        capacities: ["3 L", "5 L"],
      }),
    );
    assert.deepEqual(
      eFiltered.map((p) => p.sku),
      ["SC-1", "SC-2", "SC-3", "SC-4"],
    );
  });

  it("keeps Home Screen Low Stock Alerts 100% consistent with Inventory stock filter rules", () => {
    const filterEngine = new ProductFilterEngine(sampleInventoryProducts);
    const alertFilterRes = filterEngine.filter(
      createEmptyFilterState({ stockStatuses: ["low_stock", "out_of_stock"] }),
    );
    const alertSkusFromFilter = new Set(alertFilterRes.map((p) => p.sku));

    const alertSkusFromHome = new Set(
      sampleInventoryProducts
        .filter((p) => !p.archived && evaluateProductStock(p) !== null)
        .map((p) => p.sku),
    );

    assert.deepEqual(alertSkusFromFilter, alertSkusFromHome);
    assert.equal(alertSkusFromFilter.size, 8);
  });
});
