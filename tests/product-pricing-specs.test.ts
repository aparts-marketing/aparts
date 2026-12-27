import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildProductSearchIndex,
  rankSearchResults,
} from "../src/inventory/productSearch.ts";
import {
  buildFilterableSpecificationsPayload,
  createEmptySpecificationsState,
  deduplicateOptionLabels,
  DEFAULT_ATTRIBUTE_DEFINITIONS,
  getFieldsForCategory,
  getIncompatiblePopulatedFields,
  hasSpecificationChanges,
  normalizeCompatibleModelKey,
  pruneIncompatibleAttributes,
  validateMeasurementValue,
} from "../src/products/CategoryAttributeConfig.ts";
import {
  getBelowCostWarnings,
  getCollapsedPricingSummary,
  hasPricingChanges,
  MAX_PRICE_PAISE,
  parseOptionalPriceToPaise,
} from "../src/products/productPricing.ts";

describe("Phase 07.4 — Optional product pricing (integer paise)", () => {
  it("keeps empty or whitespace-only prices as null (never 0)", () => {
    assert.deepEqual(parseOptionalPriceToPaise(""), {
      status: "empty",
      paise: null,
    });
    assert.deepEqual(parseOptionalPriceToPaise("   "), {
      status: "empty",
      paise: null,
    });
  });

  it("supports zero as a valid explicit value", () => {
    assert.deepEqual(parseOptionalPriceToPaise("0"), {
      status: "valid",
      paise: 0,
    });
    assert.deepEqual(parseOptionalPriceToPaise("0.00"), {
      status: "valid",
      paise: 0,
    });
  });

  it("converts valid monetary values to exact integer INR paise without float drift", () => {
    assert.equal(parseOptionalPriceToPaise("25").paise, 2500);
    assert.equal(parseOptionalPriceToPaise("100").paise, 10000);
    assert.equal(parseOptionalPriceToPaise("125.50").paise, 12550);
    assert.equal(parseOptionalPriceToPaise("19.99").paise, 1999);
    assert.equal(parseOptionalPriceToPaise("0.75").paise, 75);
    assert.equal(parseOptionalPriceToPaise("12500.25").paise, 1250025);
    assert.equal(
      parseOptionalPriceToPaise("99999999.99").paise,
      MAX_PRICE_PAISE,
    );
  });

  it("rejects negative, >2 decimals, currency symbols, invalid text, and overflow", () => {
    for (const bad of [
      "-100",
      "-25.50",
      "12.345",
      "abc",
      "1.2.3",
      "₹100",
      "1e5",
      "100000000",
      "999999999.99",
    ]) {
      const parsed = parseOptionalPriceToPaise(bad);
      assert.equal(parsed.status, "invalid", `Expected "${bad}" to be invalid`);
      assert.equal(parsed.paise, null);
      assert.ok(parsed.error);
    }
  });

  it("shows non-blocking below-cost warnings only for owner when purchase price is known", () => {
    const belowBoth = getBelowCostWarnings(
      { purchasePaise: 15000, wholesalePaise: 12000, retailPaise: 14000 },
      "owner",
    );
    assert.equal(
      belowBoth.wholesale,
      "Wholesale price is below the purchase price.",
    );
    assert.equal(belowBoth.retail, "Retail price is below the purchase price.");

    // Equal to cost is NOT below cost
    assert.deepEqual(
      getBelowCostWarnings(
        { purchasePaise: 15000, wholesalePaise: 15000, retailPaise: 15000 },
        "owner",
      ),
      {},
    );

    // Unknown purchase cost -> no warnings
    assert.deepEqual(
      getBelowCostWarnings(
        { purchasePaise: null, wholesalePaise: 5000, retailPaise: 6000 },
        "owner",
      ),
      {},
    );

    // Non-owner / Admin -> NEVER expose cost-based warning
    assert.deepEqual(
      getBelowCostWarnings(
        { purchasePaise: 15000, wholesalePaise: 5000, retailPaise: 6000 },
        "admin",
      ),
      {},
    );
  });

  it("builds collapsed pricing summary respecting price visibility and hiding purchase cost", () => {
    const unset = getCollapsedPricingSummary(
      { wholesalePaise: null, retailPaise: null },
      "both",
    );
    assert.equal(unset, "Prices not set");

    const both = getCollapsedPricingSummary(
      { wholesalePaise: 12000, retailPaise: 15000 },
      "both",
    );
    assert.match(both, /Retail/);
    assert.match(both, /Wholesale/);

    const retailOnly = getCollapsedPricingSummary(
      { wholesalePaise: 12000, retailPaise: 15000 },
      "retail",
    );
    assert.match(retailOnly, /Retail/);
    assert.doesNotMatch(retailOnly, /Wholesale/);

    const wholesaleOnly = getCollapsedPricingSummary(
      { wholesalePaise: 12000, retailPaise: 15000 },
      "wholesale",
    );
    assert.match(wholesaleOnly, /Wholesale/);
    assert.doesNotMatch(wholesaleOnly, /Retail/);

    const hidden = getCollapsedPricingSummary(
      { wholesalePaise: 12000, retailPaise: 15000 },
      "hidden",
    );
    assert.equal(hidden, "Prices hidden");

    assert.equal(
      hasPricingChanges(
        { purchasePrice: "", wholesalePrice: "", retailPrice: "" },
        { purchasePrice: "", wholesalePrice: "", retailPrice: "" },
      ),
      false,
    );
    assert.equal(
      hasPricingChanges(
        { purchasePrice: "100", wholesalePrice: "", retailPrice: "" },
        { purchasePrice: "", wholesalePrice: "", retailPrice: "" },
      ),
      true,
    );
  });
});

