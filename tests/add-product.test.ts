import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleInventoryProducts } from "../src/inventory/inventoryData.ts";
import {
  buildDefaultCategoryCatalog,
  deduplicateCategories,
  deduplicateSubcategories,
  defaultCategoryCatalog,
  filterSelectableItems,
  getSelectableCategories,
  getSelectableSubcategories,
  isValidCategorySubcategoryPair,
} from "../src/products/categoryData.ts";
import {
  createEmptyProductFormValues,
  hasMeaningfulFormChanges,
  validateProductForm,
  validateProductName,
} from "../src/products/productFormTypes.ts";
import {
  allocateNextSku,
  computeNextAvailableSku,
  formatSku,
  isSkuInUse,
  parseSkuNumber,
  SKU_ASSIGNED_ON_SAVE_LABEL,
} from "../src/products/skuGenerator.ts";

describe("Phase 07.1 — Product name & mandatory validation", () => {
  it("rejects empty and whitespace-only product names", () => {
    assert.equal(validateProductName(""), "Product name is required.");
    assert.equal(validateProductName("   "), "Product name is required.");
    assert.equal(validateProductName("\t\n "), "Product name is required.");
  });

  it("accepts model numbers, Unicode characters, and technical symbols", () => {
    const validNames = [
      "Prestige Cooker Gasket 5L",
      "Gas Burner – Brass",
      "Washing Machine Motor 220V",
      "Pipe Connector 1/2 inch",
      "Pressure Cooker Handle (3L)",
      "Samsung Valve DC-62",
      "Thermostat 1.5°C / 220V–240V",
      "പ്രഷർ കുക്കർ ഗാസ്കറ്റ് 5L",
    ];
    for (const name of validNames) {
      assert.equal(
        validateProductName(name),
        undefined,
        `should accept: ${name}`,
      );
    }
  });

  it("requires both product name and at least one valid photo to save", () => {
    const empty = createEmptyProductFormValues();
    const emptyErrors = validateProductForm(empty);
    assert.equal(emptyErrors.name, "Product name is required.");
    assert.ok(emptyErrors.photos);

    const nameOnly = { ...empty, name: "Prestige Pressure Cooker Gasket 5L" };
    const nameOnlyErrors = validateProductForm(nameOnly);
    assert.equal(nameOnlyErrors.name, undefined);
    assert.ok(nameOnlyErrors.photos);

    const errorPhoto = {
      ...nameOnly,
      photos: [
        { id: "p1", previewUrl: "", position: 0, status: "error" as const },
      ],
    };
    assert.ok(validateProductForm(errorPhoto).photos);

    const complete = {
      ...nameOnly,
      photos: [
        {
          id: "p1",
          previewUrl: "blob:local-preview",
          position: 0,
          status: "ready" as const,
        },
      ],
    };
    assert.deepEqual(validateProductForm(complete), {});
  });
});

describe("Phase 07.1 — Collision-safe SKU generator", () => {
  it("starts at AP-1001 when catalog is empty and parses AP-#### numbers", () => {
    assert.equal(computeNextAvailableSku([]), "AP-1001");
    assert.equal(parseSkuNumber("AP-1001"), 1001);
    assert.equal(parseSkuNumber("ap-1042"), 1042);
    assert.equal(parseSkuNumber("LEGACY-X"), null);
    assert.equal(formatSku(1017), "AP-1017");
    assert.equal(SKU_ASSIGNED_ON_SAVE_LABEL, "Assigned on save");
  });

  it("never uses array length alone and handles gaps safely on sample catalog", () => {
    // sampleInventoryProducts has 15 items (AP-1001..AP-1016, missing AP-1009, AP-1010 archived).
    // Array length alone would erroneously produce AP-1016 (collision!).
    assert.equal(sampleInventoryProducts.length, 15);
    assert.equal(computeNextAvailableSku(sampleInventoryProducts), "AP-1017");
    assert.equal(isSkuInUse("AP-1010", sampleInventoryProducts), true);
    assert.equal(isSkuInUse("ap-1016", sampleInventoryProducts), true);
    assert.equal(isSkuInUse("AP-1017", sampleInventoryProducts), false);
  });

  it("never reuses archived product SKUs or reserved SKUs and never consumes on read", () => {
    const records = [
      { sku: "AP-1001", archived: false },
      { sku: "AP-1005", archived: true },
      { sku: "AP-1020", archived: true },
    ];
    assert.equal(computeNextAvailableSku(records), "AP-1021");
    assert.equal(computeNextAvailableSku(records), "AP-1021"); // pure read
    assert.equal(allocateNextSku(records, ["AP-1021", "AP-1022"]), "AP-1023");
  });
});

