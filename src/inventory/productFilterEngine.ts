import {
  evaluateProductStock,
  isStockConfigured,
  MANUAL_STOCK_LEVELS,
  type ManualStockLevel,
  type StockAlertProduct,
} from "../home/stockAlerts.ts";
import { normalizeMeasurements, normalizeSearchText } from "./productSearch.ts";

export const STOCK_STATUS_FILTER_VALUES = [
  "available",
  "low_stock",
  "out_of_stock",
  "not_set",
  "review_required",
] as const;

export type StockStatusFilterValue =
  (typeof STOCK_STATUS_FILTER_VALUES)[number];

export const STOCK_TRACKING_FILTER_VALUES = [
  "all",
  "counted",
  "manual",
] as const;

export type StockTrackingFilterValue =
  (typeof STOCK_TRACKING_FILTER_VALUES)[number];

export const STOCK_STATUS_FILTER_LABELS: Readonly<
  Record<StockStatusFilterValue, string>
> = {
  available: "Available",
  low_stock: "Low Stock",
  out_of_stock: "Out of Stock",
  not_set: "Stock Not Set",
  review_required: "Review Required",
};

export interface CustomFilterFieldConfig {
  label: string;
  filterable: boolean;
  isNumeric?: boolean;
  unit?: string | null;
}

export interface NumericRangeFilter {
  min?: string;
  max?: string;
}

export interface FilterableProduct extends StockAlertProduct {
  category: string;
  subcategory?: string;
  brand?: string;
  modelNumber?: string;
  compatibleModels?: string | readonly string[];
  capacity?: string;
  size?: string;
  material?: string;
  /** Optional future data-driven custom technical attributes (key -> value(s)). */
  customAttributes?: Readonly<Record<string, string | readonly string[]>>;
  /** Structured metadata preserving numeric value separately from unit, optionIds, and boolean false. */
  customFieldMeta?: Readonly<
    Record<
      string,
      {
        attributeKey: string;
        value?: string;
        unit?: string | null;
        numericValue?: number | null;
        booleanValue?: boolean;
      }
    >
  >;
}

export interface InventoryFilterState {
  categories: string[];
  subcategories: string[];
  brands: string[];
  models: string[];
  capacities: string[];
  sizes: string[];
  materials: string[];
  customAttributes: Record<string, string[]>;
  customNumericRanges?: Record<string, NumericRangeFilter>;
  stockStatuses: StockStatusFilterValue[];
  trackingType: StockTrackingFilterValue;
  manualLevels: ManualStockLevel[];
  /** Preserves Home Low Stock Alerts deep link (?filter=stock-alerts). */
  stockAlertsOnly: boolean;
}

export interface FilterOptionItem {
  value: string;
  label: string;
  count: number;
}

export interface DynamicAttributeOptionGroup {
  key: string;
  label: string;
  options: FilterOptionItem[];
  isNumeric?: boolean;
  unit?: string | null;
}

export interface ExtractedFilterOptions {
  categories: FilterOptionItem[];
  subcategories: FilterOptionItem[];
  /** Map from subcategory normalized value -> set of category values where it appears. */
  subcategoryCategories: ReadonlyMap<string, ReadonlySet<string>>;
  brands: FilterOptionItem[];
  models: FilterOptionItem[];
  capacities: FilterOptionItem[];
  sizes: FilterOptionItem[];
  materials: FilterOptionItem[];
  customAttributes: DynamicAttributeOptionGroup[];
  stockStatuses: Readonly<Record<StockStatusFilterValue, number>>;
  trackingTypes: Readonly<Record<StockTrackingFilterValue, number>>;
  manualLevels: Readonly<Record<ManualStockLevel, number>>;
}

export type ActiveFilterChipGroup =
  | "category"
  | "subcategory"
  | "brand"
  | "model"
  | "capacity"
  | "size"
  | "material"
  | "customAttribute"
  | "customNumericRange"
  | "stockStatus"
  | "trackingType"
  | "manualLevel"
  | "stockAlerts";

export interface ActiveFilterChip {
  id: string;
  group: ActiveFilterChipGroup;
  value: string;
  label: string;
  attrKey?: string;
}

const collator = new Intl.Collator("en", { numeric: true });

