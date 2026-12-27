import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateStressTestProducts } from "../src/inventory/devLargeDataset.ts";
import {
  damerauLevenshteinDistance,
  isProtectedSearchToken,
  ProductSearchEngine,
} from "../src/inventory/fuzzyProductSearch.ts";
import type { SearchableProduct } from "../src/inventory/productSearch.ts";
import {
  addRecentSearchEntry,
  MAX_RECENT_SEARCHES,
  removeRecentSearchEntry,
  sanitizeRecentSearches,
} from "../src/inventory/recentSearches.ts";

const CATALOG: readonly SearchableProduct[] = [
  {
    sku: "AP-1001",
    name: "Brass Gas Stove Burner – Large",
    category: "Gas Stove",
  },
  {
    sku: "AP-1002",
    name: "Prestige Pressure Cooker Gasket 5 Litre",
    category: "Pressure Cooker",
    brand: "Prestige",
  },
  {
    sku: "AP-1003",
    name: "Prestige Pressure Cooker Gasket 3 Litre",
    category: "Pressure Cooker",
    brand: "Prestige",
  },
  {
    sku: "AP-1004",
    name: "Refrigerator Compressor",
    category: "Refrigerator",
  },
  {
    sku: "AP-1005",
    name: "Washing Machine Inlet Valve",
    category: "Washing Machine",
  },
  {
    sku: "AP-1006",
    name: "Pressure Cooker Gasket 15 Litre",
    category: "Pressure Cooker",
  },
  {
    sku: "AP-1007",
    name: "Refrigerator Thermostat",
    category: "Refrigerator",
  },
  {
    sku: "AP-1008",
    name: "Pressure Cooker Gasket 1.5 Litre",
    category: "Pressure Cooker",
  },
  {
    sku: "AP-1009",
    name: "Mixer Motor 500W 220V",
    category: "Others",
  },
  {
    sku: "AP-1010",
    name: "Mixer Motor 550W 110V",
    category: "Others",
  },
  {
    sku: "AP-1011",
    name: "Cooker Gaskit Sample Direct",
    category: "Pressure Cooker",
  },
];

