import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateStressTestProducts } from "../src/inventory/devLargeDataset.ts";
import { ProductSearchEngine } from "../src/inventory/fuzzyProductSearch.ts";
import {
  buildActiveFilterChips,
  countActiveFilterGroups,
  createEmptyFilterState,
  formatFilterApplyLabel,
  ProductFilterEngine,
  pruneIncompatibleSubcategories,
  removeFilterChip,
  type FilterableProduct,
} from "../src/inventory/productFilterEngine.ts";

const RICH_CATALOG: readonly FilterableProduct[] = [
  {
    sku: "PC-1",
    name: "Prestige Pressure Cooker Gasket 5L",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    brand: "Prestige",
    capacity: "5 L",
    material: "Rubber",
    stock: { mode: "counted", qty: 2, lowStockThreshold: 5 }, // Available + Low Stock
  },
  {
    sku: "PC-2",
    name: "Hawkins Pressure Cooker Gasket 5 Litre",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    brand: "  prestige  ", // Intentional duplicate brand case/space check for dedup test
    capacity: "5L",
    material: "Silicone",
    stock: { mode: "counted", qty: 20, lowStockThreshold: 5 }, // Available only
  },
  {
    sku: "PC-3",
    name: "Hawkins Pressure Cooker Gasket 1.5L",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    brand: "Hawkins",
    capacity: "1.5 L",
    material: "Rubber",
    stock: { mode: "counted", qty: 0, lowStockThreshold: 3 }, // Out of Stock
  },
  {
    sku: "PC-4",
    name: "Pressure Cooker Gasket 15L",
    photo: 1,
    category: "Pressure Cooker",
    subcategory: "Gasket",
    capacity: "15 L",
    stock: { mode: "counted", qty: null, lowStockThreshold: 2 }, // Stock Not Set (no brand)
  },
  {
    sku: "WM-1",
    name: "Samsung Washing Machine Inlet Valve",
    photo: 2,
    category: "Washing Machine",
    subcategory: "Inlet Valve",
    brand: "Samsung",
    modelNumber: "IV-200",
    compatibleModels: ["WA65A4002", "WA70A4002", "WA80T4002"],
    capacity: "7 kg",
    customAttributes: {
      voltage: "220V",
      machineType: "Top Load",
    },
    stock: { mode: "manual", level: "Low" }, // Manual + Available + Low Stock
  },
  {
    sku: "GS-1",
    name: "Brass Gas Stove Burner Large",
    photo: 0,
    category: "Gas Stove",
    subcategory: "Burner",
    brand: "Butterfly",
    size: "Large",
    material: "Brass",
    customAttributes: {
      burnerType: "Triple Ring",
    },
    stock: { mode: "manual", level: "High" }, // Manual + Available
  },
  {
    sku: "RF-1",
    name: "Refrigerator Compressor",
    photo: 3,
    category: "Refrigerator",
    subcategory: "Compressor",
    brand: "LG",
    capacity: "190 L",
    customAttributes: {
      voltage: "220V",
      refrigerantType: "R600a",
    },
    stock: { mode: "counted", qty: -2, lowStockThreshold: 2 }, // Review Required
  },
  {
    sku: "GS-ARCH",
    name: "Archived Old Burner",
    photo: 0,
    category: "Archived Cat",
    subcategory: "Old Sub",
    brand: "GhostBrand",
    archived: true,
    stock: { mode: "counted", qty: 5, lowStockThreshold: 2 },
  },
];

