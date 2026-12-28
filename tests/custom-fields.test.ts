import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildSearchableCustomAttributes,
  buildSeedCustomFieldRecords,
  COMMON_CUSTOM_FIELD_UNITS,
  countProductsUsingCustomField,
  CUSTOM_FIELD_TYPES,
  getEffectiveCustomFields,
  moveItemById,
  projectCustomFieldsToAttributeDefinitions,
  reorderItems,
  resolveProductFieldDisplayValues,
  validateCustomFieldInput,
  validateOptionLabel,
} from "../src/categories/customFieldRules.ts";
import {
  buildProductSearchIndex,
  rankSearchResults,
} from "../src/inventory/productSearch.ts";
import {
  createEmptyFilterState,
  ProductFilterEngine,
} from "../src/inventory/productFilterEngine.ts";

describe("Custom Fields & Dynamic Specifications (Phase 08.3)", () => {
  it("supports all 8 field types and all 18 standard units", () => {
    const typeIds = CUSTOM_FIELD_TYPES.map((t) => t.id);
    assert.deepEqual(typeIds, [
      "text",
      "textarea",
      "number",
      "decimal",
      "dropdown",
      "multiselect",
      "boolean",
      "measurement",
    ]);
    assert.equal(COMMON_CUSTOM_FIELD_UNITS.length, 18);
    assert.ok(COMMON_CUSTOM_FIELD_UNITS.includes("µF"));
    assert.ok(COMMON_CUSTOM_FIELD_UNITS.includes("Ω"));
    assert.ok(COMMON_CUSTOM_FIELD_UNITS.includes("RPM"));
    assert.ok(COMMON_CUSTOM_FIELD_UNITS.includes("HP"));
    assert.ok(COMMON_CUSTOM_FIELD_UNITS.includes("Ton"));
  });

  it("seeds realistic spare-part configurations without duplicates", () => {
    const seeds = buildSeedCustomFieldRecords();
    const seen = new Set<string>();
    for (const field of seeds) {
      const scopeKey = `${field.categoryId}::${field.subcategoryId ?? ""}::${field.nameKey}`;
      assert.equal(seen.has(scopeKey), false, `Duplicate seed: ${scopeKey}`);
      seen.add(scopeKey);
    }

    const motorFields = getEffectiveCustomFields(
      "mixer-grinder",
      "mixer-grinder--motor",
      seeds,
    ).map((e) => e.field.name);
    assert.ok(motorFields.includes("Wattage"));
    assert.ok(motorFields.includes("Voltage"));
    assert.ok(motorFields.includes("RPM"));
    assert.ok(motorFields.includes("Winding Type"));
    assert.ok(motorFields.includes("Shaft Diameter"));

    const beltFields = getEffectiveCustomFields(
      "washing-machine",
      "washing-machine--belt",
      seeds,
    ).map((e) => e.field.name);
    assert.ok(beltFields.includes("Belt Number"));
    assert.ok(beltFields.includes("Length"));
    assert.ok(beltFields.includes("Width"));
    assert.ok(beltFields.includes("Belt Type"));

    const capacitorFields = getEffectiveCustomFields(
      "fan",
      "fan--capacitor",
      seeds,
    ).map((e) => e.field.name);
    assert.ok(capacitorFields.includes("Capacitance"));
    assert.ok(capacitorFields.includes("Voltage"));
    assert.ok(capacitorFields.includes("Capacitor Type"));

    // Refrigerator Compressor inherits Capacity, Refrigerant Type, Voltage without duplicating
    const compressorEntries = getEffectiveCustomFields(
      "refrigerator",
      "refrigerator--compressor",
      seeds,
    );
    assert.ok(
      compressorEntries.some(
        (e) => e.field.name === "Refrigerant Type" && e.isInherited,
      ),
    );
    assert.ok(
      compressorEntries.some(
        (e) => e.field.name === "Horsepower" && !e.isInherited,
      ),
    );
  });

  it("prevents reserved standard field names and effective scope duplicates", () => {
    const seeds = buildSeedCustomFieldRecords();
    const brandErr = validateCustomFieldInput(
      {
        categoryId: "mixer-grinder",
        subcategoryId: null,
        name: "Brand",
        type: "text",
      },
      seeds,
    );
    assert.ok(brandErr.nameError);

    const modelErr = validateCustomFieldInput(
      {
        categoryId: "mixer-grinder",
        subcategoryId: "mixer-grinder--motor",
        name: "model number",
        type: "text",
      },
      seeds,
    );
    assert.ok(modelErr.nameError);

    // Subcategory cannot duplicate an inherited category-level field
    const inheritedErr = validateCustomFieldInput(
      {
        categoryId: "refrigerator",
        subcategoryId: "refrigerator--compressor",
        name: "voltage",
        type: "measurement",
      },
      seeds,
    );
    assert.ok(inheritedErr.nameError);

    // Same name in a DIFFERENT category/subcategory is valid
    const crossCat = validateCustomFieldInput(
      {
        categoryId: "electric-iron",
        subcategoryId: "electric-iron--heating-element",
        name: "Winding Type",
        type: "dropdown",
      },
      seeds,
    );
    assert.equal(crossCat.nameError, undefined);
  });

  it("locks incompatible type and primary unit changes when products have saved values", () => {
    const seeds = buildSeedCustomFieldRecords();
    const wattage = seeds.find(
      (f) => f.id === "mixer-grinder--motor__wattage",
    )!;
    const locked = validateCustomFieldInput(
      {
        id: wattage.id,
        categoryId: wattage.categoryId,
        subcategoryId: wattage.subcategoryId,
        name: "Motor Wattage",
        type: "dropdown",
        unit: "kW",
      },
      seeds,
      { affectedProductCount: 2, previousField: wattage },
    );
    assert.ok(locked.typeError);
    assert.ok(locked.unitError);

    // Renaming while keeping type & unit stays allowed!
    const renameOk = validateCustomFieldInput(
      {
        id: wattage.id,
        categoryId: wattage.categoryId,
        subcategoryId: wattage.subcategoryId,
        name: "Rated Wattage",
        type: wattage.type,
        unit: "W",
        units: ["W", "kW"],
      },
      seeds,
      { affectedProductCount: 2, previousField: wattage },
    );
    assert.equal(renameOk.nameError, undefined);
    assert.equal(renameOk.typeError, undefined);
    assert.equal(renameOk.unitError, undefined);
  });

  it("validates dropdown options, supports reordering, preserves renamed/archived selections & false booleans", () => {
    const opts = [
      {
        id: "opt-copper",
        label: "Copper",
        labelKey: "copper",
        displayOrder: 0,
        archived: false,
      },
      {
        id: "opt-alu",
        label: "Aluminium",
        labelKey: "aluminium",
        displayOrder: 10,
        archived: true,
      },
    ];
    assert.ok(validateOptionLabel("copper", opts));
    assert.equal(validateOptionLabel("Brass", opts), undefined);
    assert.equal(
      validateOptionLabel("Copper Wire", opts, "opt-copper"),
      undefined,
    );

    const moved = moveItemById(opts, "opt-alu", "up");
    assert.deepEqual(
      moved.map((o) => o.id),
      ["opt-alu", "opt-copper"],
    );
    const reordered = reorderItems(moved, 0, 1);
    assert.deepEqual(
      reordered.map((o) => o.id),
      ["opt-copper", "opt-alu"],
    );

    const fields = buildSeedCustomFieldRecords().map((f) =>
      f.id === "mixer-grinder--motor__winding-type"
        ? {
            ...f,
            options: [
              {
                id: `${f.id}--opt-copper`,
                label: "Pure Copper",
                labelKey: "pure copper",
                displayOrder: 0,
                archived: false,
              },
              {
                id: `${f.id}--opt-aluminium`,
                label: "Aluminium",
                labelKey: "aluminium",
                displayOrder: 10,
                archived: true,
              },
            ],
          }
        : f,
    );

    // Add a boolean field Waterproof
    fields.push({
      id: "mixer-grinder--motor__waterproof",
      attributeKey: "waterproof",
      categoryId: "mixer-grinder",
      subcategoryId: "mixer-grinder--motor",
      name: "Waterproof",
      nameKey: "waterproof",
      type: "boolean",
      showInPreview: true,
      searchable: false,
      filterable: true,
      displayOrder: 60,
      archived: false,
      version: 1,
      createdAt: "",
      updatedAt: "",
    });

    const product = {
      categoryId: "mixer-grinder",
      subcategoryId: "mixer-grinder--motor",
      customAttributes: { windingType: "Aluminium", waterproof: "No" },
      customFieldMeta: {
        windingType: {
          fieldId: "mixer-grinder--motor__winding-type",
          attributeKey: "windingType",
          optionIds: ["mixer-grinder--motor__winding-type--opt-aluminium"],
        },
        shaftDiameter: {
          fieldId: "mixer-grinder--motor__shaft-diameter",
          attributeKey: "shaftDiameter",
          value: "6",
          unit: "mm",
          numericValue: 6,
        },
        waterproof: {
          fieldId: "mixer-grinder--motor__waterproof",
          attributeKey: "waterproof",
          booleanValue: false,
        },
      },
    };

    assert.equal(
      countProductsUsingCustomField(
        fields.find((f) => f.id === "mixer-grinder--motor__waterproof")!,
        [product],
      ),
      1,
    );

    const display = resolveProductFieldDisplayValues(product, fields);
    assert.equal(
      display.find((d) => d.attributeKey === "windingType")?.displayValue,
      "Aluminium",
    );
    assert.equal(
      display.find((d) => d.attributeKey === "shaftDiameter")?.displayValue,
      "6 mm",
    );
    assert.equal(
      display.find((d) => d.attributeKey === "waterproof")?.displayValue,
      "No",
    );

    // Searchable=false fields must NEVER appear in searchable attributes
    const searchable = buildSearchableCustomAttributes(product, fields);
    assert.ok(searchable.includes("6 mm"));
    assert.ok(!searchable.includes("No"));

    // Projection keeps attributeKey as definition id for Add Product compatibility
    const defs = projectCustomFieldsToAttributeDefinitions(
      fields,
      "mixer-grinder",
      "mixer-grinder--motor",
    );
    assert.ok(defs.some((d) => d.id === "wattage" && d.type === "measurement"));
    assert.ok(defs.some((d) => d.id === "waterproof" && d.type === "boolean"));
  });

  it("keeps measurement search exact and supports numeric range filtering", () => {
    const products = [
      {
        sku: "M-1",
        name: "Coupler Shaft 6mm",
        category: "Mixer Grinder",
        stock: { mode: "counted" as const, qty: 5, lowStockThreshold: 2 },
        customAttributes: {
          shaftDiameter: "6 mm",
          wattage: "500 W",
          voltage: "110 V",
          capacity: "5 L",
        },
        searchableAttributes: ["6 mm", "500 W", "110 V", "5 L"],
      },
      {
        sku: "M-2",
        name: "Coupler Shaft 16mm",
        category: "Mixer Grinder",
        stock: { mode: "counted" as const, qty: 5, lowStockThreshold: 2 },
        customAttributes: {
          shaftDiameter: "16 mm",
          wattage: "550 W",
          voltage: "220 V",
          capacity: "15 L",
        },
        searchableAttributes: ["16 mm", "550 W", "220 V", "15 L"],
      },
      {
        sku: "M-3",
        name: "Small Jar 1.5L",
        category: "Mixer Grinder",
        stock: { mode: "counted" as const, qty: 5, lowStockThreshold: 2 },
        customAttributes: { capacity: "1.5 L", wattage: "750 W" },
        searchableAttributes: ["1.5 L", "750 W"],
      },
    ];

    const idx = buildProductSearchIndex(products);
    assert.deepEqual(
      rankSearchResults(idx, "6mm").map((r) => r.product.sku),
      ["M-1"],
    );
    assert.deepEqual(
      rankSearchResults(idx, "5L").map((r) => r.product.sku),
      ["M-1"],
    );
    assert.deepEqual(
      rankSearchResults(idx, "1.5L").map((r) => r.product.sku),
      ["M-3"],
    );
    assert.deepEqual(
      rankSearchResults(idx, "110V").map((r) => r.product.sku),
      ["M-1"],
    );
    assert.deepEqual(
      rankSearchResults(idx, "500W").map((r) => r.product.sku),
      ["M-1"],
    );

    // Numeric range filtering: wattage 500..600 -> M-1 & M-2 only
    const engine = new ProductFilterEngine(products);
    const rangeMatched = engine.filter(
      createEmptyFilterState({
        customNumericRanges: { wattage: { min: "500", max: "600" } },
      }),
    );
    assert.deepEqual(
      rangeMatched.map((p) => p.sku),
      ["M-1", "M-2"],
    );

    // Non-filterable field must be hidden from extracted options
    const hiddenConfig = new Map([
      ["shaftdiameter", { label: "Shaft Diameter", filterable: false }],
    ]);
    const extracted = engine.extractOptions(
      ["Mixer Grinder"],
      [],
      hiddenConfig,
    );
    assert.equal(
      extracted.customAttributes.some((g) => g.key === "shaftdiameter"),
      false,
    );
  });
});
