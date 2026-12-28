import { normalizeSearchText } from "../inventory/productSearch.ts";

/**
 * Data-driven dynamic specification & custom attribute configuration (Phase 07.4).
 *
 * Uses the same attribute keys expected by ProductFilterEngine & ProductSearchEngine
 * (brand, modelNumber, compatibleModels, capacity, size, material, customAttributes).
 *
 * All specification fields are strictly optional.
 */

export type AttributeFieldType =
  | "text"
  | "textarea"
  | "number"
  | "decimal"
  | "dropdown"
  | "multiselect"
  | "boolean"
  | "measurement";

export interface MeasurementValue {
  value: string;
  unit: string;
}

export interface CompatibleModelEntry {
  id: string;
  brand: string;
  modelNumber: string;
}

export type CustomAttributeValue =
  string | string[] | boolean | MeasurementValue;

export interface AttributeOptionItem {
  id: string;
  label: string;
  archived?: boolean;
}

export interface AttributeFieldDefinition {
  /** Stable field identifier (matches FilterableProduct / customAttributes keys). */
  id: string;
  /** Optional persisted CustomFieldRecord.id when sourced from Dexie v5. */
  fieldId?: string;
  label: string;
  type: AttributeFieldType;
  /** Applicable category IDs; empty/omitted means shared across all categories. */
  categoryIds?: readonly string[];
  /** Optional subcategory IDs restricting this field further. */
  subcategoryIds?: readonly string[];
  /** Predefined selectable options (for dropdown / multiselect). */
  options?: readonly string[];
  /** Stable option objects (preserves IDs & archived flags for saved selections). */
  optionItems?: readonly AttributeOptionItem[];
  /** Optional primary unit (displayed beside number/decimal/measurement inputs). */
  unit?: string;
  /** Supported units (for measurement fields). */
  units?: readonly string[];
  /** Allows user to enter an additional custom option temporarily. */
  allowCustomOption?: boolean;
  /** Allows fractional dimensions such as 1/2, 3/4, 1/4. */
  allowFractions?: boolean;
  placeholder?: string;
  helperText?: string;
  showInPreview?: boolean;
  searchable?: boolean;
  filterable?: boolean;
  isInherited?: boolean;
  isCustomField?: boolean;
  displayOrder: number;
  archived?: boolean;
  /** True for core top-level FilterableProduct fields (brand, modelNumber, capacity, size, material). */
  isCoreField?: boolean;
}

export interface ProductSpecificationsState {
  brand: string;
  modelNumber: string;
  capacity: MeasurementValue;
  size: MeasurementValue;
  material: string;
  compatibleModels: CompatibleModelEntry[];
  customAttributes: Record<string, CustomAttributeValue>;
}

export const SAMPLE_BRAND_OPTIONS: readonly string[] = [
  "Prestige",
  "Hawkins",
  "Butterfly",
  "Pigeon",
  "Samsung",
  "LG",
  "Whirlpool",
  "Godrej",
  "IFB",
  "Generic",
];

export const SAMPLE_MATERIAL_OPTIONS: readonly string[] = [
  "Aluminium",
  "Brass",
  "Stainless Steel",
  "Copper",
  "Rubber",
  "Plastic",
  "Silicone",
  "Cast Iron",
  "Glass",
];

/**
 * Default prototype category-based & custom field definitions.
 * Note: Illustrative configurations — new definitions can be injected dynamically
 * without modifying form React components.
 */