export function createEmptyFilterState(
  overrides: Partial<InventoryFilterState> = {},
): InventoryFilterState {
  return {
    categories: [],
    subcategories: [],
    brands: [],
    models: [],
    capacities: [],
    sizes: [],
    materials: [],
    customAttributes: {},
    customNumericRanges: {},
    stockStatuses: [],
    trackingType: "all",
    manualLevels: [],
    stockAlertsOnly: false,
    ...overrides,
  };
}

export function cloneFilterState(
  state: InventoryFilterState,
): InventoryFilterState {
  const customCopy: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(state.customAttributes)) {
    if (v.length > 0) customCopy[k] = [...v];
  }
  const rangeCopy: Record<string, NumericRangeFilter> = {};
  if (state.customNumericRanges) {
    for (const [k, r] of Object.entries(state.customNumericRanges)) {
      if (r.min?.trim() || r.max?.trim()) {
        rangeCopy[k] = {
          ...(r.min?.trim() ? { min: r.min.trim() } : {}),
          ...(r.max?.trim() ? { max: r.max.trim() } : {}),
        };
      }
    }
  }
  return {
    categories: [...state.categories],
    subcategories: [...state.subcategories],
    brands: [...state.brands],
    models: [...state.models],
    capacities: [...state.capacities],
    sizes: [...state.sizes],
    materials: [...state.materials],
    customAttributes: customCopy,
    customNumericRanges: rangeCopy,
    stockStatuses: [...state.stockStatuses],
    trackingType: state.trackingType,
    manualLevels: [...state.manualLevels],
    stockAlertsOnly: state.stockAlertsOnly,
  };
}

/**
 * Normalizes a general text attribute (brand, subcategory, material, custom value)
 * while trimming and collapsing whitespace so "Prestige", "prestige", and
 * " Prestige " deduplicate cleanly.
 */
