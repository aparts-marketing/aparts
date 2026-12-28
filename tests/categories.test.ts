import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCategoryCatalogFromRecords,
  countProductsForCategory,
  countSubcategoriesForCategory,
  DEFAULT_SEED_CATEGORIES,
  filterAndSortCategories,
  hasCategoryFormChanges,
  normalizeCategoryDescription,
  normalizeCategoryName,
  normalizeCategoryNameKey,
  resolveCategoryFromUrlParam,
  resolveProductCategoryId,
  toStableCategoryId,
  validateCategoryDescription,
  validateCategoryName,
} from "../src/categories/categoryRules.ts";
import { resolveCategoryIconKey } from "../src/categories/categoryIcons.ts";
import type { CategoryRecord } from "../src/data/apartsDb.ts";
import {
  defaultCategoryCatalog,
  getSelectableCategories,
} from "../src/products/categoryData.ts";

function makeCategory(
  overrides: Partial<CategoryRecord> & { id: string; name: string },
): CategoryRecord {
  const now = "2026-12-28T00:00:00.000Z";
  return {
    nameKey: normalizeCategoryNameKey(overrides.name),
    iconKey: "tag",
    description: null,
    archived: false,
    isDefault: false,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Category Management rules", () => {
  it("normalizes names and descriptions safely without changing meaningful casing", () => {
    assert.equal(normalizeCategoryName("  Mixer   Grinder  "), "Mixer Grinder");
    assert.equal(
      normalizeCategoryNameKey("  Mixer   Grinder  "),
      "mixer grinder",
    );
    assert.equal(normalizeCategoryDescription("   "), null);
    assert.equal(
      normalizeCategoryDescription("  Motors &  jars "),
      "Motors & jars",
    );
  });

  it("generates stable unique IDs without collisions", () => {
    const existing = new Set(["mixer-grinder", "mixer-grinder-2"]);
    assert.equal(
      toStableCategoryId("Mixer Grinder", existing),
      "mixer-grinder-3",
    );
    assert.equal(toStableCategoryId("Air Cooler", existing), "air-cooler");
  });

  it("prevents empty, oversized, and normalized case-insensitive duplicates across active and archived", () => {
    const categories: CategoryRecord[] = [
      makeCategory({ id: "gas-stove", name: "Gas Stove", archived: false }),
      makeCategory({ id: "fan", name: "Fan", archived: true }),
    ];

    const empty = validateCategoryName("   ", categories);
    assert.equal(empty.valid, false);
    assert.equal(empty.error, "Category name is required.");

    const activeDup = validateCategoryName("  gas   stove ", categories);
    assert.equal(activeDup.valid, false);
    assert.equal(activeDup.isArchivedDuplicate, false);
    assert.match(activeDup.error ?? "", /already exists/i);

    const archivedDup = validateCategoryName("FAN", categories);
    assert.equal(archivedDup.valid, false);
    assert.equal(archivedDup.isArchivedDuplicate, true);
    assert.match(archivedDup.error ?? "", /restore it instead/i);

    // Editing self keeps its own name valid.
    const selfEdit = validateCategoryName("Gas Stove", categories, "gas-stove");
    assert.equal(selfEdit.valid, true);

    const longName = validateCategoryName("A".repeat(70), categories);
    assert.equal(longName.valid, false);

    assert.equal(validateCategoryDescription("ok"), undefined);
    assert.ok(validateCategoryDescription("x".repeat(250)));
  });

  it("preserves default seed IDs compatible with existing subcategories and attributes", () => {
    const ids = new Set(DEFAULT_SEED_CATEGORIES.map((c) => c.id));
    assert.ok(ids.has("pressure-cooker"));
    assert.ok(ids.has("gas-stove"));
    assert.ok(ids.has("washing-machine"));
    assert.ok(ids.has("refrigerator"));
    assert.ok(ids.has("others"));
    assert.ok(ids.has("mixer-grinder"));
    assert.ok(ids.has("electric-iron"));
    assert.ok(ids.has("water-purifier"));
    assert.ok(ids.has("fan"));
    assert.ok(ids.has("other-accessories"));

    // No duplicate normalized names in seed data.
    const keys = new Set(
      DEFAULT_SEED_CATEGORIES.map((c) => normalizeCategoryNameKey(c.name)),
    );
    assert.equal(keys.size, DEFAULT_SEED_CATEGORIES.length);
  });

  it("filters by status and search query, and sorts alphabetically", () => {
    const categories: CategoryRecord[] = [
      makeCategory({
        id: "wm",
        name: "Washing Machine",
        description: "Motors and pumps",
      }),
      makeCategory({ id: "fan", name: "Fan", archived: true }),
      makeCategory({
        id: "gs",
        name: "Gas Stove",
        description: "Burners and knobs",
      }),
    ];

    assert.deepEqual(
      filterAndSortCategories(categories, {
        status: "all",
        sortDirection: "asc",
      }).map((c) => c.id),
      ["fan", "gs", "wm"],
    );
    assert.deepEqual(
      filterAndSortCategories(categories, {
        status: "all",
        sortDirection: "desc",
      }).map((c) => c.id),
      ["wm", "gs", "fan"],
    );
    assert.deepEqual(
      filterAndSortCategories(categories, { status: "active" }).map(
        (c) => c.id,
      ),
      ["gs", "wm"],
    );
    assert.deepEqual(
      filterAndSortCategories(categories, { status: "archived" }).map(
        (c) => c.id,
      ),
      ["fan"],
    );
    assert.deepEqual(
      filterAndSortCategories(categories, { query: "burner" }).map((c) => c.id),
      ["gs"],
    );
  });

  it("computes linked product and subcategory counts accurately", () => {
    const renamedGas = makeCategory({ id: "gas-stove", name: "Gas Burners" });
    const products = [
      { categoryId: "gas-stove", category: "Gas Burners", archived: false },
      { categoryId: "gas-stove", category: "Old Name", archived: true },
      { categoryId: null, category: "gas burners", archived: false },
      { categoryId: "fan", category: "Fan", archived: false },
    ];
    const counts = countProductsForCategory(renamedGas, products);
    assert.deepEqual(counts, {
      activeCount: 2,
      archivedCount: 1,
      totalCount: 3,
    });

    assert.equal(
      countSubcategoriesForCategory(
        "pressure-cooker",
        defaultCategoryCatalog.subcategories,
      ),
      6,
    );
    assert.equal(
      countSubcategoriesForCategory(
        "gas-stove",
        defaultCategoryCatalog.subcategories,
      ),
      4,
    );
    assert.equal(
      countSubcategoriesForCategory(
        "mixer-grinder",
        defaultCategoryCatalog.subcategories,
      ),
      0,
    );
  });

  it("excludes archived categories from selectable Add Product catalog while keeping ID lookups", () => {
    const records: CategoryRecord[] = [
      makeCategory({ id: "gas-stove", name: "Gas Stove", archived: false }),
      makeCategory({ id: "fan", name: "Fan", archived: true }),
    ];
    const catalog = buildCategoryCatalogFromRecords(
      records,
      defaultCategoryCatalog.subcategories,
    );
    assert.equal(catalog.categories.length, 2);
    assert.deepEqual(
      getSelectableCategories(catalog.categories).map((c) => c.id),
      ["gas-stove"],
    );
    assert.equal(resolveCategoryFromUrlParam("fan", records)?.id, "fan");
    assert.equal(
      resolveCategoryFromUrlParam("GAS STOVE", records)?.id,
      "gas-stove",
    );
    assert.equal(
      resolveProductCategoryId(null, "Pressure Cooker"),
      "pressure-cooker",
    );
  });

  it("tracks form dirtiness and falls back safely for unknown icon keys", () => {
    assert.equal(
      hasCategoryFormChanges(
        { name: "Fan", iconKey: "fan", description: "" },
        { name: "Fan", iconKey: "fan", description: "" },
      ),
      false,
    );
    assert.equal(
      hasCategoryFormChanges(
        { name: "Fans", iconKey: "fan", description: "" },
        { name: "Fan", iconKey: "fan", description: "" },
      ),
      true,
    );
    assert.equal(resolveCategoryIconKey("flame"), "flame");
    assert.equal(resolveCategoryIconKey("unknown-icon"), "tag");
    assert.equal(resolveCategoryIconKey(null), "tag");
  });
});