export const DEFAULT_ATTRIBUTE_DEFINITIONS: readonly AttributeFieldDefinition[] =
  [
    // Shared core specifications (visible in all categories, including none)
    {
      id: "capacity",
      label: "Capacity",
      type: "measurement",
      categoryIds: ["pressure-cooker", "washing-machine", "refrigerator"],
      units: ["L", "ml", "kg", "g"],
      placeholder: "e.g. 5 or 6.5",
      displayOrder: 10,
      isCoreField: true,
    },
    {
      id: "material",
      label: "Material",
      type: "dropdown",
      categoryIds: ["pressure-cooker", "gas-stove", "others"],
      options: SAMPLE_MATERIAL_OPTIONS,
      allowCustomOption: true,
      placeholder: "Select material",
      displayOrder: 20,
      isCoreField: true,
    },
    {
      id: "size",
      label: "Size",
      type: "measurement",
      categoryIds: ["pressure-cooker", "others"],
      units: ["inch", "mm", "cm"],
      allowFractions: true,
      placeholder: "e.g. 5 or 1/2",
      displayOrder: 30,
      isCoreField: true,
    },

    // Pressure Cooker & Gas Stove shared / specific
    {
      id: "diameter",
      label: "Diameter",
      type: "measurement",
      categoryIds: ["pressure-cooker", "gas-stove"],
      units: ["mm", "cm", "inch"],
      allowFractions: true,
      placeholder: "e.g. 220 or 3/4",
      displayOrder: 40,
    },
    {
      id: "burnerSize",
      label: "Burner Size",
      type: "dropdown",
      categoryIds: ["gas-stove"],
      options: ["Small", "Medium", "Large"],
      allowCustomOption: true,
      placeholder: "Select burner size",
      displayOrder: 15,
    },
    {
      id: "burnerType",
      label: "Burner Type",
      type: "dropdown",
      categoryIds: ["gas-stove"],
      options: ["Brass", "Cast Iron", "Aluminium", "Stainless Steel"],
      allowCustomOption: true,
      placeholder: "Select burner type",
      displayOrder: 18,
    },
    {
      id: "threadSize",
      label: "Thread Size",
      type: "text",
      categoryIds: ["gas-stove", "pressure-cooker"],
      placeholder: "e.g. 1/2 inch BSP",
      displayOrder: 50,
    },

    // Washing Machine independent attributes
    {
      id: "machineLoadType",
      label: "Loading Type",
      type: "dropdown",
      categoryIds: ["washing-machine"],
      options: ["Front Load", "Top Load"],
      allowCustomOption: true,
      placeholder: "Select loading type",
      displayOrder: 12,
    },
    {
      id: "machineAutomation",
      label: "Automation Type",
      type: "dropdown",
      categoryIds: ["washing-machine"],
      options: ["Semi Automatic", "Fully Automatic"],
      allowCustomOption: true,
      placeholder: "Select automation type",
      displayOrder: 14,
    },

    // Electrical ratings (Washing Machine & Refrigerator)
    {
      id: "voltage",
      label: "Voltage",
      type: "measurement",
      categoryIds: ["washing-machine", "refrigerator"],
      units: ["V"],
      placeholder: "e.g. 220",
      displayOrder: 32,
    },
    {
      id: "wattage",
      label: "Wattage",
      type: "measurement",
      categoryIds: ["washing-machine"],
      units: ["W"],
      placeholder: "e.g. 500",
      displayOrder: 34,
    },
    {
      id: "connectorType",
      label: "Connector Type",
      type: "text",
      categoryIds: ["washing-machine"],
      placeholder: "e.g. 2-pin terminal",
      displayOrder: 36,
    },
    {
      id: "numberOfPins",
      label: "Number of Pins",
      type: "number",
      categoryIds: ["washing-machine", "refrigerator"],
      placeholder: "e.g. 2",
      displayOrder: 45,
    },
    {
      id: "wireLength",
      label: "Wire Length",
      type: "measurement",
      categoryIds: ["washing-machine", "refrigerator"],
      units: ["mm", "cm", "m"],
      placeholder: "e.g. 1.5",
      displayOrder: 48,
    },

    // Refrigerator specific
    {
      id: "refrigerantType",
      label: "Refrigerant Type",
      type: "dropdown",
      categoryIds: ["refrigerator"],
      options: ["R134a", "R600a", "R290", "R410A"],
      allowCustomOption: true,
      placeholder: "Select refrigerant type",
      displayOrder: 38,
    },
    {
      id: "compressorCapacity",
      label: "Compressor Capacity",
      type: "text",
      categoryIds: ["refrigerator"],
      placeholder: "e.g. 1/6 HP",
      displayOrder: 40,
    },

    // Shared custom attributes for Other categories
    {
      id: "colour",
      label: "Colour",
      type: "dropdown",
      categoryIds: ["others"],
      options: ["Black", "Silver", "White", "Grey", "Brass", "Red"],
      allowCustomOption: true,
      placeholder: "Select colour",
      displayOrder: 60,
    },
  ];