export function normalizeFilterValue(raw: string): string {
  return raw.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Normalizes measurement attributes (capacity, size) using Phase 06.1 rules so
 * "5 L", "5L", "5 litre", and "5ltr" share canonical key "5l", while preserving
 * decimals ("1.5 L" -> "1.5l") and never confusing "5l" with "15l".
 */
export function normalizeMeasurementFilterKey(raw: string): string {
  const cleaned = normalizeMeasurements(normalizeSearchText(raw));
  return cleaned.replace(/\s+/g, " ").trim();
}

/**
 * Formats a measurement string cleanly for UI display without altering stored data.
 */
export function formatMeasurementDisplay(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  // Insert subtle space between number and single/short unit (e.g. "5L" -> "5 L", "6kg" -> "6 kg")
  const match =
    /^(\d+(?:\.\d+)?)\s*(l|litre|litres|liter|liters|ltr|kg|kilo|g|gm|ml|mm|in|inch|inches|w|v)$/i.exec(
      trimmed,
    );
  if (!match) return trimmed;
  const num = match[1]!;
  const unitLower = match[2]!.toLowerCase();
  if (
    unitLower === "l" ||
    unitLower === "litre" ||
    unitLower === "litres" ||
    unitLower === "liter" ||
    unitLower === "liters" ||
    unitLower === "ltr"
  ) {
    return `${num} L`;
  }
  if (unitLower === "kilo") return `${num} kg`;
  if (unitLower === "gm") return `${num} g`;
  if (unitLower === "w") return `${num} W`;
  if (unitLower === "v") return `${num} V`;
  if (unitLower === "inches") return `${num} inch`;
  return `${num} ${unitLower}`;
}

function normalizeModelKey(raw: string): string {
  return raw.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

function toStringArray(
  value: string | readonly string[] | undefined,
): string[] {
  if (!value) return [];
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  const out: string[] = [];
  for (let i = 0; i < value.length; i++) {
    const trimmed = value[i]?.trim();
    if (trimmed) out.push(trimmed);
  }
  return out;
}

function formatAttributeGroupLabel(rawKey: string): string {
  const spaced = rawKey
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!spaced) return rawKey;
  return spaced.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Computes exact stock classification flags for a single product reusing
 * centralized stockAlerts.ts logic (negative stock never clamped to zero;
 * manual levels never converted to piece counts).
 */
export interface ProductStockFlags {
  available: boolean;
  lowStock: boolean;
  outOfStock: boolean;
  notSet: boolean;
  reviewRequired: boolean;
  isAlert: boolean;
  tracking: "counted" | "manual";
  manualLevel: ManualStockLevel | null;
}

export function getProductStockFlags(
  product: StockAlertProduct,
): ProductStockFlags {
  const tracking = product.stock.mode;
  const configured = isStockConfigured(product);

  if (!configured) {
    return {
      available: false,
      lowStock: false,
      outOfStock: false,
      notSet: true,
      reviewRequired: false,
      isAlert: false,
      tracking,
      manualLevel: null,
    };
  }

  if (product.stock.mode === "counted") {
    const rawQty = Math.trunc(product.stock.qty as number);
    if (rawQty < 0) {
      return {
        available: false,
        lowStock: false,
        outOfStock: false,
        notSet: false,
        reviewRequired: true,
        isAlert: false,
        tracking: "counted",
        manualLevel: null,
      };
    }

    const threshold = Math.max(0, Math.floor(product.stock.lowStockThreshold));
    const outOfStock = rawQty === 0;
    const available = rawQty > 0;
    const lowStock = rawQty > 0 && rawQty <= threshold;
    return {
      available,
      lowStock,
      outOfStock,
      notSet: false,
      reviewRequired: false,
      isAlert: evaluateProductStock(product) !== null,
      tracking: "counted",
      manualLevel: null,
    };
  }

  const level = product.stock.level!;
  const outOfStock = level === "Out of Stock";
  const available = !outOfStock;
  const lowStock = level === "Low" || level === "Very Low";
  return {
    available,
    lowStock,
    outOfStock,
    notSet: false,
    reviewRequired: false,
    isAlert: evaluateProductStock(product) !== null,
    tracking: "manual",
    manualLevel: level,
  };
}

interface IndexedFilterProduct<T extends FilterableProduct> {
  product: T;
  skuKey: string;
  category: string;
  subcategoryKey: string | null;
  subcategoryLabel: string | null;
  brandKey: string | null;
  brandLabel: string | null;
  modelKeys: ReadonlySet<string>;
  modelLabels: ReadonlyMap<string, string>;
  capacityKey: string | null;
  capacityLabel: string | null;
  sizeKey: string | null;
  sizeLabel: string | null;
  materialKey: string | null;
  materialLabel: string | null;
  customAttrs: ReadonlyMap<
    string,
    { label: string; values: ReadonlyMap<string, string> }
  >;
  customNumericValues: ReadonlyMap<string, number>;
  stockFlags: ProductStockFlags;
}

function parseLeadingNumeric(raw: string): number | null {
  const match = /^\s*(\d+(?:\.\d+)?)(?:\s*(?:\/)\s*(\d+))?/.exec(raw);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  if (match[2]) {
    const den = Number(match[2]);
    if (Number.isFinite(den) && den > 0) return num / den;
  }
  return num;
}

function indexFilterProduct<T extends FilterableProduct>(
  product: T,
): IndexedFilterProduct<T> {
  const subcategoryRaw = product.subcategory?.trim();
  const brandRaw = product.brand?.trim();
  const capacityRaw = product.capacity?.trim();
  const sizeRaw = product.size?.trim();
  const materialRaw = product.material?.trim();

  const modelKeys = new Set<string>();
  const modelLabels = new Map<string, string>();
  const registerModel = (raw: string) => {
    const key = normalizeModelKey(raw);
    if (!key) return;
    modelKeys.add(key);
    if (!modelLabels.has(key)) modelLabels.set(key, raw);
  };
  if (product.modelNumber?.trim()) {
    registerModel(product.modelNumber.trim());
  }
  for (const m of toStringArray(product.compatibleModels)) {
    registerModel(m);
  }

  const customAttrs = new Map<
    string,
    { label: string; values: Map<string, string> }
  >();
  const customNumericValues = new Map<string, number>();

  if (product.customFieldMeta) {
    for (const meta of Object.values(product.customFieldMeta)) {
      const key = normalizeFilterValue(meta.attributeKey);
      if (!key) continue;
      if (
        typeof meta.numericValue === "number" &&
        Number.isFinite(meta.numericValue)
      ) {
        customNumericValues.set(key, meta.numericValue);
      } else if (typeof meta.value === "string") {
        const parsed = parseLeadingNumeric(meta.value);
        if (parsed !== null) customNumericValues.set(key, parsed);
      }
    }
  }

  if (product.customAttributes) {
    for (const [rawKey, rawVal] of Object.entries(product.customAttributes)) {
      const key = normalizeFilterValue(rawKey);
      if (!key) continue;
      const items = toStringArray(rawVal);
      if (items.length === 0) continue;
      let group = customAttrs.get(key);
      if (!group) {
        group = {
          label: formatAttributeGroupLabel(rawKey),
          values: new Map<string, string>(),
        };
        customAttrs.set(key, group);
      }
      for (const item of items) {
        const valKey = normalizeFilterValue(item);
        if (valKey && !group.values.has(valKey)) {
          group.values.set(valKey, item);
        }
        if (!customNumericValues.has(key)) {
          const parsed = parseLeadingNumeric(item);
          if (parsed !== null) customNumericValues.set(key, parsed);
        }
      }
    }
  }

  return {
    product,
    skuKey: product.sku.toLowerCase(),
    category: product.category,
    subcategoryKey: subcategoryRaw
      ? normalizeFilterValue(subcategoryRaw)
      : null,
    subcategoryLabel: subcategoryRaw || null,
    brandKey: brandRaw ? normalizeFilterValue(brandRaw) : null,
    brandLabel: brandRaw || null,
    modelKeys,
    modelLabels,
    capacityKey: capacityRaw
      ? normalizeMeasurementFilterKey(capacityRaw)
      : null,
    capacityLabel: capacityRaw ? formatMeasurementDisplay(capacityRaw) : null,
    sizeKey: sizeRaw ? normalizeMeasurementFilterKey(sizeRaw) : null,
    sizeLabel: sizeRaw ? formatMeasurementDisplay(sizeRaw) : null,
    materialKey: materialRaw ? normalizeFilterValue(materialRaw) : null,
    materialLabel: materialRaw || null,
    customAttrs,
    customNumericValues,
    stockFlags: getProductStockFlags(product),
  };
}

function finalizeOptions(
  counts: Map<string, { label: string; count: number }>,
): FilterOptionItem[] {
  const items: FilterOptionItem[] = [];
  for (const [value, info] of counts.entries()) {
    items.push({ value, label: info.label, count: info.count });
  }
  items.sort((a, b) => collator.compare(a.label, b.label));
  return items;
}

/**
 * Data-driven local filter engine for Phase 06.3.
 *
 * - Builds normalized attribute & stock indexes ONCE per product collection
 * - Uses OR logic within each group, AND logic across groups
 * - Never mutates product data or includes image blobs
 * - Supports up to several thousand products with instantaneous live preview counts
 */
export class ProductFilterEngine<T extends FilterableProduct> {
  private readonly entries: readonly IndexedFilterProduct<T>[];

  constructor(products: readonly T[]) {
    const active: IndexedFilterProduct<T>[] = [];
    const seenSkus = new Set<string>();
    for (let i = 0; i < products.length; i++) {
      const p = products[i]!;
      if (p.archived) continue;
      const skuKey = p.sku.toLowerCase();
      if (seenSkus.has(skuKey)) continue;
      seenSkus.add(skuKey);
      active.push(indexFilterProduct(p));
    }
    this.entries = active;
  }

  /**
   * Extracts available dynamic filter options and real counts from active products.
   * When `selectedCategories` is non-empty, subcategory options are restricted to
   * subcategories that exist inside those selected categories.
   */
  extractOptions(
    knownCategories: readonly string[] = [],
    selectedCategories: readonly string[] = [],
    customFieldConfigs?: ReadonlyMap<string, CustomFilterFieldConfig>,
  ): ExtractedFilterOptions {
    const catCounts = new Map<string, { label: string; count: number }>();
    for (const c of knownCategories) {
      if (c === "All") continue;
      catCounts.set(c, { label: c, count: 0 });
    }

    const subcatCounts = new Map<string, { label: string; count: number }>();
    const subcategoryCategories = new Map<string, Set<string>>();
    const brandCounts = new Map<string, { label: string; count: number }>();
    const modelCounts = new Map<string, { label: string; count: number }>();
    const capacityCounts = new Map<string, { label: string; count: number }>();
    const sizeCounts = new Map<string, { label: string; count: number }>();
    const materialCounts = new Map<string, { label: string; count: number }>();
    const customGroups = new Map<
      string,
      {
        label: string;
        isNumeric?: boolean;
        unit?: string | null;
        counts: Map<string, { label: string; count: number }>;
      }
    >();

    const stockStatuses: Record<StockStatusFilterValue, number> = {
      available: 0,
      low_stock: 0,
      out_of_stock: 0,
      not_set: 0,
      review_required: 0,
    };
    const trackingTypes: Record<StockTrackingFilterValue, number> = {
      all: this.entries.length,
      counted: 0,
      manual: 0,
    };
    const manualLevels: Record<ManualStockLevel, number> = {
      High: 0,
      Medium: 0,
      Low: 0,
      "Very Low": 0,
      "Out of Stock": 0,
    };

    const selectedCatSet =
      selectedCategories.length > 0 ? new Set(selectedCategories) : null;

    const bump = (
      map: Map<string, { label: string; count: number }>,
      key: string,
      label: string,
    ) => {
      const prev = map.get(key);
      if (prev) prev.count += 1;
      else map.set(key, { label, count: 1 });
    };

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i]!;
      bump(catCounts, e.category, e.category);

      if (e.subcategoryKey && e.subcategoryLabel) {
        let parentSet = subcategoryCategories.get(e.subcategoryKey);
        if (!parentSet) {
          parentSet = new Set<string>();
          subcategoryCategories.set(e.subcategoryKey, parentSet);
        }
        parentSet.add(e.category);

        if (!selectedCatSet || selectedCatSet.has(e.category)) {
          bump(subcatCounts, e.subcategoryKey, e.subcategoryLabel);
        }
      }

      if (e.brandKey && e.brandLabel) {
        bump(brandCounts, e.brandKey, e.brandLabel);
      }

      for (const [mKey, mLabel] of e.modelLabels.entries()) {
        bump(modelCounts, mKey, mLabel);
      }

      if (e.capacityKey && e.capacityLabel) {
        bump(capacityCounts, e.capacityKey, e.capacityLabel);
      }

      if (e.sizeKey && e.sizeLabel) {
        bump(sizeCounts, e.sizeKey, e.sizeLabel);
      }

      if (e.materialKey && e.materialLabel) {
        bump(materialCounts, e.materialKey, e.materialLabel);
      }

      // Only include custom attributes relevant to selected categories when narrowed.
      if (!selectedCatSet || selectedCatSet.has(e.category)) {
        for (const [attrKey, group] of e.customAttrs.entries()) {
          const cfg = customFieldConfigs?.get(attrKey);
          if (cfg && !cfg.filterable) continue;
          let target = customGroups.get(attrKey);
          if (!target) {
            target = {
              label: cfg?.label ?? group.label,
              isNumeric: cfg?.isNumeric,
              unit: cfg?.unit,
              counts: new Map(),
            };
            customGroups.set(attrKey, target);
          }
          for (const [valKey, valLabel] of group.values.entries()) {
            bump(target.counts, valKey, valLabel);
          }
        }
      }

      const f = e.stockFlags;
      if (f.available) stockStatuses.available += 1;
      if (f.lowStock) stockStatuses.low_stock += 1;
      if (f.outOfStock) stockStatuses.out_of_stock += 1;
      if (f.notSet) stockStatuses.not_set += 1;
      if (f.reviewRequired) stockStatuses.review_required += 1;
      trackingTypes[f.tracking] += 1;
      if (f.manualLevel) manualLevels[f.manualLevel] += 1;
    }

    const customAttributes: DynamicAttributeOptionGroup[] = [];
    for (const [key, group] of customGroups.entries()) {
      const options = finalizeOptions(group.counts);
      if (options.length > 0) {
        customAttributes.push({
          key,
          label: group.label,
          options,
          isNumeric: group.isNumeric,
          unit: group.unit,
        });
      }
    }
    customAttributes.sort((a, b) => collator.compare(a.label, b.label));

    return {
      categories: finalizeOptions(catCounts),
      subcategories: finalizeOptions(subcatCounts),
      subcategoryCategories,
      brands: finalizeOptions(brandCounts),
      models: finalizeOptions(modelCounts),
      capacities: finalizeOptions(capacityCounts),
      sizes: finalizeOptions(sizeCounts),
      materials: finalizeOptions(materialCounts),
      customAttributes,
      stockStatuses,
      trackingTypes,
      manualLevels,
    };
  }

  /**
   * Filters active products using OR within each group and AND across groups.
   * Returns deduplicated products preserving no fuzzy overrides.
   */
  filter(state: InventoryFilterState): T[] {
    const catSet =
      state.categories.length > 0 ? new Set(state.categories) : null;
    const subcatSet =
      state.subcategories.length > 0
        ? new Set(state.subcategories.map(normalizeFilterValue))
        : null;
    const brandSet =
      state.brands.length > 0
        ? new Set(state.brands.map(normalizeFilterValue))
        : null;
    const modelSet =
      state.models.length > 0
        ? new Set(state.models.map(normalizeModelKey))
        : null;
    const capacitySet =
      state.capacities.length > 0
        ? new Set(state.capacities.map(normalizeMeasurementFilterKey))
        : null;
    const sizeSet =
      state.sizes.length > 0
        ? new Set(state.sizes.map(normalizeMeasurementFilterKey))
        : null;
    const materialSet =
      state.materials.length > 0
        ? new Set(state.materials.map(normalizeFilterValue))
        : null;
    const statusSet =
      state.stockStatuses.length > 0 ? new Set(state.stockStatuses) : null;
    const manualLevelSet =
      state.trackingType === "manual" && state.manualLevels.length > 0
        ? new Set(state.manualLevels)
        : null;

    const customSets: Array<[string, Set<string>]> = [];
    for (const [rawKey, values] of Object.entries(state.customAttributes)) {
      if (values.length === 0) continue;
      customSets.push([
        normalizeFilterValue(rawKey),
        new Set(values.map(normalizeFilterValue)),
      ]);
    }

    const numericRanges: Array<[string, number | null, number | null]> = [];
    if (state.customNumericRanges) {
      for (const [rawKey, range] of Object.entries(state.customNumericRanges)) {
        const minStr = range.min?.trim() ?? "";
        const maxStr = range.max?.trim() ?? "";
        const minVal = minStr ? Number(minStr) : null;
        const maxVal = maxStr ? Number(maxStr) : null;
        const validMin =
          minVal !== null && Number.isFinite(minVal) ? minVal : null;
        const validMax =
          maxVal !== null && Number.isFinite(maxVal) ? maxVal : null;
        if (validMin !== null || validMax !== null) {
          numericRanges.push([
            normalizeFilterValue(rawKey),
            validMin,
            validMax,
          ]);
        }
      }
    }

    const out: T[] = [];

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i]!;

      if (catSet && !catSet.has(e.category)) continue;
      if (
        subcatSet &&
        (!e.subcategoryKey || !subcatSet.has(e.subcategoryKey))
      ) {
        continue;
      }
      if (brandSet && (!e.brandKey || !brandSet.has(e.brandKey))) continue;

      if (modelSet) {
        let matchedModel = false;
        for (const selectedModel of modelSet) {
          if (e.modelKeys.has(selectedModel)) {
            matchedModel = true;
            break;
          }
        }
        if (!matchedModel) continue;
      }

      if (capacitySet && (!e.capacityKey || !capacitySet.has(e.capacityKey))) {
        continue;
      }
      if (sizeSet && (!e.sizeKey || !sizeSet.has(e.sizeKey))) continue;
      if (materialSet && (!e.materialKey || !materialSet.has(e.materialKey))) {
        continue;
      }

      if (customSets.length > 0) {
        let allCustomOk = true;
        for (let c = 0; c < customSets.length; c++) {
          const [attrKey, allowedVals] = customSets[c]!;
          const prodGroup = e.customAttrs.get(attrKey);
          if (!prodGroup) {
            allCustomOk = false;
            break;
          }
          let matchedAnyVal = false;
          for (const allowedVal of allowedVals) {
            if (prodGroup.values.has(allowedVal)) {
              matchedAnyVal = true;
              break;
            }
          }
          if (!matchedAnyVal) {
            allCustomOk = false;
            break;
          }
        }
        if (!allCustomOk) continue;
      }

      if (numericRanges.length > 0) {
        let rangesOk = true;
        for (let r = 0; r < numericRanges.length; r++) {
          const [attrKey, minVal, maxVal] = numericRanges[r]!;
          const prodNum = e.customNumericValues.get(attrKey);
          if (prodNum === undefined) {
            rangesOk = false;
            break;
          }
          if (minVal !== null && prodNum < minVal) {
            rangesOk = false;
            break;
          }
          if (maxVal !== null && prodNum > maxVal) {
            rangesOk = false;
            break;
          }
        }
        if (!rangesOk) continue;
      }

      if (state.stockAlertsOnly && !e.stockFlags.isAlert) continue;

      if (statusSet) {
        const f = e.stockFlags;
        let matchedStatus = false;
        for (const s of statusSet) {
          if (
            (s === "available" && f.available) ||
            (s === "low_stock" && f.lowStock) ||
            (s === "out_of_stock" && f.outOfStock) ||
            (s === "not_set" && f.notSet) ||
            (s === "review_required" && f.reviewRequired)
          ) {
            matchedStatus = true;
            break;
          }
        }
        if (!matchedStatus) continue;
      }

      if (
        state.trackingType !== "all" &&
        e.stockFlags.tracking !== state.trackingType
      ) {
        continue;
      }

      if (
        manualLevelSet &&
        (!e.stockFlags.manualLevel ||
          !manualLevelSet.has(e.stockFlags.manualLevel))
      ) {
        continue;
      }

      out.push(e.product);
    }

    return out;
  }
}

