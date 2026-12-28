import { sampleStockProducts } from "../home/lowStockSampleData.ts";
import {
  evaluateProductStock,
  type StockAlertProduct,
} from "../home/stockAlerts.ts";

import {
  buildProductSearchIndex,
  rankSearchResults,
  type SearchableProduct,
} from "./productSearch.ts";

export const INVENTORY_CATEGORIES = [
  "All",
  "Pressure Cooker",
  "Gas Stove",
  "Washing Machine",
  "Refrigerator",
  "Others",
] as const;

export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

/**
 * Lightweight inventory item projection for the Inventory listing.
 * Intentionally excludes purchase prices and supplier costs.
 */
export interface InventoryProduct extends StockAlertProduct, SearchableProduct {
  /** Stable internal UUID for persisted IndexedDB products. */
  id?: string;
  /** Stable category ID linking products across renames and archives. */
  categoryId?: string | null;
  /** Stable subcategory ID linking products across renames and archives. */
  subcategoryId?: string | null;
  category: string;
  /** Retail selling price in integer paise; null when not set. Never default to 0. */
  retailPricePaise: number | null;
  /** Wholesale selling price in integer paise; null when not set. Never default to 0. */
  wholesalePricePaise: number | null;
  /** Optional future data-driven custom technical attributes (never mandatory). */
  customAttributes?: Readonly<Record<string, string | readonly string[]>>;
  /** Structured metadata preserving separate measurement value/unit, optionIds, and boolean false. */
  customFieldMeta?: Readonly<
    Record<
      string,
      {
        fieldId?: string;
        attributeKey: string;
        value?: string;
        unit?: string | null;
        optionIds?: string[];
        booleanValue?: boolean;
        numericValue?: number | null;
      }
    >
  >;
  /** Optional persisted gallery photos (main + additional ordered Blob URLs). */
  galleryPhotos?: readonly {
    id: string;
    src: string | number;
    thumbnailSrc?: string | number;
    alt: string;
    label?: string;
  }[];
  /** True when backed by IndexedDB catalogProducts on this device. */
  isPersistedLocal?: boolean;
  /** Optional real creation timestamp (never invented on sample records). */
  createdAt?: string | number | null;
  /** Optional real modification timestamp (never invented on sample records). */
  updatedAt?: string | number | null;
}

const CATEGORY_BY_SKU: Record<string, Exclude<InventoryCategory, "All">> = {
  "AP-1001": "Gas Stove",
  "AP-1002": "Pressure Cooker",
  "AP-1003": "Washing Machine",
  "AP-1004": "Refrigerator",
  "AP-1005": "Pressure Cooker",
  "AP-1006": "Washing Machine",
  "AP-1007": "Refrigerator",
  "AP-1008": "Gas Stove",
  "AP-1010": "Washing Machine",
  "AP-1011": "Refrigerator",
  "AP-1012": "Gas Stove",
  "AP-1013": "Pressure Cooker",
  "AP-1014": "Washing Machine",
  "AP-1015": "Refrigerator",
  "AP-1016": "Gas Stove",
};

const DISPLAY_NAME_BY_SKU: Record<string, string> = {
  "AP-1001": "Brass Gas Stove Burner – Large",
  "AP-1002": "Pressure Cooker Gasket 5L",
  "AP-1003": "Washing Machine Inlet Valve – Single Port",
  "AP-1004": "Refrigerator Compressor",
  "AP-1007": "Refrigerator Thermostat – Single Door Capillary Type",
  "AP-1013": "Pressure Cooker Safety Valve",
};

/**
 * Sample selling prices in integer paise (retail & wholesale only; NO purchase cost).
 * Intentionally demonstrates:
 * - Missing wholesale price (AP-1005)
 * - Missing retail price (AP-1008)
 * - Decimal selling prices (AP-1014)
 * - Both selling prices missing (AP-1015)
 */
const SELLING_PRICES_BY_SKU: Record<
  string,
  { retailPricePaise: number | null; wholesalePricePaise: number | null }
> = {
  "AP-1001": { retailPricePaise: 28000, wholesalePricePaise: 22000 },
  "AP-1002": { retailPricePaise: 12000, wholesalePricePaise: 10000 },
  "AP-1003": { retailPricePaise: 35000, wholesalePricePaise: 29000 },
  "AP-1004": { retailPricePaise: 320000, wholesalePricePaise: 280000 },
  "AP-1005": { retailPricePaise: 14000, wholesalePricePaise: null },
  "AP-1006": { retailPricePaise: 65000, wholesalePricePaise: 50000 },
  "AP-1007": { retailPricePaise: 27500, wholesalePricePaise: 22000 },
  "AP-1008": { retailPricePaise: null, wholesalePricePaise: 12500 },
  "AP-1010": { retailPricePaise: 49500, wholesalePricePaise: 41000 },
  "AP-1011": { retailPricePaise: 80000, wholesalePricePaise: 68000 },
  "AP-1012": { retailPricePaise: 4500, wholesalePricePaise: 3000 },
  "AP-1013": { retailPricePaise: 6000, wholesalePricePaise: 4500 },
  "AP-1014": { retailPricePaise: 10050, wholesalePricePaise: 7525 },
  "AP-1015": { retailPricePaise: null, wholesalePricePaise: null },
  "AP-1016": { retailPricePaise: 11000, wholesalePricePaise: 8000 },
};

