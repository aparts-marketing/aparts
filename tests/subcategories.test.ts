import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCategoryCatalogWithSubcategories,
  countProductsForSubcategory,
  DEFAULT_SEED_SUBCATEGORIES,
  filterAndSortSubcategories,
  hasSubcategoryFormChanges,
  normalizeSubcategoryName,
  normalizeSubcategoryNameKey,
  resolveProductSubcategoryId,
  resolveSubcategoryFromUrlParam,
  toStableSubcategoryId,
  validateSubcategoryDescription,
  validateSubcategoryName,
} from "../src/categories/subcategoryRules.ts";
import { DEFAULT_SEED_CATEGORIES } from "../src/categories/categoryRules.ts";
import type {
  CategoryRecord,
  SubcategoryRecord,
} from "../src/data/apartsDb.ts";
import { getSelectableSubcategories } from "../src/products/categoryData.ts";

function makeCategory(
  id: string,
  name: string,
  archived = false,
): CategoryRecord {
  const now = "2026-12-28T00:00:00.000Z";
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    iconKey: "tag",
    description: null,
    archived,
    isDefault: false,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}

function makeSubcategory(
  overrides: Partial<SubcategoryRecord> & {
    id: string;
    parentId: string;
    name: string;
  },
): SubcategoryRecord {
  const now = "2026-12-28T00:00:00.000Z";
  return {
    nameKey: normalizeSubcategoryNameKey(overrides.name),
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

describe("Subcategory Management rules", () => {
  it("normalizes names and generates collision-safe parent-scoped stable IDs", () => {
    assert.equal(normalizeSubcategoryName("  Drive   Motor "), "Drive Motor");
    assert.equal(
      normalizeSubcategoryNameKey("  Drive   Motor "),
      "drive motor",
    );

    const existing = new Set([
      "washing-machine--motor",
      "washing-machine--motor-2",
    ]);
    assert.equal(
      toStableSubcategoryId("washing-machine", "Motor", existing),
      "washing-machine--motor-3",
    );
    assert.equal(
      toStableSubcategoryId("mixer-grinder", "Motor", existing),
      "mixer-grinder--motor",
    );
  });

  it("blocks duplicate names within the same parent while allowing identical names across different parents", () => {
    const existing: SubcategoryRecord[] = [
      makeSubcategory({
        id: "mixer-grinder--motor",
        parentId: "mixer-grinder",
        name: "Motor",
      }),
      makeSubcategory({
        id: "mixer-grinder--jar",
        parentId: "mixer-grinder",
        name: "Jar",
        archived: true,
      }),
    ];

    // Duplicate under same parent (case + whitespace normalized)
    const sameParentDup = validateSubcategoryName(
      "  motor ",
      "mixer-grinder",
      existing,
    );
    assert.equal(sameParentDup.valid, false);
    assert.equal(sameParentDup.isArchivedDuplicate, false);
    assert.match(sameParentDup.error ?? "", /already exists in this category/i);

    // Archived duplicate under same parent
    const archivedDup = validateSubcategoryName(
      "JAR",
      "mixer-grinder",
      existing,
    );
    assert.equal(archivedDup.valid, false);
    assert.equal(archivedDup.isArchivedDuplicate, true);
    assert.match(archivedDup.error ?? "", /restore it instead/i);

    // Same name under DIFFERENT parent is VALID (Mixer Grinder -> Motor, Washing Machine -> Motor)
    const differentParent = validateSubcategoryName(
      "Motor",
      "washing-machine",
      existing,
    );
    assert.equal(differentParent.valid, true);

    // Self-edit stays valid
    const selfEdit = validateSubcategoryName(
      "Motor",
      "mixer-grinder",
      existing,
      "mixer-grinder--motor",
    );
    assert.equal(selfEdit.valid, true);

    // Missing parent or name rejected
    assert.equal(validateSubcategoryName("Motor", "", existing).valid, false);
    assert.equal(
      validateSubcategoryName("   ", "mixer-grinder", existing).valid,
      false,
    );
    assert.ok(validateSubcategoryDescription("x".repeat(250)));
  });

  it("seeds valid non-orphan subcategories, keeps others empty, and includes Motor under both Mixer Grinder and Washing Machine", () => {
    const validParents = new Set(DEFAULT_SEED_CATEGORIES.map((c) => c.id));
    for (const sub of DEFAULT_SEED_SUBCATEGORIES) {
      assert.ok(
        validParents.has(sub.parentId),
        `orphan subcategory ${sub.id} -> ${sub.parentId}`,
      );
    }

    assert.equal(
      DEFAULT_SEED_SUBCATEGORIES.filter((s) => s.parentId === "others").length,
      0,
    );
    assert.ok(
      DEFAULT_SEED_SUBCATEGORIES.some(
        (s) => s.parentId === "mixer-grinder" && s.name === "Motor",
      ),
    );
    assert.ok(
      DEFAULT_SEED_SUBCATEGORIES.some(
        (s) => s.parentId === "washing-machine" && s.name === "Motor",
      ),
    );
    assert.ok(
      DEFAULT_SEED_SUBCATEGORIES.some(
        (s) => s.id === "pressure-cooker--gasket",
      ),
    );
    assert.equal(
      resolveProductSubcategoryId("AP-1002", null),
      "pressure-cooker--gasket",
    );
  });

  it("filters by parent, search, status, and sorts alphabetically", () => {
    const subs: SubcategoryRecord[] = [
      makeSubcategory({
        id: "pc--gasket",
        parentId: "pressure-cooker",
        name: "Gasket",
        description: "Silicone sealing ring",
      }),
      makeSubcategory({
        id: "pc--handle",
        parentId: "pressure-cooker",
        name: "Handle",
        archived: true,
      }),
      makeSubcategory({
        id: "gs--burner",
        parentId: "gas-stove",
        name: "Burner",
      }),
    ];

    assert.deepEqual(
      filterAndSortSubcategories(subs, {
        parentId: "pressure-cooker",
        sortDirection: "asc",
      }).map((s) => s.id),
      ["pc--gasket", "pc--handle"],
    );
    assert.deepEqual(
      filterAndSortSubcategories(subs, {
        parentId: "pressure-cooker",
        status: "active",
      }).map((s) => s.id),
      ["pc--gasket"],
    );
    assert.deepEqual(
      filterAndSortSubcategories(subs, {
        parentId: "pressure-cooker",
        status: "archived",
      }).map((s) => s.id),
      ["pc--handle"],
    );
    assert.deepEqual(
      filterAndSortSubcategories(subs, {
        parentId: "pressure-cooker",
        query: "silicone",
      }).map((s) => s.id),
      ["pc--gasket"],
    );
  });

  it("preserves individual subcategory archive flags when parent category is archived and restored", () => {
    const activeSub = makeSubcategory({
      id: "mg--motor",
      parentId: "mixer-grinder",
      name: "Motor",
      archived: false,
    });
    const individuallyArchivedSub = makeSubcategory({
      id: "mg--jar",
      parentId: "mixer-grinder",
      name: "Jar",
      archived: true,
    });

    // Parent archived -> BOTH hidden from Add Product selection
    const whenParentArchived = buildCategoryCatalogWithSubcategories(
      [makeCategory("mixer-grinder", "Mixer Grinder", true)],
      [activeSub, individuallyArchivedSub],
    );
    assert.equal(
      getSelectableSubcategories(
        whenParentArchived.subcategories,
        "mixer-grinder",
      ).length,
      0,
    );

    // Individual flags untouched!
    assert.equal(activeSub.archived, false);
    assert.equal(individuallyArchivedSub.archived, true);

    // Parent restored -> Motor returns, Jar STAYS archived!
    const whenParentRestored = buildCategoryCatalogWithSubcategories(
      [makeCategory("mixer-grinder", "Mixer Grinder", false)],
      [activeSub, individuallyArchivedSub],
    );
    assert.deepEqual(
      getSelectableSubcategories(
        whenParentRestored.subcategories,
        "mixer-grinder",
      ).map((s) => s.id),
      ["mg--motor"],
    );
  });

  it("counts linked products and resolves duplicate names by parent scope cleanly", () => {
    const mgMotor = makeSubcategory({
      id: "mixer-grinder--motor",
      parentId: "mixer-grinder",
      name: "Motor",
    });
    const wmMotor = makeSubcategory({
      id: "washing-machine--motor",
      parentId: "washing-machine",
      name: "Motor",
    });
    const products = [
      {
        categoryId: "mixer-grinder",
        subcategoryId: "mixer-grinder--motor",
        subcategory: "Motor",
        archived: false,
      },
      {
        categoryId: "washing-machine",
        subcategoryId: null,
        subcategory: "motor",
        archived: false,
      },
      {
        categoryId: "mixer-grinder",
        subcategoryId: "mixer-grinder--motor",
        subcategory: "Old Motor Name",
        archived: true,
      },
    ];

    assert.deepEqual(countProductsForSubcategory(mgMotor, products), {
      activeCount: 1,
      archivedCount: 1,
      totalCount: 2,
    });
    assert.deepEqual(countProductsForSubcategory(wmMotor, products), {
      activeCount: 1,
      archivedCount: 0,
      totalCount: 1,
    });

    assert.equal(
      resolveSubcategoryFromUrlParam(
        "Motor",
        [mgMotor, wmMotor],
        "washing-machine",
      )?.id,
      "washing-machine--motor",
    );
    assert.equal(
      resolveSubcategoryFromUrlParam("mixer-grinder--motor", [mgMotor, wmMotor])
        ?.id,
      "mixer-grinder--motor",
    );

    assert.equal(
      hasSubcategoryFormChanges(
        { parentId: "fan", name: "Coil", iconKey: null, description: "" },
        { parentId: "fan", name: "Coil", iconKey: null, description: "" },
      ),
      false,
    );
    assert.equal(
      hasSubcategoryFormChanges(
        { parentId: "fan", name: "Coils", iconKey: null, description: "" },
        { parentId: "fan", name: "Coil", iconKey: null, description: "" },
      ),
      true,
    );
  });
});