/**
 * Removes subcategory selections that are incompatible with the newly selected
 * parent categories so no hidden invalid filters remain active.
 */
export function pruneIncompatibleSubcategories(
  selectedCategories: readonly string[],
  selectedSubcategories: readonly string[],
  subcategoryCategories: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  if (selectedCategories.length === 0 || selectedSubcategories.length === 0) {
    return [...selectedSubcategories];
  }
  const catSet = new Set(selectedCategories);
  return selectedSubcategories.filter((sub) => {
    const parents = subcategoryCategories.get(normalizeFilterValue(sub));
    if (!parents) return false;
    for (const parent of parents) {
      if (catSet.has(parent)) return true;
    }
    return false;
  });
}

/**
 * Counts active filter groups consistently for the Inventory Filter Button badge.
 */
export function countActiveFilterGroups(state: InventoryFilterState): number {
  let count = 0;
  if (state.categories.length > 0) count += 1;
  if (state.subcategories.length > 0) count += 1;
  if (state.brands.length > 0) count += 1;
  if (state.models.length > 0) count += 1;
  if (state.capacities.length > 0) count += 1;
  if (state.sizes.length > 0) count += 1;
  if (state.materials.length > 0) count += 1;
  for (const vals of Object.values(state.customAttributes)) {
    if (vals.length > 0) count += 1;
  }
  if (state.customNumericRanges) {
    for (const r of Object.values(state.customNumericRanges)) {
      if (r.min?.trim() || r.max?.trim()) count += 1;
    }
  }
  if (state.stockStatuses.length > 0 || state.stockAlertsOnly) count += 1;
  if (state.trackingType !== "all") count += 1;
  return count;
}