describe("Phase 06.3 — ProductFilterEngine (Unit & Performance)", () => {
  const engine = new ProductFilterEngine(RICH_CATALOG);

  it("excludes archived products/categories and deduplicates brands by case & whitespace", () => {
    const opts = engine.extractOptions();
    assert.ok(!opts.categories.some((c) => c.value === "Archived Cat"));
    assert.ok(!opts.brands.some((b) => b.label === "GhostBrand"));
    const prestigeOpts = opts.brands.filter(
      (b) => b.label.toLowerCase() === "prestige",
    );
    assert.equal(prestigeOpts.length, 1);
    assert.equal(prestigeOpts[0]?.count, 2);
  });

  it("filters single/multiple categories and prunes incompatible subcategories", () => {
    const single = engine.filter(
      createEmptyFilterState({ categories: ["Pressure Cooker"] }),
    );
    assert.deepEqual(
      single.map((p) => p.sku),
      ["PC-1", "PC-2", "PC-3", "PC-4"],
    );

    const multi = engine.filter(
      createEmptyFilterState({ categories: ["Gas Stove", "Refrigerator"] }),
    );
    assert.deepEqual(
      multi.map((p) => p.sku),
      ["GS-1", "RF-1"],
    );

    const opts = engine.extractOptions();
    const pruned = pruneIncompatibleSubcategories(
      ["Gas Stove"],
      ["gasket", "burner"],
      opts.subcategoryCategories,
    );
    assert.deepEqual(pruned, ["burner"]);
  });

  it("matches compatible appliance models and normalizes capacities without confusing 5L vs 15L vs 1.5L", () => {
    const byCompat = engine.filter(
      createEmptyFilterState({ models: ["WA70A4002"] }),
    );
    assert.deepEqual(
      byCompat.map((p) => p.sku),
      ["WM-1"],
    );

    const byModelNum = engine.filter(
      createEmptyFilterState({ models: ["IV-200"] }),
    );
    assert.deepEqual(
      byModelNum.map((p) => p.sku),
      ["WM-1"],
    );

    const cap5 = engine.filter(
      createEmptyFilterState({ capacities: ["5 litre"] }),
    );
    assert.deepEqual(
      cap5.map((p) => p.sku),
      ["PC-1", "PC-2"],
    );

    const cap15 = engine.filter(
      createEmptyFilterState({ capacities: ["1.5 L"] }),
    );
    assert.deepEqual(
      cap15.map((p) => p.sku),
      ["PC-3"],
    );

    const cap150 = engine.filter(
      createEmptyFilterState({ capacities: ["15L"] }),
    );
    assert.deepEqual(
      cap150.map((p) => p.sku),
      ["PC-4"],
    );
  });

  it("supports dynamic custom attributes, size, material, and missing optional attributes safely", () => {
    const mat = engine.filter(
      createEmptyFilterState({ materials: ["Rubber", "Brass"] }),
    );
    assert.deepEqual(
      mat.map((p) => p.sku),
      ["PC-1", "PC-3", "GS-1"],
    );

    const byCustom = engine.filter(
      createEmptyFilterState({
        customAttributes: { voltage: ["220V"], machineType: ["Top Load"] },
      }),
    );
    assert.deepEqual(
      byCustom.map((p) => p.sku),
      ["WM-1"],
    );

    // Custom attributes scoped to Gas Stove should NOT list Refrigerant Type
    const gsOpts = engine.extractOptions([], ["Gas Stove"]);
    assert.deepEqual(
      gsOpts.customAttributes.map((g) => g.label),
      ["Burner Type"],
    );
  });

  it("handles overlapping Available/Low Stock, Out of Stock, Not Set, Review Required, and Manual levels", () => {
    const available = engine.filter(
      createEmptyFilterState({ stockStatuses: ["available"] }),
    );
    const lowStock = engine.filter(
      createEmptyFilterState({ stockStatuses: ["low_stock"] }),
    );
    assert.ok(available.some((p) => p.sku === "PC-1"));
    assert.ok(lowStock.some((p) => p.sku === "PC-1")); // overlap verified!
    assert.ok(lowStock.some((p) => p.sku === "WM-1")); // manual Low

    assert.deepEqual(
      engine
        .filter(createEmptyFilterState({ stockStatuses: ["out_of_stock"] }))
        .map((p) => p.sku),
      ["PC-3"],
    );
    assert.deepEqual(
      engine
        .filter(createEmptyFilterState({ stockStatuses: ["not_set"] }))
        .map((p) => p.sku),
      ["PC-4"],
    );
    assert.deepEqual(
      engine
        .filter(createEmptyFilterState({ stockStatuses: ["review_required"] }))
        .map((p) => p.sku),
      ["RF-1"],
    );

    const manualLow = engine.filter(
      createEmptyFilterState({
        trackingType: "manual",
        manualLevels: ["Low"],
      }),
    );
    assert.deepEqual(
      manualLow.map((p) => p.sku),
      ["WM-1"],
    );
  });

  it("combines OR within groups, AND across groups, and never lets fuzzy search override explicit filters", () => {
    const state = createEmptyFilterState({
      categories: ["Pressure Cooker"],
      brands: ["prestige", "hawkins"],
      capacities: ["5L"],
      stockStatuses: ["available"],
    });
    const filtered = engine.filter(state);
    assert.deepEqual(
      filtered.map((p) => p.sku),
      ["PC-1", "PC-2"],
    );

    // Fuzzy search "gaskit" run strictly on filtered set MUST NOT leak PC-3 (1.5L / out of stock)
    // Equal-ranked fuzzy matches sort stably by product name ("Hawkins..." before "Prestige...").
    const searchRes = new ProductSearchEngine(filtered).search("gaskit");
    assert.deepEqual(
      searchRes.results.map((p) => p.sku),
      ["PC-2", "PC-1"],
    );
  });

  it("counts active filter groups, builds removable chips, and formats apply CTA labels", () => {
    const state = createEmptyFilterState({
      categories: ["Pressure Cooker", "Gas Stove"],
      brands: ["prestige"],
      stockStatuses: ["available"],
      trackingType: "manual",
      manualLevels: ["Low"],
    });
    assert.equal(countActiveFilterGroups(state), 4);
    assert.equal(formatFilterApplyLabel(0), "Show 0 Products");
    assert.equal(formatFilterApplyLabel(1), "Show 1 Product");
    assert.equal(formatFilterApplyLabel(1280), "Show 1,280 Products");

    const opts = engine.extractOptions();
    const chips = buildActiveFilterChips(state, opts);
    assert.ok(chips.some((c) => c.label === "Prestige"));
    assert.ok(chips.some((c) => c.label === "Available"));
    assert.ok(chips.some((c) => c.label === "Manual: Low"));

    const brandChip = chips.find((c) => c.group === "brand")!;
    const afterRemove = removeFilterChip(state, brandChip);
    assert.equal(afterRemove.brands.length, 0);
    assert.equal(afterRemove.categories.length, 2);
  });

  it("filters 5,000 products quickly without rebuilding options per keystroke", () => {
    const large = generateStressTestProducts(5000);
    const t0 = performance.now();
    const largeEngine = new ProductFilterEngine(large);
    const opts = largeEngine.extractOptions();
    const buildMs = performance.now() - t0;

    const t1 = performance.now();
    const res = largeEngine.filter(
      createEmptyFilterState({
        categories: ["Pressure Cooker", "Gas Stove"],
        stockStatuses: ["available"],
        trackingType: "counted",
      }),
    );
    const filterMs = performance.now() - t1;

    assert.ok(opts.categories.length > 0);
    assert.ok(res.length > 0);
    assert.ok(
      buildMs < 500,
      `Filter engine build too slow for 5k: ${buildMs.toFixed(1)}ms`,
    );
    assert.ok(
      filterMs < 50,
      `Filter pass too slow for 5k: ${filterMs.toFixed(1)}ms`,
    );
  });
});