describe("Phase 07.4 — Dynamic specifications, measurements & compatible models", () => {
  it("loads distinct data-driven fields per category and excludes archived definitions", () => {
    const cookerFields = getFieldsForCategory("pressure-cooker", null).map(
      (f) => f.id,
    );
    assert.ok(cookerFields.includes("capacity"));
    assert.ok(cookerFields.includes("material"));
    assert.ok(cookerFields.includes("diameter"));
    assert.ok(!cookerFields.includes("refrigerantType"));

    const wmFields = getFieldsForCategory("washing-machine", null).map(
      (f) => f.id,
    );
    assert.ok(wmFields.includes("machineLoadType"));
    assert.ok(wmFields.includes("machineAutomation"));
    assert.ok(wmFields.includes("voltage"));
    assert.ok(wmFields.includes("wattage"));
    assert.ok(!wmFields.includes("burnerSize"));

    // Archived definitions must not render
    const withArchived = [
      ...DEFAULT_ATTRIBUTE_DEFINITIONS,
      {
        id: "legacyField",
        label: "Legacy Field",
        type: "text" as const,
        displayOrder: 99,
        archived: true,
      },
    ];
    assert.ok(
      !getFieldsForCategory("pressure-cooker", null, withArchived).some(
        (f) => f.id === "legacyField",
      ),
    );
  });

  it("validates decimals and fractional measurements without allowing negatives or zero denom", () => {
    assert.equal(validateMeasurementValue(""), undefined);
    assert.equal(validateMeasurementValue("1.5"), undefined);
    assert.equal(validateMeasurementValue("6.5"), undefined);
    assert.equal(
      validateMeasurementValue("1/2", { allowFractions: true }),
      undefined,
    );
    assert.equal(
      validateMeasurementValue("3/4", { allowFractions: true }),
      undefined,
    );
    assert.equal(
      validateMeasurementValue("1/4", { allowFractions: true }),
      undefined,
    );

    assert.ok(validateMeasurementValue("-5"));
    assert.ok(validateMeasurementValue("0"));
    assert.ok(validateMeasurementValue("1/0", { allowFractions: true }));
    assert.ok(validateMeasurementValue("1/2", { allowFractions: false }));
    assert.ok(validateMeasurementValue("abc"));
  });

  it("deduplicates brands/materials case- and whitespace-insensitively", () => {
    assert.deepEqual(
      deduplicateOptionLabels([
        "Prestige",
        " prestige ",
        "PRESTIGE",
        "Hawkins",
      ]),
      ["Prestige", "Hawkins"],
    );
  });

  it("normalizes compatible model keys to prevent duplicate brand+model pairs", () => {
    assert.equal(
      normalizeCompatibleModelKey("Samsung", "SAMPLE-WM-100"),
      normalizeCompatibleModelKey("  samsung ", "sample-wm-100"),
    );
    assert.notEqual(
      normalizeCompatibleModelKey("Samsung", "SAMPLE-WM-100"),
      normalizeCompatibleModelKey("Samsung", "SAMPLE-WM-200"),
    );
  });

  it("detects and prunes incompatible populated fields while preserving shared fields", () => {
    const specs = createEmptySpecificationsState();
    specs.brand = "Prestige";
    specs.modelNumber = "DC62-00233D";
    specs.capacity = { value: "5", unit: "L" };
    specs.material = "Rubber";
    specs.customAttributes = {
      diameter: { value: "220", unit: "mm" },
      threadSize: "1/2 inch BSP",
    };
    specs.compatibleModels = [
      { id: "c1", brand: "Prestige", modelNumber: "SAMPLE-PC-100" },
    ];

    // Switching Pressure Cooker -> Gas Stove keeps material, diameter, threadSize; drops capacity
    const affected = getIncompatiblePopulatedFields(specs, "gas-stove", null);
    assert.deepEqual(
      affected.map((f) => f.id),
      ["capacity"],
    );

    const pruned = pruneIncompatibleAttributes(specs, "gas-stove", null);
    assert.equal(pruned.brand, "Prestige");
    assert.equal(pruned.modelNumber, "DC62-00233D");
    assert.equal(pruned.compatibleModels.length, 1);
    assert.equal(pruned.material, "Rubber");
    assert.equal(pruned.capacity.value, "");
    assert.ok(pruned.customAttributes.diameter);
    assert.equal(pruned.customAttributes.threadSize, "1/2 inch BSP");
  });

  it("tracks dirty state across specification and compatible model edits", () => {
    const initial = createEmptySpecificationsState();
    const modified = createEmptySpecificationsState();
    assert.equal(hasSpecificationChanges(modified, initial), false);
    modified.compatibleModels = [
      { id: "m1", brand: "Samsung", modelNumber: "SAMPLE-WM-100" },
    ];
    assert.equal(hasSpecificationChanges(modified, initial), true);
  });

  it("projects specifications for ProductSearchEngine so one product matches once across multiple compatible models", () => {
    const specs = createEmptySpecificationsState();
    specs.brand = "Samsung";
    specs.modelNumber = "DC62-00233D";
    specs.capacity = { value: "6.5", unit: "kg" };
    specs.compatibleModels = [
      { id: "1", brand: "Samsung", modelNumber: "SAMPLE-WM-100" },
      { id: "2", brand: "Samsung", modelNumber: "SAMPLE-WM-200" },
    ];
    specs.customAttributes = {
      voltage: { value: "220", unit: "V" },
      numberOfPins: "2",
    };

    const payload = buildFilterableSpecificationsPayload(specs);
    assert.equal(payload.brand, "Samsung");
    assert.equal(payload.modelNumber, "DC62-00233D");
    assert.equal(payload.capacity, "6.5 kg");
    assert.deepEqual(payload.compatibleModels, [
      "Samsung SAMPLE-WM-100",
      "Samsung SAMPLE-WM-200",
    ]);
    assert.deepEqual(payload.customAttributes, {
      voltage: "220 V",
      numberOfPins: "2",
    });

    // Verify ProductSearchEngine returns the single product once
    const index = buildProductSearchIndex([
      {
        sku: "AP-9999",
        name: "Inlet Valve Assembly",
        category: "Washing Machine",
        brand: payload.brand,
        modelNumber: payload.modelNumber,
        compatibleModels: payload.compatibleModels,
        capacity: payload.capacity,
      },
    ]);
    const hits = rankSearchResults(index, "SAMPLE-WM");
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.product.sku, "AP-9999");
  });
});