/**
 * Returns true when any filter outside the default "All Products" state is active.
 */
export function hasAnyActiveFilters(state: InventoryFilterState): boolean {
  return countActiveFilterGroups(state) > 0;
}

/**
 * Formats the primary live-count CTA inside the Filter Sheet/Drawer.
 */
export function formatFilterApplyLabel(count: number): string {
  const safe = Math.max(0, Math.trunc(count));
  const formatted = safe.toLocaleString("en-IN");
  return `Show ${formatted} ${safe === 1 ? "Product" : "Products"}`;
}

/**
 * Builds compact removable chips representing active applied filters.
 * Avoids duplicating single-category quick chip state unnecessarily.
 */
export function buildActiveFilterChips(
  state: InventoryFilterState,
  options: ExtractedFilterOptions,
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];
  const labelFrom = (items: readonly FilterOptionItem[], value: string) =>
    items.find((i) => i.value === value)?.label ?? value;

  if (state.stockAlertsOnly) {
    chips.push({
      id: "stockAlerts:on",
      group: "stockAlerts",
      value: "on",
      label: "Stock Alerts",
    });
  }

  // Only show category chips here when multiple categories are selected
  // (single category is already reflected in the CategoryChips row).
  if (state.categories.length > 1) {
    for (const c of state.categories) {
      chips.push({
        id: `category:${c}`,
        group: "category",
        value: c,
        label: c,
      });
    }
  }

  for (const v of state.subcategories) {
    chips.push({
      id: `subcategory:${v}`,
      group: "subcategory",
      value: v,
      label: labelFrom(options.subcategories, v),
    });
  }

  for (const v of state.brands) {
    chips.push({
      id: `brand:${v}`,
      group: "brand",
      value: v,
      label: labelFrom(options.brands, v),
    });
  }

  for (const v of state.models) {
    chips.push({
      id: `model:${v}`,
      group: "model",
      value: v,
      label: labelFrom(options.models, v),
    });
  }

  for (const v of state.capacities) {
    chips.push({
      id: `capacity:${v}`,
      group: "capacity",
      value: v,
      label: labelFrom(options.capacities, v),
    });
  }

  for (const v of state.sizes) {
    chips.push({
      id: `size:${v}`,
      group: "size",
      value: v,
      label: labelFrom(options.sizes, v),
    });
  }

  for (const v of state.materials) {
    chips.push({
      id: `material:${v}`,
      group: "material",
      value: v,
      label: labelFrom(options.materials, v),
    });
  }

  for (const [attrKey, vals] of Object.entries(state.customAttributes)) {
    const group = options.customAttributes.find((g) => g.key === attrKey);
    for (const v of vals) {
      chips.push({
        id: `custom:${attrKey}:${v}`,
        group: "customAttribute",
        attrKey,
        value: v,
        label: group ? labelFrom(group.options, v) : v,
      });
    }
  }

  if (state.customNumericRanges) {
    for (const [attrKey, range] of Object.entries(state.customNumericRanges)) {
      const minStr = range.min?.trim() ?? "";
      const maxStr = range.max?.trim() ?? "";
      if (!minStr && !maxStr) continue;
      const group = options.customAttributes.find((g) => g.key === attrKey);
      const groupLabel = group?.label ?? attrKey;
      const unitSuffix = group?.unit ? ` ${group.unit}` : "";
      const rangeText =
        minStr && maxStr
          ? `${minStr}–${maxStr}${unitSuffix}`
          : minStr
            ? `≥ ${minStr}${unitSuffix}`
            : `≤ ${maxStr}${unitSuffix}`;
      chips.push({
        id: `customRange:${attrKey}`,
        group: "customNumericRange",
        attrKey,
        value: rangeText,
        label: `${groupLabel}: ${rangeText}`,
      });
    }
  }

  for (const s of state.stockStatuses) {
    chips.push({
      id: `stockStatus:${s}`,
      group: "stockStatus",
      value: s,
      label: STOCK_STATUS_FILTER_LABELS[s],
    });
  }

  if (state.trackingType === "counted") {
    chips.push({
      id: "trackingType:counted",
      group: "trackingType",
      value: "counted",
      label: "Counted Stock",
    });
  } else if (state.trackingType === "manual") {
    if (state.manualLevels.length === 0) {
      chips.push({
        id: "trackingType:manual",
        group: "trackingType",
        value: "manual",
        label: "Manual Stock",
      });
    } else {
      for (const lvl of state.manualLevels) {
        chips.push({
          id: `manualLevel:${lvl}`,
          group: "manualLevel",
          value: lvl,
          label: `Manual: ${lvl}`,
        });
      }
    }
  }

  return chips;
}

