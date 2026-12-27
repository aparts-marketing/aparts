import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateStressTestProducts } from "../src/inventory/devLargeDataset.ts";
import {
  buildProductSearchIndex,
  formatSearchResultCount,
  normalizeMeasurements,
  normalizeSearchText,
  normalizeSKU,
  rankSearchResults,
  type SearchableProduct,
} from "../src/inventory/productSearch.ts";

const SAMPLE_PRODUCTS: readonly SearchableProduct[] = [
  {
    sku: "AP-1002",
    name: "Prestige Pressure Cooker Gasket 5 Litre",
    category: "Pressure Cooker",
    brand: "Prestige",
    material: "Silicone",
  },
  {
    sku: "AP-1003",
    name: "Prestige Pressure Cooker Gasket 3 Litre",
    category: "Pressure Cooker",
    brand: "Prestige",
  },
  {
    sku: "AP-1004",
    name: "Brass Gas Stove Burner Large",
    category: "Gas Stove",
    material: "Brass",
  },
  {
    sku: "AP-1005",
    name: "Samsung Washing Machine Inlet Valve",
    category: "Washing Machine",
    brand: "Samsung",
    compatibleModels: ["WA65A4002", "WA70A4002"],
  },
  {
    sku: "AP-1006",
    name: "Pressure Cooker Gasket 15 Litre",
    category: "Pressure Cooker",
  },
  {
    sku: "AP-1007",
    name: "Electric Kettle Heating Coil 1.5L",
    category: "Others",
    capacity: "1.5 Litre",
  },
  {
    sku: "AP-1008",
    name: "Mixer Jar Coupler 0.5 kg",
    category: "Others",
    size: "4 inch 12 mm",
  },
];

const index = buildProductSearchIndex(SAMPLE_PRODUCTS);

function skusFor(query: string): string[] {
  return rankSearchResults(index, query).map((r) => r.product.sku);
}