const EXTRA_INVENTORY_PRODUCTS: readonly InventoryProduct[] = [
  {
    sku: "AP-1006",
    name: "Washing Machine Drain Pump",
    photo: 5,
    stock: { mode: "counted", qty: 8, lowStockThreshold: 3 },
    category: "Washing Machine",
    retailPricePaise: 65000,
    wholesalePricePaise: 50000,
  },
];

/**
 * Isolated sample inventory catalog derived from the project's shared
 * spare-part list (never touches Dexie prototype data).
 *
 * Includes 14 active products + 1 archived product (excluded from counts),
 * keeping stock alert count at 8 items.
 * "Others" intentionally has 0 items so the empty-category state is testable.
 */
export const sampleInventoryProducts: readonly InventoryProduct[] = [
  ...sampleStockProducts.map((product) => {
    const prices = SELLING_PRICES_BY_SKU[product.sku] ?? {
      retailPricePaise: null,
      wholesalePricePaise: null,
    };
    return {
      ...product,
      name: DISPLAY_NAME_BY_SKU[product.sku] ?? product.name,
      category: CATEGORY_BY_SKU[product.sku] ?? "Others",
      retailPricePaise: prices.retailPricePaise,
      wholesalePricePaise: prices.wholesalePricePaise,
    };
  }),
  ...EXTRA_INVENTORY_PRODUCTS,
];

export function findInventoryProductBySku(
  sku: string,
): InventoryProduct | undefined {
  return sampleInventoryProducts.find(
    (p) => p.sku.toLowerCase() === sku.toLowerCase(),
  );
}

export interface InventoryFilterOptions {
  category: InventoryCategory;
  query: string;
  stockAlertsOnly?: boolean;
}

/**
 * Returns only active (non-archived) inventory products.
 */
export function getActiveInventoryProducts(
  products: readonly InventoryProduct[],
): InventoryProduct[] {
  return products.filter((p) => !p.archived);
}

const nameCollator = new Intl.Collator("en");

/**
 * Filters and sorts active products by category, name/SKU search query, and
 * optional stock-alerts filter (reusing centralized Phase 04.4 stock rules).
 *
 * Performance:
 * - Caches evaluateProductStock results once per product instead of re-running
 *   inside the O(N log N) sort comparator.
 * - Uses a shared Intl.Collator("en") instance for fast sorting on 5,000+ items.
 */
export function filterInventoryProducts(
  products: readonly InventoryProduct[],
  { category, query, stockAlertsOnly = false }: InventoryFilterOptions,
): InventoryProduct[] {
  const normalizedQuery = query.trim().toLowerCase();
  const alertEvalCache = stockAlertsOnly
    ? new Map<string, NonNullable<ReturnType<typeof evaluateProductStock>>>()
    : null;

  const matches: InventoryProduct[] = [];
  for (let i = 0; i < products.length; i++) {
    const product = products[i]!;
    if (product.archived) continue;
    if (category !== "All" && product.category !== category) continue;

    if (alertEvalCache) {
      const evalResult = evaluateProductStock(product);
      if (evalResult === null) continue;
      alertEvalCache.set(product.sku, evalResult);
    }

    matches.push(product);
  }

  if (normalizedQuery.length > 0) {
    const index = buildProductSearchIndex(matches);
    return rankSearchResults(index, query).map((entry) => entry.product);
  }

  if (alertEvalCache) {
    matches.sort((a, b) => {
      const evalA = alertEvalCache.get(a.sku)!;
      const evalB = alertEvalCache.get(b.sku)!;
      if (evalA.priority !== evalB.priority) {
        return evalA.priority - evalB.priority;
      }
      if (evalA.sortOrder !== evalB.sortOrder) {
        return evalA.sortOrder - evalB.sortOrder;
      }
      const byName = nameCollator.compare(a.name, b.name);
      if (byName !== 0) return byName;
      return nameCollator.compare(a.sku, b.sku);
    });
  } else {
    matches.sort((a, b) => {
      const byName = nameCollator.compare(a.name, b.name);
      if (byName !== 0) return byName;
      return nameCollator.compare(a.sku, b.sku);
    });
  }

  return matches;
}

/**
 * Computes product counts per category chip for active products
 * (optionally narrowed to stock-alert items).
 */
export function getCategoryCounts(
  products: readonly InventoryProduct[],
  options: {
    stockAlertsOnly?: boolean;
    knownCategories?: readonly string[];
  } = {},
): Record<string, number> {
  const counts: Record<string, number> = { All: 0 };
  const initialCategories = options.knownCategories ?? INVENTORY_CATEGORIES;
  for (let i = 0; i < initialCategories.length; i++) {
    const cat = initialCategories[i]!;
    if (cat !== "All") counts[cat] = 0;
  }

  for (let i = 0; i < products.length; i++) {
    const product = products[i]!;
    if (product.archived) continue;
    if (options.stockAlertsOnly && evaluateProductStock(product) === null) {
      continue;
    }
    counts.All += 1;
    counts[product.category] = (counts[product.category] ?? 0) + 1;
  }

  return counts;
}

/**
 * Formats the product list toolbar label for the current selection.
 */
export function getToolbarLabel(
  category: string,
  stockAlertsOnly = false,
): string {
  if (category === "All") {
    return stockAlertsOnly ? "Stock Alerts" : "All Products";
  }
  return category;
}
