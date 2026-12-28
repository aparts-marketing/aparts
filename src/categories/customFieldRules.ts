import type {
  CustomFieldOption,
  CustomFieldRecord,
  CustomFieldType,
  ProductCustomFieldMeta,
  SubcategoryRecord,
} from "../data/apartsDb.ts";
import { normalize } from "../model.ts";
import type {
  AttributeFieldDefinition,
  AttributeFieldType,
} from "../products/CategoryAttributeConfig.ts";
import {
  DEFAULT_ATTRIBUTE_DEFINITIONS,
  SAMPLE_MATERIAL_OPTIONS,
} from "../products/CategoryAttributeConfig.ts";

/**
 * Pure business logic for Custom Fields & Dynamic Specifications (Phase 08.3).
 *
 * Keeps zero React/DOM/Lucide imports so unit tests run directly under Node.
 */

export const MAX_FIELD_NAME_LENGTH = 60;
export const MAX_OPTION_LABEL_LENGTH = 60;
export const MAX_UNIT_LENGTH = 16;
export const MAX_PLACEHOLDER_LENGTH = 80;
export const MAX_HELPER_TEXT_LENGTH = 160;

export interface CustomFieldTypeMeta {
  id: CustomFieldType;
  label: string;
  example: string;
  supportsUnit: boolean;
  supportsOptions: boolean;
  isNumeric: boolean;
}

export const CUSTOM_FIELD_TYPES: readonly CustomFieldTypeMeta[] = [
  {
    id: "text",
    label: "Short Text",
    example: "Belt Number",
    supportsUnit: false,
    supportsOptions: false,
    isNumeric: false,
  },
  {
    id: "textarea",
    label: "Long Text",
    example: "Technical Description",
    supportsUnit: false,
    supportsOptions: false,
    isNumeric: false,
  },
  {
    id: "number",
    label: "Number",
    example: "RPM, Teeth Count",
    supportsUnit: true,
    supportsOptions: false,
    isNumeric: true,
  },
  {
    id: "decimal",
    label: "Decimal Number",
    example: "Diameter, Thickness",
    supportsUnit: true,
    supportsOptions: false,
    isNumeric: true,
  },
  {
    id: "dropdown",
    label: "Single Select",
    example: "Copper / Aluminium",
    supportsUnit: false,
    supportsOptions: true,
    isNumeric: false,
  },
  {
    id: "multiselect",
    label: "Multiple Select",
    example: "Compatible Brands",
    supportsUnit: false,
    supportsOptions: true,
    isNumeric: false,
  },
  {
    id: "boolean",
    label: "Yes / No",
    example: "Waterproof",
    supportsUnit: false,
    supportsOptions: false,
    isNumeric: false,
  },
  {
    id: "measurement",
    label: "Measurement",
    example: "6 mm, 220 V, 1.5 L",
    supportsUnit: true,
    supportsOptions: false,
    isNumeric: true,
  },
];

export const CUSTOM_FIELD_TYPE_LABELS: Readonly<
  Record<CustomFieldType, string>
> = {
  text: "Short Text",
  textarea: "Long Text",
  number: "Number",
  decimal: "Decimal Number",
  dropdown: "Single Select",
  multiselect: "Multiple Select",
  boolean: "Yes / No",
  measurement: "Measurement",
};

export const COMMON_CUSTOM_FIELD_UNITS: readonly string[] = [
  "mm",
  "cm",
  "m",
  "inch",
  "g",
  "kg",
  "ml",
  "L",
  "W",
  "kW",
  "V",
  "A",
  "Hz",
  "RPM",
  "µF",
  "Ω",
  "HP",
  "Ton",
];

/**
 * Standard product fields that custom fields must never duplicate.
 */
export const RESERVED_STANDARD_FIELD_KEYS: ReadonlySet<string> = new Set([
  "brand",
  "model number",
  "modelnumber",
  "compatible models",
  "compatiblemodels",
  "product name",
  "productname",
  "sku",
  "category",
  "subcategory",
  "purchase price",
  "wholesale price",
  "retail price",
  "stock",
  "opening stock",
]);

