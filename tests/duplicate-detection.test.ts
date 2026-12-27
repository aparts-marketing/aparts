import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DuplicateProductDetector,
  EXACT_DUPLICATE_MESSAGES,
  normalizeProductNameKey,
  type ProductDuplicateCandidate,
} from "../src/products/DuplicateProductDetector.ts";
import { validateProductNameAuthoritative } from "../src/products/ProductNameValidator.ts";
import { SimilarProductEngine } from "../src/products/SimilarProductEngine.ts";

const SAMPLE_CATALOG: readonly ProductDuplicateCandidate[] = [
  {
    sku: "AP-1001",
    name: "Prestige Cooker Gasket 3L",
    category: "Pressure Cooker",
    brand: "Prestige",
  },
  {
    sku: "AP-1002",
    name: "Prestige Cooker Gasket 5L",
    category: "Pressure Cooker",
    brand: "Prestige",
  },
  {
    sku: "AP-1003",
    name: "Prestige Cooker Gasket 7.5L",
    category: "Pressure Cooker",
    brand: "Prestige",
  },
  {
    sku: "AP-1004",
    name: "Hawkins Cooker Gasket 5L",
    category: "Pressure Cooker",
    brand: "Hawkins",
  },
  {
    sku: "AP-1005",
    name: "Washing Machine Motor 220V",
    category: "Washing Machine",
  },
  {
    sku: "AP-1006",
    name: "Mixer Grinder Motor 500W",
    category: "Others",
  },
  {
    sku: "AP-1007",
    name: "Pipe Connector 1/2 inch",
    category: "Others",
  },
  {
    sku: "AP-1008",
    name: "Brass Bolt 6mm",
    category: "Others",
  },
  {
    sku: "AP-1009",
    name: "Samsung Valve DC-62",
    category: "Washing Machine",
    brand: "Samsung",
  },
  {
    sku: "AP-1010",
    name: "Pulsator Plate",
    category: "Washing Machine",
    archived: true,
  },
  {
    sku: "TEMP-LOCAL-1",
    name: "Gas Lighter Steel",
    category: "Gas Stove",
    unsynced: true,
  },
];

describe("Phase 07.3 — Exact Duplicate Detection & Normalization", () => {
  it("catches capitalization, leading/trailing spaces, repeated spaces, and Unicode normalization", () => {
    const detector = new DuplicateProductDetector(SAMPLE_CATALOG);
    const variants = [
      "Prestige Cooker Gasket 5L",
      "PRESTIGE COOKER GASKET 5L",
      "prestige cooker gasket 5l",
      "  Prestige Cooker Gasket 5L  ",
      "Prestige   Cooker   Gasket   5L",
      "Prestige Cooker Gasket 5 L",
      "Prestige Cooker Gasket 5 litre",
      "Ｐrestige Cooker Gasket 5L", // fullwidth Unicode P
    ];

    for (const input of variants) {
      const match = detector.findExactDuplicate(input);
      assert.ok(match, `expected duplicate for "${input}"`);
      assert.equal(match.product.sku, "AP-1002");
      assert.equal(match.isArchived, false);
      assert.equal(match.message, EXACT_DUPLICATE_MESSAGES.active);
    }
  });

  it("keeps distinct technical variants strictly separate (never merges as duplicates)", () => {
    const detector = new DuplicateProductDetector(SAMPLE_CATALOG);
    const distinctInputs = [
      "Prestige Cooker Gasket 15L",
      "Prestige Cooker Gasket 1.5L",
      "Washing Machine Motor 110V",
      "Mixer Grinder Motor 550W",
      "Pipe Connector 3/4 inch",
      "Brass Bolt 16mm",
      "Samsung Valve DC-63",
    ];

    for (const input of distinctInputs) {
      assert.equal(
        detector.findExactDuplicate(input),
        null,
        `must NOT treat "${input}" as exact duplicate`,
      );
    }

    assert.notEqual(
      normalizeProductNameKey("5L"),
      normalizeProductNameKey("15L"),
    );
    assert.notEqual(
      normalizeProductNameKey("1.5L"),
      normalizeProductNameKey("15L"),
    );
    assert.notEqual(
      normalizeProductNameKey("1/2 inch"),
      normalizeProductNameKey("3/4 inch"),
    );
  });

  it("blocks archived product duplicates and includes locally unsynced records", () => {
    const detector = new DuplicateProductDetector(SAMPLE_CATALOG);
    const archivedMatch = detector.findExactDuplicate("pulsator plate");
    assert.ok(archivedMatch);
    assert.equal(archivedMatch.isArchived, true);
    assert.equal(archivedMatch.product.sku, "AP-1010");
    assert.equal(archivedMatch.message, EXACT_DUPLICATE_MESSAGES.archived);

    const unsyncedMatch = detector.findExactDuplicate("  gas lighter steel ");
    assert.ok(unsyncedMatch);
    assert.equal(unsyncedMatch.product.sku, "TEMP-LOCAL-1");
  });

  it("excludes self cleanly in Edit Product mode and validates authoritatively", () => {
    // Keeping own name while editing AP-1002 -> valid!
    const ownValid = validateProductNameAuthoritative(
      "Prestige Cooker Gasket 5L",
      SAMPLE_CATALOG,
      { excludeSku: "AP-1002" },
    );
    assert.equal(ownValid.valid, true);
    assert.equal(ownValid.exactDuplicate, null);

    // Renaming AP-1002 to AP-1001's name -> blocked!
    const collision = validateProductNameAuthoritative(
      "prestige cooker gasket 3l",
      SAMPLE_CATALOG,
      { excludeSku: "AP-1002" },
    );
    assert.equal(collision.valid, false);
    assert.equal(collision.exactDuplicate?.product.sku, "AP-1001");

    // Empty name -> blocked!
    const empty = validateProductNameAuthoritative("   ", SAMPLE_CATALOG);
    assert.equal(empty.valid, false);
    assert.equal(empty.error, "Product name is required.");
  });
});