export function createEmptySpecificationsState(): ProductSpecificationsState {
  return {
    brand: "",
    modelNumber: "",
    capacity: { value: "", unit: "L" },
    size: { value: "", unit: "inch" },
    material: "",
    compatibleModels: [],
    customAttributes: {},
  };
}

/**
 * Deduplicates option strings case- and whitespace-insensitively while
 * preserving the first occurrence's display casing.
 */
export function deduplicateOptionLabels(options: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (let i = 0; i < options.length; i++) {
    const trimmed = options[i]!.trim();
    const key = normalizeSearchText(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/**
 * Returns active, ordered dynamic field definitions applicable to the given
 * category and optional subcategory.
 */
export function getFieldsForCategory(
  categoryId: string | null,
  subcategoryId: string | null,
  definitions: readonly AttributeFieldDefinition[] = DEFAULT_ATTRIBUTE_DEFINITIONS,
): AttributeFieldDefinition[] {
  return definitions
    .filter((def) => {
      if (def.archived) return false;
      if (def.categoryIds && def.categoryIds.length > 0) {
        if (!categoryId || !def.categoryIds.includes(categoryId)) {
          return false;
        }
      }
      if (def.subcategoryIds && def.subcategoryIds.length > 0) {
        if (!subcategoryId || !def.subcategoryIds.includes(subcategoryId)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

const POSITIVE_DECIMAL_RE = /^\d+(?:\.\d+)?$/;
const POSITIVE_FRACTION_RE = /^(\d+)\s*\/\s*(\d+)$/;

/**
 * Validates a physical/technical measurement string without silent rounding.
 * Rejects negative values, zero denominators, and malformed text.
 */
export function validateMeasurementValue(
  raw: string,
  options: { allowFractions?: boolean } = {},
): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith("-")) {
    return "Measurement cannot be negative.";
  }

  if (POSITIVE_DECIMAL_RE.test(trimmed)) {
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) {
      return "Enter a value greater than zero.";
    }
    return undefined;
  }

  if (options.allowFractions) {
    const fracMatch = POSITIVE_FRACTION_RE.exec(trimmed);
    if (fracMatch) {
      const numerator = Number.parseInt(fracMatch[1]!, 10);
      const denominator = Number.parseInt(fracMatch[2]!, 10);
      if (numerator <= 0 || denominator <= 0) {
        return "Enter a valid positive fraction (e.g. 1/2).";
      }
      return undefined;
    }
  }

  return options.allowFractions
    ? "Enter a positive number, decimal, or fraction (e.g. 1/2)."
    : "Enter a valid positive measurement.";
}

export function formatMeasurementDisplay(mv: MeasurementValue): string {
  const trimmed = mv.value.trim();
  if (!trimmed) return "";
  return mv.unit ? `${trimmed} ${mv.unit}` : trimmed;
}

export function normalizeCompatibleModelKey(
  brand: string,
  modelNumber: string,
): string {
  return `${normalizeSearchText(brand)}::${modelNumber.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

function isCustomValuePopulated(
  val: CustomAttributeValue | undefined,
): boolean {
  if (val === undefined) return false;
  if (typeof val === "boolean") return true;
  if (typeof val === "string") return val.trim().length > 0;
  if (Array.isArray(val)) return val.length > 0;
  return val.value.trim().length > 0;
}

/**
 * Identifies populated attributes that would be incompatible (and therefore
 * removed) if the user changes category/subcategory.
 *
 * Brand, Model Number, and Compatible Models are always shared and preserved.
 */
export function getIncompatiblePopulatedFields(
  specs: ProductSpecificationsState,
  nextCategoryId: string | null,
  nextSubcategoryId: string | null,
  definitions: readonly AttributeFieldDefinition[] = DEFAULT_ATTRIBUTE_DEFINITIONS,
): AttributeFieldDefinition[] {
  const allowedIds = new Set(
    getFieldsForCategory(nextCategoryId, nextSubcategoryId, definitions).map(
      (d) => d.id,
    ),
  );

  const affected: AttributeFieldDefinition[] = [];
  for (const def of definitions) {
    if (def.archived || allowedIds.has(def.id)) continue;
    if (def.id === "capacity" && specs.capacity.value.trim()) {
      affected.push(def);
    } else if (def.id === "size" && specs.size.value.trim()) {
      affected.push(def);
    } else if (def.id === "material" && specs.material.trim()) {
      affected.push(def);
    } else if (
      !def.isCoreField &&
      isCustomValuePopulated(specs.customAttributes[def.id])
    ) {
      affected.push(def);
    }
  }
  return affected;
}

/**
 * Returns a copy of specifications with incompatible hidden fields removed,
 * preserving shared compatible fields (brand, modelNumber, compatibleModels).
 */
export function pruneIncompatibleAttributes(
  specs: ProductSpecificationsState,
  nextCategoryId: string | null,
  nextSubcategoryId: string | null,
  definitions: readonly AttributeFieldDefinition[] = DEFAULT_ATTRIBUTE_DEFINITIONS,
): ProductSpecificationsState {
  const allowedIds = new Set(
    getFieldsForCategory(nextCategoryId, nextSubcategoryId, definitions).map(
      (d) => d.id,
    ),
  );

  const nextCustom: Record<string, CustomAttributeValue> = {};
  for (const [key, val] of Object.entries(specs.customAttributes)) {
    if (allowedIds.has(key)) {
      nextCustom[key] = val;
    }
  }

  return {
    ...specs,
    capacity: allowedIds.has("capacity")
      ? specs.capacity
      : { value: "", unit: specs.capacity.unit },
    size: allowedIds.has("size")
      ? specs.size
      : { value: "", unit: specs.size.unit },
    material: allowedIds.has("material") ? specs.material : "",
    customAttributes: nextCustom,
  };
}

export interface CustomFieldMetaPayload {
  fieldId?: string;
  attributeKey: string;
  value?: string;
  unit?: string | null;
  optionIds?: string[];
  booleanValue?: boolean;
  numericValue?: number | null;
}

function parseFiniteNumeric(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  const frac = /^(\d+)\s*\/\s*(\d+)$/.exec(trimmed);
  if (frac) {
    const num = Number.parseInt(frac[1]!, 10);
    const den = Number.parseInt(frac[2]!, 10);
    if (den > 0) return num / den;
  }
  return null;
}

/**
 * Projects specifications into the exact structure consumed by
 * ProductFilterEngine & ProductSearchEngine (Phase 06.1–06.4) plus structured
 * `customFieldMeta` (Phase 08.3) preserving numeric value separately from unit,
 * stable option IDs, and explicit false booleans.
 */
export function buildFilterableSpecificationsPayload(
  specs: ProductSpecificationsState,
  definitions: readonly AttributeFieldDefinition[] = [],
): {
  brand?: string;
  modelNumber?: string;
  capacity?: string;
  size?: string;
  material?: string;
  compatibleModels?: string[];
  customAttributes?: Record<string, string | string[]>;
  customFieldMeta?: Record<string, CustomFieldMetaPayload>;
} {
  const payload: ReturnType<typeof buildFilterableSpecificationsPayload> = {};
  const defByKey = new Map<string, AttributeFieldDefinition>();
  for (const def of definitions) {
    defByKey.set(def.id, def);
  }

  if (specs.brand.trim()) payload.brand = specs.brand.trim();
  if (specs.modelNumber.trim()) payload.modelNumber = specs.modelNumber.trim();
  const cap = formatMeasurementDisplay(specs.capacity);
  if (cap) payload.capacity = cap;
  const sz = formatMeasurementDisplay(specs.size);
  if (sz) payload.size = sz;
  if (specs.material.trim()) payload.material = specs.material.trim();
  if (specs.compatibleModels.length > 0) {
    payload.compatibleModels = specs.compatibleModels.map((entry) =>
      `${entry.brand.trim()} ${entry.modelNumber.trim()}`.trim(),
    );
  }

  const customOut: Record<string, string | string[]> = {};
  const metaOut: Record<string, CustomFieldMetaPayload> = {};

  // Capture core measurement metadata when definitions exist.
  const recordCoreMeasurementMeta = (
    key: "capacity" | "size",
    mv: MeasurementValue,
  ) => {
    const val = mv.value.trim();
    if (!val) return;
    const def = defByKey.get(key);
    if (!def?.fieldId) return;
    metaOut[key] = {
      fieldId: def.fieldId,
      attributeKey: key,
      value: val,
      unit: mv.unit || def.unit || null,
      numericValue: parseFiniteNumeric(val),
    };
  };
  recordCoreMeasurementMeta("capacity", specs.capacity);
  recordCoreMeasurementMeta("size", specs.size);

  if (specs.material.trim()) {
    const matDef = defByKey.get("material");
    if (matDef?.fieldId) {
      const matchedOpt = matDef.optionItems?.find(
        (o) =>
          o.label.trim().toLowerCase() === specs.material.trim().toLowerCase(),
      );
      metaOut["material"] = {
        fieldId: matDef.fieldId,
        attributeKey: "material",
        value: specs.material.trim(),
        ...(matchedOpt ? { optionIds: [matchedOpt.id] } : {}),
      };
    }
  }

  for (const [key, val] of Object.entries(specs.customAttributes)) {
    const def = defByKey.get(key);
    if (typeof val === "string" && val.trim()) {
      const trimmed = val.trim();
      customOut[key] = trimmed;
      if (def) {
        const optionMatch =
          def.type === "dropdown"
            ? def.optionItems?.find(
                (o) => o.label.trim().toLowerCase() === trimmed.toLowerCase(),
              )
            : undefined;
        metaOut[key] = {
          fieldId: def.fieldId,
          attributeKey: key,
          value: trimmed,
          ...(def.type === "number" || def.type === "decimal"
            ? {
                unit: def.unit ?? null,
                numericValue: parseFiniteNumeric(trimmed),
              }
            : {}),
          ...(optionMatch ? { optionIds: [optionMatch.id] } : {}),
        };
      }
    } else if (typeof val === "boolean") {
      customOut[key] = val ? "Yes" : "No";
      metaOut[key] = {
        fieldId: def?.fieldId,
        attributeKey: key,
        booleanValue: val,
        value: val ? "Yes" : "No",
      };
    } else if (Array.isArray(val) && val.length > 0) {
      customOut[key] = [...val];
      if (def?.optionItems) {
        const optIds = val
          .map(
            (label) =>
              def.optionItems?.find(
                (o) =>
                  o.label.trim().toLowerCase() === label.trim().toLowerCase(),
              )?.id,
          )
          .filter((id): id is string => Boolean(id));
        if (optIds.length > 0) {
          metaOut[key] = {
            fieldId: def.fieldId,
            attributeKey: key,
            optionIds: optIds,
          };
        }
      }
    } else if (
      typeof val === "object" &&
      val !== null &&
      "value" in val &&
      val.value.trim()
    ) {
      customOut[key] = formatMeasurementDisplay(val);
      metaOut[key] = {
        fieldId: def?.fieldId,
        attributeKey: key,
        value: val.value.trim(),
        unit: val.unit || def?.unit || null,
        numericValue: parseFiniteNumeric(val.value),
      };
    }
  }
  if (Object.keys(customOut).length > 0) {
    payload.customAttributes = customOut;
  }
  if (Object.keys(metaOut).length > 0) {
    payload.customFieldMeta = metaOut;
  }
  return payload;
}

export function hasSpecificationChanges(
  current: ProductSpecificationsState,
  initial: ProductSpecificationsState,
): boolean {
  if (current.brand.trim() !== initial.brand.trim()) return true;
  if (current.modelNumber.trim() !== initial.modelNumber.trim()) return true;
  if (current.material.trim() !== initial.material.trim()) return true;
  if (
    current.capacity.value.trim() !== initial.capacity.value.trim() ||
    (current.capacity.value.trim() &&
      current.capacity.unit !== initial.capacity.unit)
  ) {
    return true;
  }
  if (
    current.size.value.trim() !== initial.size.value.trim() ||
    (current.size.value.trim() && current.size.unit !== initial.size.unit)
  ) {
    return true;
  }
  if (current.compatibleModels.length !== initial.compatibleModels.length) {
    return true;
  }
  for (let i = 0; i < current.compatibleModels.length; i++) {
    const a = current.compatibleModels[i]!;
    const b = initial.compatibleModels[i]!;
    if (a.brand !== b.brand || a.modelNumber !== b.modelNumber) return true;
  }
  return (
    JSON.stringify(current.customAttributes) !==
    JSON.stringify(initial.customAttributes)
  );
}