export function isNumericFieldType(type: CustomFieldType): boolean {
  return type === "number" || type === "decimal" || type === "measurement";
}

export function isOptionFieldType(type: CustomFieldType): boolean {
  return type === "dropdown" || type === "multiselect";
}

export function supportsUnitFieldType(type: CustomFieldType): boolean {
  return type === "measurement" || type === "number" || type === "decimal";
}

export function normalizeFieldName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function normalizeFieldNameKey(raw: string): string {
  return normalize(normalizeFieldName(raw));
}

export function normalizeOptionLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function normalizeOptionLabelKey(raw: string): string {
  return normalize(normalizeOptionLabel(raw));
}

export function normalizeUnitValue(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().replace(/\s+/g, " ");
}

function slugifyToken(raw: string): string {
  const cleaned = raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "field";
}

export function toAttributeKey(name: string): string {
  const words = name
    .normalize("NFKC")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "customField";
  return words
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx === 0) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join("");
}

export function toStableFieldId(
  categoryId: string,
  subcategoryId: string | null,
  attributeKey: string,
  existingIds: ReadonlySet<string> = new Set(),
): string {
  const scopePrefix = subcategoryId ? `${subcategoryId}` : `${categoryId}`;
  const base = `${scopePrefix}__${slugifyToken(attributeKey)}`;
  if (!existingIds.has(base)) return base;
  let counter = 2;
  while (existingIds.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function toStableOptionId(
  fieldId: string,
  label: string,
  existingIds: ReadonlySet<string> = new Set(),
): string {
  const base = `${fieldId}--opt-${slugifyToken(label)}`;
  if (!existingIds.has(base)) return base;
  let counter = 2;
  while (existingIds.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function buildSeedOptions(
  fieldId: string,
  labels: readonly string[],
): CustomFieldOption[] {
  const seen = new Set<string>();
  const usedIds = new Set<string>();
  const out: CustomFieldOption[] = [];
  for (let i = 0; i < labels.length; i++) {
    const label = normalizeOptionLabel(labels[i]!);
    const labelKey = normalizeOptionLabelKey(label);
    if (!labelKey || seen.has(labelKey)) continue;
    seen.add(labelKey);
    const id = toStableOptionId(fieldId, label, usedIds);
    usedIds.add(id);
    out.push({
      id,
      label,
      labelKey,
      displayOrder: out.length * 10,
      archived: false,
    });
  }
  return out;
}

export interface SeedCustomFieldDefinition {
  id: string;
  attributeKey: string;
  categoryId: string;
  subcategoryId: string | null;
  name: string;
  type: CustomFieldType;
  unit?: string | null;
  units?: readonly string[];
  options?: readonly string[];
  allowCustomOption?: boolean;
  allowFractions?: boolean;
  placeholder?: string | null;
  helperText?: string | null;
  showInPreview?: boolean;
  searchable?: boolean;
  filterable?: boolean;
  displayOrder: number;
  isCoreField?: boolean;
}

function buildMigratedDefaultSeeds(): SeedCustomFieldDefinition[] {
  const out: SeedCustomFieldDefinition[] = [];
  const existingScopeNameKeys = new Set<string>();

  const pushSeed = (seed: SeedCustomFieldDefinition) => {
    const key = `${seed.categoryId}::${seed.subcategoryId ?? ""}::${normalizeFieldNameKey(seed.name)}`;
    if (existingScopeNameKeys.has(key)) return;
    existingScopeNameKeys.add(key);
    out.push(seed);
  };

  // 1. Migrate existing Phase 07.4 static attribute configs without duplication.
  for (const def of DEFAULT_ATTRIBUTE_DEFINITIONS) {
    const cats = def.categoryIds ?? [];
    for (const categoryId of cats) {
      const id = `${categoryId}__${slugifyToken(def.id)}`;
      pushSeed({
        id,
        attributeKey: def.id,
        categoryId,
        subcategoryId: null,
        name: def.label,
        type: def.type as CustomFieldType,
        unit: def.units?.[0] ?? null,
        units: def.units ? [...def.units] : undefined,
        options: def.options ? [...def.options] : undefined,
        allowCustomOption: def.allowCustomOption ?? false,
        allowFractions: def.allowFractions ?? false,
        placeholder: def.placeholder ?? null,
        helperText: def.helperText ?? null,
        showInPreview: true,
        searchable: true,
        filterable: true,
        displayOrder: def.displayOrder,
        isCoreField: def.isCoreField ?? false,
      });
    }
  }

  // 2. Realistic Phase 08.3 sample configurations for appliance spare parts.
  // Mixer Grinder -> Motor
  pushSeed({
    id: "mixer-grinder--motor__wattage",
    attributeKey: "wattage",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--motor",
    name: "Wattage",
    type: "measurement",
    unit: "W",
    units: ["W", "kW"],
    placeholder: "e.g. 500 or 750",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 10,
  });
  pushSeed({
    id: "mixer-grinder--motor__voltage",
    attributeKey: "voltage",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--motor",
    name: "Voltage",
    type: "measurement",
    unit: "V",
    units: ["V"],
    placeholder: "e.g. 220",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 20,
  });
  pushSeed({
    id: "mixer-grinder--motor__rpm",
    attributeKey: "rpm",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--motor",
    name: "RPM",
    type: "number",
    unit: "RPM",
    units: ["RPM"],
    placeholder: "e.g. 18000",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 30,
  });
  pushSeed({
    id: "mixer-grinder--motor__winding-type",
    attributeKey: "windingType",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--motor",
    name: "Winding Type",
    type: "dropdown",
    options: ["Copper", "Aluminium"],
    placeholder: "Select winding type",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 40,
  });
  pushSeed({
    id: "mixer-grinder--motor__shaft-diameter",
    attributeKey: "shaftDiameter",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--motor",
    name: "Shaft Diameter",
    type: "measurement",
    unit: "mm",
    units: ["mm", "inch"],
    allowFractions: true,
    placeholder: "e.g. 6 or 8",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 50,
  });

  // Mixer Grinder -> Coupler
  pushSeed({
    id: "mixer-grinder--coupler__diameter",
    attributeKey: "diameter",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--coupler",
    name: "Diameter",
    type: "measurement",
    unit: "mm",
    units: ["mm", "cm"],
    placeholder: "e.g. 32",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 10,
  });
  pushSeed({
    id: "mixer-grinder--coupler__teeth-count",
    attributeKey: "teethCount",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--coupler",
    name: "Teeth Count",
    type: "number",
    placeholder: "e.g. 6 or 12",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 20,
  });
  pushSeed({
    id: "mixer-grinder--coupler__material",
    attributeKey: "material",
    categoryId: "mixer-grinder",
    subcategoryId: "mixer-grinder--coupler",
    name: "Material",
    type: "dropdown",
    options: ["Nylon", "Rubber", "Plastic", ...SAMPLE_MATERIAL_OPTIONS],
    allowCustomOption: true,
    placeholder: "Select material",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 30,
    isCoreField: true,
  });

  // Washing Machine -> Belt
  pushSeed({
    id: "washing-machine--belt__belt-number",
    attributeKey: "beltNumber",
    categoryId: "washing-machine",
    subcategoryId: "washing-machine--belt",
    name: "Belt Number",
    type: "text",
    placeholder: "e.g. M-18, O-540",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 10,
  });
  pushSeed({
    id: "washing-machine--belt__length",
    attributeKey: "length",
    categoryId: "washing-machine",
    subcategoryId: "washing-machine--belt",
    name: "Length",
    type: "measurement",
    unit: "mm",
    units: ["mm", "cm", "inch"],
    allowFractions: true,
    placeholder: "e.g. 540",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 20,
  });
  pushSeed({
    id: "washing-machine--belt__width",
    attributeKey: "width",
    categoryId: "washing-machine",
    subcategoryId: "washing-machine--belt",
    name: "Width",
    type: "measurement",
    unit: "mm",
    units: ["mm", "cm"],
    placeholder: "e.g. 10",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 30,
  });
  pushSeed({
    id: "washing-machine--belt__belt-type",
    attributeKey: "beltType",
    categoryId: "washing-machine",
    subcategoryId: "washing-machine--belt",
    name: "Belt Type",
    type: "dropdown",
    options: ["V-Belt", "Ribbed Belt", "Flat Belt", "Cogged Belt"],
    placeholder: "Select belt type",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 40,
  });

  // Refrigerator -> Compressor (inherits Capacity, Refrigerant Type, Voltage from Refrigerator!)
  pushSeed({
    id: "refrigerator--compressor__horsepower",
    attributeKey: "horsepower",
    categoryId: "refrigerator",
    subcategoryId: "refrigerator--compressor",
    name: "Horsepower",
    type: "measurement",
    unit: "HP",
    units: ["HP", "W"],
    allowFractions: true,
    placeholder: "e.g. 1/6 or 1/4",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 10,
  });

  // Fan -> Capacitor
  pushSeed({
    id: "fan--capacitor__capacitance",
    attributeKey: "capacitance",
    categoryId: "fan",
    subcategoryId: "fan--capacitor",
    name: "Capacitance",
    type: "measurement",
    unit: "µF",
    units: ["µF"],
    placeholder: "e.g. 2.5 or 3.15",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 10,
  });
  pushSeed({
    id: "fan--capacitor__voltage",
    attributeKey: "voltage",
    categoryId: "fan",
    subcategoryId: "fan--capacitor",
    name: "Voltage",
    type: "measurement",
    unit: "V",
    units: ["V"],
    placeholder: "e.g. 440",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 20,
  });
  pushSeed({
    id: "fan--capacitor__capacitor-type",
    attributeKey: "capacitorType",
    categoryId: "fan",
    subcategoryId: "fan--capacitor",
    name: "Capacitor Type",
    type: "dropdown",
    options: ["Running", "Starting", "Dual Run"],
    placeholder: "Select capacitor type",
    showInPreview: true,
    searchable: true,
    filterable: true,
    displayOrder: 30,
  });

  return out;
}

export const DEFAULT_SEED_CUSTOM_FIELDS: readonly SeedCustomFieldDefinition[] =
  buildMigratedDefaultSeeds();

export function buildSeedCustomFieldRecords(
  nowIso: string = new Date(0).toISOString(),
): CustomFieldRecord[] {
  return DEFAULT_SEED_CUSTOM_FIELDS.map((seed) => ({
    id: seed.id,
    attributeKey: seed.attributeKey,
    categoryId: seed.categoryId,
    subcategoryId: seed.subcategoryId,
    name: seed.name,
    nameKey: normalizeFieldNameKey(seed.name),
    type: seed.type,
    unit: seed.unit ?? null,
    units: seed.units ? [...seed.units] : undefined,
    options: seed.options ? buildSeedOptions(seed.id, seed.options) : undefined,
    allowCustomOption: seed.allowCustomOption ?? false,
    allowFractions: seed.allowFractions ?? false,
    placeholder: seed.placeholder ?? null,
    helperText: seed.helperText ?? null,
    showInPreview: seed.showInPreview ?? true,
    searchable: seed.searchable ?? true,
    filterable: seed.filterable ?? true,
    displayOrder: seed.displayOrder,
    archived: false,
    isDefault: true,
    isCoreField: seed.isCoreField ?? false,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

export interface ProductSpecLike {
  categoryId?: string | null;
  subcategoryId?: string | null;
  capacity?: string;
  size?: string;
  material?: string;
  customAttributes?: Readonly<Record<string, string | readonly string[]>>;
  customFieldMeta?: Readonly<Record<string, ProductCustomFieldMeta>>;
}

function isNonEmptySpecValue(
  value: string | readonly string[] | undefined,
): boolean {
  if (value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return value.length > 0;
}

/**
 * Counts how many products in the field's scope currently hold a saved value
 * for this custom field (including explicit `false` booleans).
 */
export function countProductsUsingCustomField(
  field: CustomFieldRecord,
  products: readonly ProductSpecLike[],
): number {
  let count = 0;
  for (let i = 0; i < products.length; i++) {
    const product = products[i]!;
    if (product.categoryId !== field.categoryId) continue;
    if (
      field.subcategoryId !== null &&
      product.subcategoryId !== field.subcategoryId
    ) {
      continue;
    }

    const meta =
      product.customFieldMeta?.[field.id] ??
      product.customFieldMeta?.[field.attributeKey];
    if (meta) {
      const hasMetaValue =
        typeof meta.booleanValue === "boolean" ||
        (typeof meta.value === "string" && meta.value.trim().length > 0) ||
        (Array.isArray(meta.optionIds) && meta.optionIds.length > 0);
      if (hasMetaValue) {
        count += 1;
        continue;
      }
    }

    if (field.attributeKey === "capacity" && product.capacity?.trim()) {
      count += 1;
    } else if (field.attributeKey === "size" && product.size?.trim()) {
      count += 1;
    } else if (field.attributeKey === "material" && product.material?.trim()) {
      count += 1;
    } else if (
      isNonEmptySpecValue(product.customAttributes?.[field.attributeKey])
    ) {
      count += 1;
    }
  }
  return count;
}

export interface EffectiveCustomFieldEntry {
  field: CustomFieldRecord;
  /** True when the field is defined at category level and inherited by a selected subcategory. */
  isInherited: boolean;
}

/**
 * Returns active fields applicable to `(categoryId, subcategoryId)` sorted by
 * displayOrder: category-level inherited fields first, then subcategory-specific
 * fields (deduplicated by `attributeKey` so subcategory override wins safely).
 */
export function getEffectiveCustomFields(
  categoryId: string | null,
  subcategoryId: string | null,
  fields: readonly CustomFieldRecord[],
  options: { includeArchived?: boolean } = {},
): EffectiveCustomFieldEntry[] {
  if (!categoryId) return [];
  const includeArchived = options.includeArchived ?? false;

  const categoryLevel = fields
    .filter(
      (f) =>
        f.categoryId === categoryId &&
        f.subcategoryId === null &&
        (includeArchived || !f.archived),
    )
    .sort(
      (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
    );

  if (!subcategoryId) {
    return categoryLevel.map((field) => ({ field, isInherited: false }));
  }

  const subLevel = fields
    .filter(
      (f) =>
        f.categoryId === categoryId &&
        f.subcategoryId === subcategoryId &&
        (includeArchived || !f.archived),
    )
    .sort(
      (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
    );

  const subAttrKeys = new Set(subLevel.map((f) => f.attributeKey));
  const inherited = categoryLevel
    .filter((f) => !subAttrKeys.has(f.attributeKey))
    .map((field) => ({ field, isInherited: true }));

  const specific = subLevel.map((field) => ({ field, isInherited: false }));
  return [...inherited, ...specific];
}

/**
 * Projects persisted CustomFieldRecords into `AttributeFieldDefinition[]`
 * consumed by the existing Phase 07.4 `useProductAttributes` & `DynamicAttributeRenderer`.
 */
export function projectCustomFieldsToAttributeDefinitions(
  fields: readonly CustomFieldRecord[],
  categoryId: string | null,
  subcategoryId: string | null,
): AttributeFieldDefinition[] {
  const effective = getEffectiveCustomFields(categoryId, subcategoryId, fields);
  return effective.map(({ field, isInherited }, idx) => {
    const orderedOpts = field.options
      ? [...field.options].sort((a, b) => a.displayOrder - b.displayOrder)
      : undefined;
    const activeOptLabels = orderedOpts
      ?.filter((o) => !o.archived)
      .map((o) => o.label);
    const units =
      field.units && field.units.length > 0
        ? [...field.units]
        : field.unit
          ? [field.unit]
          : undefined;

    return {
      id: field.attributeKey,
      fieldId: field.id,
      label: field.name,
      type: field.type as AttributeFieldType,
      categoryIds: [field.categoryId],
      subcategoryIds: field.subcategoryId ? [field.subcategoryId] : undefined,
      options: activeOptLabels,
      optionItems: orderedOpts?.map((o) => ({
        id: o.id,
        label: o.label,
        archived: o.archived,
      })),
      unit: field.unit ?? units?.[0] ?? undefined,
      units,
      allowCustomOption: field.allowCustomOption ?? false,
      allowFractions: field.allowFractions ?? false,
      placeholder: field.placeholder ?? undefined,
      helperText: field.helperText ?? undefined,
      showInPreview: field.showInPreview,
      searchable: field.searchable,
      filterable: field.filterable,
      isInherited,
      isCustomField: true,
      displayOrder: idx * 10 + (isInherited ? 0 : 1000),
      archived: field.archived,
      isCoreField: field.isCoreField ?? false,
    };
  });
}

/**
 * Checks whether a proposed field name collides with a reserved standard product
 * field or with another field inside the effective `(categoryId, subcategoryId)` scope.
 */
export function validateCustomFieldInput(
  input: {
    id?: string;
    categoryId: string;
    subcategoryId: string | null;
    name: string;
    type: CustomFieldType;
    unit?: string | null;
    units?: readonly string[];
    options?: readonly { id: string; label: string; archived?: boolean }[];
  },
  existingFields: readonly CustomFieldRecord[],
  options: {
    affectedProductCount?: number;
    previousField?: CustomFieldRecord | null;
  } = {},
): {
  nameError?: string;
  optionsError?: string;
  typeError?: string;
  unitError?: string;
} {
  const errors: {
    nameError?: string;
    optionsError?: string;
    typeError?: string;
    unitError?: string;
  } = {};

  const trimmedName = normalizeFieldName(input.name);
  if (!trimmedName) {
    errors.nameError = "Field name is required.";
  } else if (trimmedName.length > MAX_FIELD_NAME_LENGTH) {
    errors.nameError = `Field name must be ${MAX_FIELD_NAME_LENGTH} characters or less.`;
  } else {
    const nameKey = normalizeFieldNameKey(trimmedName);
    if (RESERVED_STANDARD_FIELD_KEYS.has(nameKey)) {
      errors.nameError = `"${trimmedName}" is already a standard product field.`;
    } else {
      // Prevent duplicate field names inside the effective category + subcategory combination.
      for (const existing of existingFields) {
        if (input.id && existing.id === input.id) continue;
        if (existing.categoryId !== input.categoryId) continue;
        if (existing.nameKey !== nameKey) continue;

        if (input.subcategoryId === null) {
          // Category-level conflicts with same category-level OR any subcategory in this category.
          if (existing.subcategoryId === null) {
            errors.nameError = `A field named "${existing.name}" already exists in this category.`;
            break;
          }
          errors.nameError = `A subcategory already defines "${existing.name}".`;
          break;
        } else {
          // Subcategory-level conflicts with inherited category-level OR same subcategory.
          if (existing.subcategoryId === null) {
            errors.nameError = `"${existing.name}" is already inherited from this category.`;
            break;
          }
          if (existing.subcategoryId === input.subcategoryId) {
            errors.nameError = `A field named "${existing.name}" already exists in this subcategory.`;
            break;
          }
        }
      }
    }
  }

  // Validate options for dropdown / multiselect.
  if (isOptionFieldType(input.type)) {
    const opts = input.options ?? [];
    const seen = new Set<string>();
    for (const opt of opts) {
      const label = normalizeOptionLabel(opt.label);
      if (!label) {
        errors.optionsError = "Option labels cannot be empty.";
        break;
      }
      if (label.length > MAX_OPTION_LABEL_LENGTH) {
        errors.optionsError = `Option "${label.slice(0, 20)}..." is too long.`;
        break;
      }
      const key = normalizeOptionLabelKey(label);
      if (seen.has(key)) {
        errors.optionsError = `Duplicate option "${label}".`;
        break;
      }
      seen.add(key);
    }
  }

  // Validate unit length if supplied.
  if (supportsUnitFieldType(input.type)) {
    const unit = normalizeUnitValue(input.unit);
    if (unit.length > MAX_UNIT_LENGTH) {
      errors.unitError = `Unit must be ${MAX_UNIT_LENGTH} characters or less.`;
    }
  }

  // Restrict incompatible type / unit changes when existing products hold saved values.
  const affected = options.affectedProductCount ?? 0;
  const prev = options.previousField;
  if (prev && affected > 0) {
    if (prev.type !== input.type) {
      const compatibleTypeChange =
        (prev.type === "text" && input.type === "textarea") ||
        (prev.type === "textarea" && input.type === "text") ||
        (prev.type === "number" && input.type === "decimal");
      if (!compatibleTypeChange) {
        errors.typeError = `Field type cannot be changed because ${affected} ${affected === 1 ? "product uses" : "products use"} this field.`;
      }
    }

    if (supportsUnitFieldType(prev.type)) {
      const prevUnit = normalizeUnitValue(prev.unit ?? prev.units?.[0]);
      const nextUnit = normalizeUnitValue(input.unit ?? input.units?.[0]);
      if (prevUnit && nextUnit !== prevUnit) {
        // Allow adding alternate units to measurement fields, but never silently change the saved primary unit.
        errors.unitError = `Primary unit "${prevUnit}" is locked because ${affected} ${affected === 1 ? "product has" : "products have"} saved values.`;
      }
    }
  }

  return errors;
}

export function validateOptionLabel(
  rawLabel: string,
  existingOptions: readonly { id: string; label: string }[],
  excludeOptionId?: string,
): string | undefined {
  const trimmed = normalizeOptionLabel(rawLabel);
  if (!trimmed) return "Enter an option label.";
  if (trimmed.length > MAX_OPTION_LABEL_LENGTH) {
    return `Option must be ${MAX_OPTION_LABEL_LENGTH} characters or less.`;
  }
  const key = normalizeOptionLabelKey(trimmed);
  const dup = existingOptions.find(
    (opt) =>
      opt.id !== excludeOptionId && normalizeOptionLabelKey(opt.label) === key,
  );
  if (dup) return `"${dup.label}" already exists.`;
  return undefined;
}

export function reorderItems<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved!);
  return next;
}

export function moveItemById<T extends { id: string }>(
  items: readonly T[],
  id: string,
  direction: "up" | "down",
): T[] {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return [...items];
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= items.length) return [...items];
  return reorderItems(items, index, target);
}

export interface ResolvedProductSpecDisplay {
  fieldId: string;
  attributeKey: string;
  label: string;
  displayValue: string;
  isInherited: boolean;
  showInPreview: boolean;
  searchable: boolean;
}

/**
 * Resolves live display values for a product's custom specifications using
 * persisted CustomFieldRecords (honoring renamed option labels via stable IDs,
 * preserving archived option selections, never converting saved units, and
 * rendering `false` explicitly as "No").
 */
export function resolveProductFieldDisplayValues(
  product: ProductSpecLike,
  fields: readonly CustomFieldRecord[],
  options: { previewOnly?: boolean; searchableOnly?: boolean } = {},
): ResolvedProductSpecDisplay[] {
  if (!product.categoryId) return [];
  const effective = getEffectiveCustomFields(
    product.categoryId,
    product.subcategoryId ?? null,
    fields,
    { includeArchived: true },
  );

  const out: ResolvedProductSpecDisplay[] = [];
  for (const { field, isInherited } of effective) {
    if (options.previewOnly && !field.showInPreview) continue;
    if (options.searchableOnly && !field.searchable) continue;

    const meta =
      product.customFieldMeta?.[field.id] ??
      product.customFieldMeta?.[field.attributeKey];
    let displayValue = "";

    if (meta) {
      if (field.type === "boolean" && typeof meta.booleanValue === "boolean") {
        displayValue = meta.booleanValue ? "Yes" : "No";
      } else if (
        isOptionFieldType(field.type) &&
        Array.isArray(meta.optionIds) &&
        meta.optionIds.length > 0 &&
        field.options
      ) {
        const optById = new Map(field.options.map((o) => [o.id, o]));
        const labels = meta.optionIds
          .map((optId) => optById.get(optId)?.label)
          .filter((l): l is string => Boolean(l));
        if (labels.length > 0) {
          displayValue = labels.join(", ");
        }
      } else if (
        supportsUnitFieldType(field.type) &&
        typeof meta.value === "string" &&
        meta.value.trim()
      ) {
        const recordedUnit = meta.unit ?? "";
        displayValue = recordedUnit
          ? `${meta.value.trim()} ${recordedUnit}`
          : meta.value.trim();
      } else if (typeof meta.value === "string" && meta.value.trim()) {
        displayValue = meta.value.trim();
      }
    }

    if (!displayValue) {
      if (field.attributeKey === "capacity" && product.capacity?.trim()) {
        displayValue = product.capacity.trim();
      } else if (field.attributeKey === "size" && product.size?.trim()) {
        displayValue = product.size.trim();
      } else if (
        field.attributeKey === "material" &&
        product.material?.trim()
      ) {
        displayValue = product.material.trim();
      } else {
        const fallback = product.customAttributes?.[field.attributeKey];
        if (typeof fallback === "string" && fallback.trim()) {
          displayValue = fallback.trim();
        } else if (Array.isArray(fallback) && fallback.length > 0) {
          displayValue = fallback.join(", ");
        }
      }
    }

    if (!displayValue) continue;
    out.push({
      fieldId: field.id,
      attributeKey: field.attributeKey,
      label: field.name,
      displayValue,
      isInherited,
      showInPreview: field.showInPreview,
      searchable: field.searchable,
    });
  }

  return out;
}

/**
 * Extracts only the custom field values allowed to be indexed in search
 * (`searchable === true`). Never indexes private notes or financial costs.
 */
export function buildSearchableCustomAttributes(
  product: ProductSpecLike,
  fields: readonly CustomFieldRecord[],
): string[] {
  const resolved = resolveProductFieldDisplayValues(product, fields, {
    searchableOnly: true,
  });
  return resolved.map((item) => item.displayValue);
}

export function getScopeLabel(
  field: CustomFieldRecord,
  subcategoryById: ReadonlyMap<string, SubcategoryRecord>,
): string {
  if (!field.subcategoryId) return "Category-level";
  const sub = subcategoryById.get(field.subcategoryId);
  return sub ? sub.name : "Subcategory";
}

export interface CustomFieldFormDraft {
  name: string;
  type: CustomFieldType;
  subcategoryId: string | null;
  unit: string;
  units: string[];
  options: CustomFieldOption[];
  placeholder: string;
  helperText: string;
  showInPreview: boolean;
  searchable: boolean;
  filterable: boolean;
}

export function hasCustomFieldFormChanges(
  current: CustomFieldFormDraft,
  initial: CustomFieldFormDraft,
): boolean {
  if (current.name.trim() !== initial.name.trim()) return true;
  if (current.type !== initial.type) return true;
  if (current.subcategoryId !== initial.subcategoryId) return true;
  if (current.unit.trim() !== initial.unit.trim()) return true;
  if (current.placeholder.trim() !== initial.placeholder.trim()) return true;
  if (current.helperText.trim() !== initial.helperText.trim()) return true;
  if (current.showInPreview !== initial.showInPreview) return true;
  if (current.searchable !== initial.searchable) return true;
  if (current.filterable !== initial.filterable) return true;
  if (current.units.join("|") !== initial.units.join("|")) return true;
  if (JSON.stringify(current.options) !== JSON.stringify(initial.options)) {
    return true;
  }
  return false;
}