describe("Phase 07.3 — Similar Product Engine", () => {
  it("detects spelling mistakes, reordered keywords, partial names, and capacity/brand variants", () => {
    const engine = new SimilarProductEngine(SAMPLE_CATALOG);

    // Spelling mistake ranks exact capacity match AP-1002 FIRST
    const typoMatches = engine.findSimilar("Prestige Cooker Gaskit 5L");
    assert.ok(typoMatches.length >= 1);
    assert.equal(typoMatches[0]?.product.sku, "AP-1002");

    // Partial name shows all related cooker gaskets
    const partialMatches = engine.findSimilar("Prestige Cooker Gasket");
    assert.ok(partialMatches.length >= 4);
    assert.ok(partialMatches.some((m) => m.product.sku === "AP-1001"));
    assert.ok(partialMatches.some((m) => m.product.sku === "AP-1002"));
    assert.ok(partialMatches.some((m) => m.product.sku === "AP-1003"));
    assert.ok(partialMatches.some((m) => m.product.sku === "AP-1004"));

    // Different keyword order
    const reordered = engine.findSimilar("Gasket Cooker Prestige 5L");
    assert.ok(reordered.some((m) => m.product.sku === "AP-1002"));

    // Different technical variant (5L vs 15L, 110V vs 220V) suggested as variant warning
    const variant15 = engine.findSimilar("Prestige Cooker Gasket 15L");
    assert.ok(variant15.some((m) => m.product.sku === "AP-1002"));
    assert.equal(variant15[0]?.reason, "variant");

    const variant110 = engine.findSimilar("Washing Machine Motor 110V");
    assert.ok(variant110.some((m) => m.product.sku === "AP-1005"));
    assert.equal(variant110[0]?.reason, "variant");

    // Excludes exact duplicate SKU & current edit SKU
    const excluded = engine.findSimilar("Prestige Cooker Gasket 5L", {
      exactDuplicateSku: "AP-1002",
    });
    assert.ok(!excluded.some((m) => m.product.sku === "AP-1002"));
  });

  it("avoids noisy unrelated suggestions for short or unrelated queries", () => {
    const engine = new SimilarProductEngine(SAMPLE_CATALOG);
    assert.deepEqual(engine.findSimilar("a"), []);
    assert.deepEqual(engine.findSimilar("5L"), []);
    assert.deepEqual(engine.findSimilar("Zirconium Flux Capacitor"), []);
  });
});

describe("Phase 07.3 — Large catalog performance (5,000 products)", () => {
  it("indexes and queries 5,000 fictional products quickly without scanning blobs", () => {
    const large: ProductDuplicateCandidate[] = [];
    const types = ["Gasket", "Valve", "Burner", "Motor", "Thermostat", "Hose"];
    const brands = ["Prestige", "Hawkins", "Samsung", "LG", "Whirlpool"];
    for (let i = 0; i < 5000; i++) {
      large.push({
        sku: `PERF-${10000 + i}`,
        name: `${brands[i % brands.length]} ${types[i % types.length]} Part ${i}`,
        brand: brands[i % brands.length],
        archived: i % 25 === 0,
      });
    }

    const t0 = performance.now();
    const detector = new DuplicateProductDetector(large);
    const engine = new SimilarProductEngine(large);
    const indexMs = performance.now() - t0;

    const t1 = performance.now();
    const exact = detector.findExactDuplicate("prestige gasket part 240");
    const exactMs = performance.now() - t1;

    const t2 = performance.now();
    const similar = engine.findSimilar("Prestige Gaskit Part 240");
    const similarMs = performance.now() - t2;

    assert.ok(exact);
    assert.ok(similar.length > 0);
    console.log(
      `[PERF 5000] index=${indexMs.toFixed(1)}ms exact=${exactMs.toFixed(3)}ms similar=${similarMs.toFixed(1)}ms matches=${similar.length}`,
    );
    assert.ok(exactMs < 10, `exact check should be fast, got ${exactMs}ms`);
    assert.ok(
      similarMs < 250,
      `similar check should stay responsive, got ${similarMs}ms`,
    );
  });
});