/**
 * Removes a single chip selection from the filter state immutably.
 */
export function removeFilterChip(
  state: InventoryFilterState,
  chip: ActiveFilterChip,
): InventoryFilterState {
  const next = cloneFilterState(state);
  switch (chip.group) {
    case "category":
      next.categories = next.categories.filter((v) => v !== chip.value);
      break;
    case "subcategory":
      next.subcategories = next.subcategories.filter((v) => v !== chip.value);
      break;
    case "brand":
      next.brands = next.brands.filter((v) => v !== chip.value);
      break;
    case "model":
      next.models = next.models.filter((v) => v !== chip.value);
      break;
    case "capacity":
      next.capacities = next.capacities.filter((v) => v !== chip.value);
      break;
    case "size":
      next.sizes = next.sizes.filter((v) => v !== chip.value);
      break;
    case "material":
      next.materials = next.materials.filter((v) => v !== chip.value);
      break;
    case "customAttribute":
      if (chip.attrKey && next.customAttributes[chip.attrKey]) {
        const filtered = next.customAttributes[chip.attrKey]!.filter(
          (v) => v !== chip.value,
        );
        if (filtered.length === 0) {
          delete next.customAttributes[chip.attrKey];
        } else {
          next.customAttributes[chip.attrKey] = filtered;
        }
      }
      break;
    case "customNumericRange":
      if (chip.attrKey && next.customNumericRanges) {
        delete next.customNumericRanges[chip.attrKey];
      }
      break;
    case "stockStatus":
      next.stockStatuses = next.stockStatuses.filter((v) => v !== chip.value);
      break;
    case "stockAlerts":
      next.stockAlertsOnly = false;
      break;
    case "trackingType":
      next.trackingType = "all";
      next.manualLevels = [];
      break;
    case "manualLevel":
      next.manualLevels = next.manualLevels.filter((v) => v !== chip.value);
      break;
  }
  return next;
}

export { MANUAL_STOCK_LEVELS };