describe("Phase 06.2 — Intelligent Product Search (Unit)", () => {
  const engine = new ProductSearchEngine(CATALOG);

  it("handles missing, extra, substituted, and transposed letters via Damerau-Levenshtein", () => {
    assert.equal(damerauLevenshteinDistance("gaskt", "gasket", 2), 1);
    assert.equal(damerauLevenshteinDistance("gaskett", "gasket", 2), 1);
    assert.equal(damerauLevenshteinDistance("gaskit", "gasket", 2), 1);
    assert.equal(damerauLevenshteinDistance("gakset", "gasket", 2), 1);
    assert.equal(damerauLevenshteinDistance("burnar", "burner", 2), 1);
  });

  it("protects numbers, measurements, ratings, SKUs, model numbers, and short tokens", () => {
    for (const token of [
      "a",
      "ab",
      "abc",
      "5",
      "5l",
      "1.5l",
      "220v",
      "110v",
      "500w",
      "550w",
      "ap1002",
      "r600a",
      "xyzabc123",
    ]) {
      assert.equal(
        isProtectedSearchToken(token),
        true,
        `Expected '${token}' to be protected`,
      );
    }

    assert.equal(isProtectedSearchToken("gaskit"), false);
    assert.equal(isProtectedSearchToken("burnar"), false);
    assert.equal(isProtectedSearchToken("cuker"), false);
  });

  it("matches all required common spelling mistakes accurately", () => {
    const cleanEngine = new ProductSearchEngine(
      CATALOG.filter((p) => p.sku !== "AP-1011"),
    );

    const cases: ReadonlyArray<{
      query: string;
      expectedSku: string;
      expectedSuggestion?: string;
    }> = [
      { query: "Gaskit", expectedSku: "AP-1002", expectedSuggestion: "Gasket" },
      {
        query: "Gascket",
        expectedSku: "AP-1002",
        expectedSuggestion: "Gasket",
      },
      { query: "gaskt", expectedSku: "AP-1002", expectedSuggestion: "Gasket" },
      {
        query: "gaskett",
        expectedSku: "AP-1002",
        expectedSuggestion: "Gasket",
      },
      { query: "gakset", expectedSku: "AP-1002", expectedSuggestion: "Gasket" },
      { query: "Burnar", expectedSku: "AP-1001", expectedSuggestion: "Burner" },
      { query: "Cuker", expectedSku: "AP-1002", expectedSuggestion: "Cooker" },
      {
        query: "Presure",
        expectedSku: "AP-1002",
        expectedSuggestion: "Pressure",
      },
      {
        query: "Refrigator",
        expectedSku: "AP-1004",
        expectedSuggestion: "Refrigerator",
      },
      {
        query: "Compresor",
        expectedSku: "AP-1004",
        expectedSuggestion: "Compressor",
      },
      {
        query: "Thermostet",
        expectedSku: "AP-1007",
        expectedSuggestion: "Thermostat",
      },
      {
        query: "Prestege",
        expectedSku: "AP-1002",
        expectedSuggestion: "Prestige",
      },
      {
        query: "Washng Machin",
        expectedSku: "AP-1005",
      },
    ];

    for (const c of cases) {
      const res = cleanEngine.search(c.query);
      assert.ok(
        res.results.some((p) => p.sku === c.expectedSku),
        `Query "${c.query}" should include ${c.expectedSku}, got [${res.results.map((p) => p.sku).join(", ")}]`,
      );
      assert.equal(
        res.matchMode,
        "fuzzy",
        `Query "${c.query}" expected fuzzy mode, got ${res.matchMode}`,
      );
      if (c.expectedSuggestion) {
        assert.equal(
          res.suggestion?.suggestedQuery,
          c.expectedSuggestion,
          `Query "${c.query}" suggestion mismatch`,
        );
      }
    }
  });

  it("supports multi-keyword fuzzy search in any order with exact numeric constraints", () => {
    const cleanEngine = new ProductSearchEngine(
      CATALOG.filter((p) => p.sku !== "AP-1011"),
    );

    for (const q of [
      "prestege gaskit",
      "cuker gasket",
      "presure cooker",
      "gaskit 5L",
      "5 litre gaskit",
      "prestige cuker gaskit",
    ]) {
      const res = cleanEngine.search(q);
      assert.ok(
        res.results.some((p) => p.sku === "AP-1002"),
        `Multi-word fuzzy query "${q}" should match AP-1002`,
      );
    }

    // "Gaskit 5L" MUST NOT include 3L or 15L or 1.5L
    const gaskit5 = cleanEngine.search("Gaskit 5L");
    assert.deepEqual(
      gaskit5.results.map((p) => p.sku),
      ["AP-1002"],
    );
    assert.equal(gaskit5.suggestion?.suggestedQuery, "Gasket 5L");
  });

  it("never fuzzy-corrects capacities, voltages, wattages, or SKUs", () => {
    assert.deepEqual(
      engine.search("5L").results.map((p) => p.sku),
      ["AP-1002"],
    );
    assert.deepEqual(
      engine.search("1.5L").results.map((p) => p.sku),
      ["AP-1008"],
    );
    assert.deepEqual(
      engine.search("220V").results.map((p) => p.sku),
      ["AP-1009"],
    );
    assert.deepEqual(
      engine.search("500W").results.map((p) => p.sku),
      ["AP-1009"],
    );
    assert.deepEqual(
      engine.search("AP-1002").results.map((p) => p.sku),
      ["AP-1002"],
    );
    assert.equal(engine.search("xyzabc123").results.length, 0);
    assert.equal(engine.search("xyzabc123").matchMode, "none");
  });

  it("keeps direct matches strictly above fuzzy matches and hides suggestions on strong direct hits", () => {
    const cleanEngine = new ProductSearchEngine(
      CATALOG.filter((p) => p.sku !== "AP-1011"),
    );
    // "gasket" on clean catalog has strong direct matches -> no suggestion, no fuzzy notice
    const directGasket = cleanEngine.search("gasket");
    assert.equal(directGasket.hasStrongDirectMatch, true);
    assert.equal(directGasket.suggestion, null);
    assert.equal(directGasket.matchMode, "direct");

    // "gaskit" matches AP-1011 directly AND AP-1002/1003/1006/1008 fuzzily;
    // direct AP-1011 MUST rank strictly above every fuzzy match.
    const mixed = engine.search("gaskit");
    assert.equal(mixed.matchMode, "mixed");
    assert.equal(mixed.rankedResults[0]?.product.sku, "AP-1011");
    assert.ok((mixed.rankedResults[0]?.tier ?? 99) <= 4);
    assert.equal(mixed.suggestion, null);
    assert.ok(
      mixed.rankedResults.slice(1).every((r) => r.tier === 7),
      "All trailing results should be fuzzy tier 7",
    );
  });

  it("deduplicates, moves repeats to top, caps at 10, and removes recent searches cleanly", () => {
    let list: string[] = [];
    list = addRecentSearchEntry(list, "Gasket 5L");
    list = addRecentSearchEntry(list, "Burner");
    list = addRecentSearchEntry(list, "  gasket   5l  ");
    assert.deepEqual(list, ["gasket 5l", "Burner"]);

    for (let i = 1; i <= 12; i++) {
      list = addRecentSearchEntry(list, `Query ${i}`);
    }
    assert.equal(list.length, MAX_RECENT_SEARCHES);
    assert.equal(list[0], "Query 12");

    const removed = removeRecentSearchEntry(list, "query 12");
    assert.equal(removed.length, MAX_RECENT_SEARCHES - 1);
    assert.equal(removed[0], "Query 11");

    assert.deepEqual(sanitizeRecentSearches(["", 123, null, "  Valve  "]), [
      "Valve",
    ]);
  });

  it("indexes and fuzzy-searches 100 / 500 / 1,000 / 5,000 products quickly", () => {
    for (const count of [100, 500, 1000, 5000]) {
      const dataset = generateStressTestProducts(count);
      const t0 = performance.now();
      const stressEngine = new ProductSearchEngine(dataset);
      const indexMs = performance.now() - t0;

      const t1 = performance.now();
      const res = stressEngine.search("gaskit 5L");
      const searchMs = performance.now() - t1;

      assert.ok(
        indexMs < 1500,
        `Index time too high for ${count}: ${indexMs.toFixed(1)}ms`,
      );
      assert.ok(
        searchMs < 200,
        `Fuzzy search time too high for ${count}: ${searchMs.toFixed(1)}ms`,
      );
      assert.ok(
        Array.isArray(res.results),
        `Expected array result for ${count}`,
      );
    }
  });
});