describe("Phase 06.1 Smart Product Search engine", () => {
  it("normalizes text, SKUs, and measurement units without breaking decimals or identifiers", () => {
    assert.equal(
      normalizeSearchText("  Brass-Gas  Stove,  Burner! "),
      "brass gas stove burner",
    );
    assert.equal(
      normalizeSearchText('Pipe 1.5" 2.5 Litre'),
      "pipe 1.5 inch 2.5 litre",
    );
    assert.equal(normalizeSKU("AP-1002"), "ap1002");
    assert.equal(normalizeSKU("AP 1002"), "ap1002");
    assert.equal(normalizeSKU("ap_1002."), "ap1002");

    for (const variant of [
      "5L",
      "5 L",
      "5 litre",
      "5 litres",
      "5 liter",
      "5 liters",
      "5ltr",
      "5 ltr",
    ]) {
      assert.equal(
        normalizeMeasurements(normalizeSearchText(variant)),
        "5l",
        `variant=${variant}`,
      );
    }
    assert.equal(normalizeMeasurements(normalizeSearchText("1.5L")), "1.5l");
    assert.equal(
      normalizeMeasurements(normalizeSearchText("0.5 kilo")),
      "0.5kg",
    );
    assert.equal(
      normalizeMeasurements(normalizeSearchText("250 grams")),
      "250g",
    );
    assert.equal(
      normalizeMeasurements(normalizeSearchText("500 millilitres")),
      "500ml",
    );
    assert.equal(
      normalizeMeasurements(normalizeSearchText("12 millimetres")),
      "12mm",
    );
    assert.equal(normalizeMeasurements(normalizeSearchText("4 inches")), "4in");
    assert.equal(normalizeMeasurements(normalizeSearchText('4"')), "4in");
  });

  it("passes all Phase 06.1 sample search queries accurately", () => {
    // "gasket" returns A, B, E
    assert.deepEqual(skusFor("gasket").sort(), [
      "AP-1002",
      "AP-1003",
      "AP-1006",
    ]);
    // Case-insensitive equivalence
    assert.deepEqual(skusFor("GASKET"), skusFor("gasket"));
    assert.deepEqual(skusFor("GaSkEt"), skusFor("gasket"));

    // "prestige gasket" / reversed order returns A and B
    assert.deepEqual(skusFor("prestige gasket").sort(), ["AP-1002", "AP-1003"]);
    assert.deepEqual(skusFor("gasket prestige").sort(), ["AP-1002", "AP-1003"]);

    // "gasket 5L" & "5 litre cooker" & "pressure 5" return A ONLY (never 15L!)
    assert.deepEqual(skusFor("gasket 5L"), ["AP-1002"]);
    assert.deepEqual(skusFor("5 litre cooker"), ["AP-1002"]);
    assert.deepEqual(skusFor("pressure 5"), ["AP-1002"]);
    assert.deepEqual(skusFor("5 ltr gasket"), ["AP-1002"]);

    // Decimal measurement equivalence
    assert.deepEqual(skusFor("1.5 litre"), ["AP-1007"]);
    assert.deepEqual(skusFor("0.5 kilogram"), ["AP-1008"]);
    assert.deepEqual(skusFor("4 in 12 mm"), ["AP-1008"]);

    // Partial tokens in any order ("pres" matches both "Prestige" and "Pressure")
    assert.deepEqual(skusFor("gask pres").sort(), [
      "AP-1002",
      "AP-1003",
      "AP-1006",
    ]);
    assert.deepEqual(skusFor("cook gask").sort(), [
      "AP-1002",
      "AP-1003",
      "AP-1006",
    ]);

    // Multi-word attribute matching
    assert.deepEqual(skusFor("gas burner"), ["AP-1004"]);
    assert.deepEqual(skusFor("burner brass"), ["AP-1004"]);
    assert.deepEqual(skusFor("samsung valve"), ["AP-1005"]);

    // SKU matching (exact, hyphenless, spaced, numeric fragment)
    assert.equal(skusFor("AP-1002")[0], "AP-1002");
    assert.equal(skusFor("AP1002")[0], "AP-1002");
    assert.equal(skusFor("ap 1002")[0], "AP-1002");
    assert.equal(skusFor("1005")[0], "AP-1005");

    // Optional attribute matching (compatibleModels)
    assert.deepEqual(skusFor("WA65A4002"), ["AP-1005"]);

    // No match
    assert.deepEqual(skusFor("unknownproduct"), []);
  });

  it("enforces exact 6-tier priority ranking and never duplicates results", () => {
    const rankProducts: SearchableProduct[] = [
      { sku: "R-6", name: "Generic Part", compatibleModels: ["valve"] }, // Tier 6 (attr only)
      { sku: "R-5", name: "Mini ValveBody" }, // Tier 5 (partial token "valve" in "valvebody")
      { sku: "R-4", name: "Washing Machine Valve" }, // Tier 4 (complete keyword match)
      { sku: "R-3", name: "Valve Inlet Assembly" }, // Tier 3 (name starts with)
      { sku: "R-2", name: "Valve" }, // Tier 2 (exact name)
      { sku: "VALVE", name: "Unrelated Item" }, // Tier 1 (exact SKU)
    ];
    const rankIndex = buildProductSearchIndex(rankProducts);
    const ranked = rankSearchResults(rankIndex, "valve");

    assert.deepEqual(
      ranked.map((r) => ({ sku: r.product.sku, tier: r.tier })),
      [
        { sku: "VALVE", tier: 1 },
        { sku: "R-2", tier: 2 },
        { sku: "R-3", tier: 3 },
        { sku: "R-4", tier: 4 },
        { sku: "R-5", tier: 5 },
        { sku: "R-6", tier: 6 },
      ],
    );

    // Format count labels with en-IN grouping
    assert.equal(formatSearchResultCount(1), "1 product found");
    assert.equal(formatSearchResultCount(8), "8 products found");
    assert.equal(formatSearchResultCount(125), "125 products found");
    assert.equal(formatSearchResultCount(1250), "1,250 products found");
  });

  it("handles 100, 500, 1,000, and 5,000 product search index queries cleanly", () => {
    for (const count of [100, 500, 1000, 5000]) {
      const items = generateStressTestProducts(count);
      const largeIndex = buildProductSearchIndex(items);
      const skuTarget = `PERF-${String(count).padStart(5, "0")}`;
      const skuHits = rankSearchResults(largeIndex, skuTarget.replace("-", ""));
      assert.equal(skuHits[0]?.product.sku, skuTarget);
      assert.equal(skuHits[0]?.tier, 1);

      const kwHits = rankSearchResults(largeIndex, "gasket 5L");
      assert.ok(kwHits.length > 0);
      assert.ok(
        kwHits.every(
          (h) =>
            !/\b15l\b/i.test(
              normalizeMeasurements(normalizeSearchText(h.product.name)),
            ),
        ),
      );
    }
  });
});