describe("Phase 07.1 — Dynamic category and subcategory helpers", () => {
  it("builds default catalog from INVENTORY_CATEGORIES excluding All", () => {
    const ids = defaultCategoryCatalog.categories.map((c) => c.id);
    assert.ok(!ids.includes("all"));
    assert.ok(ids.includes("pressure-cooker"));
    assert.ok(ids.includes("gas-stove"));
    assert.ok(ids.includes("washing-machine"));
    assert.ok(ids.includes("refrigerator"));
    assert.ok(ids.includes("others"));
  });

  it("excludes archived categories and deduplicates normalized names", () => {
    const deduped = deduplicateCategories([
      { id: "c1", name: "Pressure Cooker" },
      { id: "c2", name: "pressure   cooker" },
      { id: "c3", name: "Old Parts", archived: true },
    ]);
    assert.equal(deduped.length, 2);

    const selectable = getSelectableCategories(deduped);
    assert.deepEqual(
      selectable.map((c) => c.id),
      ["c1"],
    );

    const subs = deduplicateSubcategories([
      { id: "s1", parentId: "c1", name: "Gasket" },
      { id: "s2", parentId: "c1", name: "gasket" },
      { id: "s3", parentId: "c1", name: "Old Valve", archived: true },
    ]);
    assert.deepEqual(
      getSelectableSubcategories(subs, "c1").map((s) => s.id),
      ["s1"],
    );
    assert.deepEqual(getSelectableSubcategories(subs, null), []);
  });

  it("returns empty subcategories for Others and rejects invalid parent-child pairs", () => {
    assert.deepEqual(
      getSelectableSubcategories(
        defaultCategoryCatalog.subcategories,
        "others",
      ),
      [],
    );
    assert.equal(
      isValidCategorySubcategoryPair(
        defaultCategoryCatalog.subcategories,
        null,
        null,
      ),
      true,
    );
    assert.equal(
      isValidCategorySubcategoryPair(
        defaultCategoryCatalog.subcategories,
        "pressure-cooker",
        null,
      ),
      true,
    );
    assert.equal(
      isValidCategorySubcategoryPair(
        defaultCategoryCatalog.subcategories,
        null,
        "pressure-cooker--gasket",
      ),
      false,
    );
    assert.equal(
      isValidCategorySubcategoryPair(
        defaultCategoryCatalog.subcategories,
        "gas-stove",
        "pressure-cooker--gasket",
      ),
      false,
    );
    assert.equal(
      isValidCategorySubcategoryPair(
        defaultCategoryCatalog.subcategories,
        "pressure-cooker",
        "pressure-cooker--gasket",
      ),
      true,
    );
  });

  it("supports NFKC case-insensitive filtering for selection sheets", () => {
    const custom = buildDefaultCategoryCatalog([
      "All",
      "Mixer Grinder",
      "Gas Stove",
    ]);
    assert.equal(custom.categories.length, 2);
    assert.deepEqual(
      filterSelectableItems(custom.categories, "  MIXER ").map((c) => c.name),
      ["Mixer Grinder"],
    );
    assert.deepEqual(
      filterSelectableItems(
        getSelectableSubcategories(
          defaultCategoryCatalog.subcategories,
          "pressure-cooker",
        ),
        "valve",
      ).map((s) => s.name),
      ["Safety Valve"],
    );
  });
});

describe("Phase 07.1 — Dirty state detection", () => {
  it("tracks meaningful unsaved changes accurately", () => {
    const initial = createEmptyProductFormValues();
    assert.equal(hasMeaningfulFormChanges(initial, initial), false);
    assert.equal(
      hasMeaningfulFormChanges({ ...initial, name: "   " }, initial),
      false,
    );
    assert.equal(
      hasMeaningfulFormChanges({ ...initial, name: "Burner" }, initial),
      true,
    );
    assert.equal(
      hasMeaningfulFormChanges(
        { ...initial, categoryId: "gas-stove" },
        initial,
      ),
      true,
    );
    assert.equal(
      hasMeaningfulFormChanges(
        {
          ...initial,
          categoryId: "gas-stove",
          subcategoryId: "gas-stove--burner",
        },
        initial,
      ),
      true,
    );
    // Clearing back to empty makes form clean again
    assert.equal(
      hasMeaningfulFormChanges({ ...initial, name: "" }, initial),
      false,
    );
  });
});
