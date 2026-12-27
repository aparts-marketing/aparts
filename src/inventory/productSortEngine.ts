import type { StockAlertProduct } from "../home/stockAlerts.ts";
import type { PriceDisplayMode } from "./priceVisibility.ts";
import { getProductStockFlags } from "./productFilterEngine.ts";

export const PRODUCT_SORT_OPTIONS = [
  "default",
  "name_asc",
  "name_desc",
  "retail_asc",
  "retail_desc",
  "wholesale_asc",
  "wholesale_desc",
  "stock_asc",
  "stock_desc",
  "recently_added",
  "recently_updated",
] as const;

export type ProductSortOption = (typeof PRODUCT_SORT_OPTIONS)[number];

export interface ProductSortOptionMeta {
  value: ProductSortOption;
  label: string;
  shortLabel: string;
  description?: string;
  priceKind?: "retail" | "wholesale";
}

export const PRODUCT_SORT_OPTION_LIST: readonly ProductSortOptionMeta[] = [
  {
    value: "default",
    label: "Default",
    shortLabel: "Default",
    description: "Search relevance when searching, or standard order",
  },
  {
    value: "name_asc",
    label: "Name: A to Z",
    shortLabel: "Name A–Z",
  },
  {
    value: "name_desc",
    label: "Name: Z to A",
    shortLabel: "Name Z–A",
  },
  {
    value: "retail_asc",
    label: "Retail Price: Low to High",
    shortLabel: "Retail Low–High",
    priceKind: "retail",
  },
  {
    value: "retail_desc",
    label: "Retail Price: High to Low",
    shortLabel: "Retail High–Low",
    priceKind: "retail",
  },
  {
    value: "wholesale_asc",
    label: "Wholesale Price: Low to High",
    shortLabel: "Wholesale Low–High",
    priceKind: "wholesale",
  },
  {
    value: "wholesale_desc",
    label: "Wholesale Price: High to Low",
    shortLabel: "Wholesale High–Low",
    priceKind: "wholesale",
  },
  {
    value: "stock_asc",
    label: "Stock: Low to High",
    shortLabel: "Stock Low–High",
    description: "Out of stock & urgent levels first; not set last",
  },
  {
    value: "stock_desc",
    label: "Stock: High to Low",
    shortLabel: "Stock High–Low",
    description: "Available & high stock first; not set last",
  },
  {
    value: "recently_added",
    label: "Recently Added",
    shortLabel: "Newest",
  },
  {
    value: "recently_updated",
    label: "Recently Updated",
    shortLabel: "Updated",
  },
];

export interface SortableProduct extends StockAlertProduct {
  retailPricePaise: number | null;
  wholesalePricePaise: number | null;
  /** Optional real creation timestamp (ISO string or epoch ms). Never invented. */
  createdAt?: string | number | null;
  /** Optional real modification timestamp (ISO string or epoch ms). Never invented. */
  updatedAt?: string | number | null;
}

export const INVENTORY_SORT_STORAGE_KEY = "aparts.inventory.sortBy";
export const DEFAULT_PRODUCT_SORT: ProductSortOption = "default";

const naturalCollator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

export function getInventorySortStorageKey(userId?: string): string {
  const trimmed = userId?.trim();
  return trimmed
    ? `${INVENTORY_SORT_STORAGE_KEY}.${trimmed}`
    : INVENTORY_SORT_STORAGE_KEY;
}

export function isProductSortOption(
  value: unknown,
): value is ProductSortOption {
  return (
    typeof value === "string" &&
    (PRODUCT_SORT_OPTIONS as readonly string[]).includes(value)
  );
}

export function readInventorySortPreference(
  userId?: string,
): ProductSortOption {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return DEFAULT_PRODUCT_SORT;
    }
    const raw = window.localStorage.getItem(getInventorySortStorageKey(userId));
    return isProductSortOption(raw) ? raw : DEFAULT_PRODUCT_SORT;
  } catch {
    return DEFAULT_PRODUCT_SORT;
  }
}

export function writeInventorySortPreference(
  sort: ProductSortOption,
  userId?: string,
): void {
  if (!isProductSortOption(sort)) return;
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(getInventorySortStorageKey(userId), sort);
  } catch {
    // Ignore storage write errors in restricted browser contexts.
  }
}

export function getSortOptionMeta(
  sort: ProductSortOption,
): ProductSortOptionMeta {
  return (
    PRODUCT_SORT_OPTION_LIST.find((o) => o.value === sort) ??
    PRODUCT_SORT_OPTION_LIST[0]!
  );
}

/**
 * Checks whether a sorting option is allowed under the active price visibility mode.
 * Never offers purchase cost or profit sorting.
 */
export function isSortCompatibleWithPriceMode(
  sort: ProductSortOption,
  priceMode: PriceDisplayMode,
): boolean {
  const meta = getSortOptionMeta(sort);
  if (!meta.priceKind) return true;
  if (priceMode === "hidden") return false;
  if (priceMode === "retail") return meta.priceKind === "retail";
  if (priceMode === "wholesale") return meta.priceKind === "wholesale";
  return true;
}

/**
 * Returns only the sorting options permitted for the current price visibility mode.
 */
export function getAvailableSortOptions(
  priceMode: PriceDisplayMode,
): ProductSortOptionMeta[] {
  return PRODUCT_SORT_OPTION_LIST.filter((opt) =>
    isSortCompatibleWithPriceMode(opt.value, priceMode),
  );
}

/**
 * Falls back to Default sorting when the persisted sort becomes incompatible
 * with a privacy mode change (e.g. Retail sort while in Hide Prices mode).
 */
export function resolveEffectiveSort(
  sort: ProductSortOption,
  priceMode: PriceDisplayMode,
): ProductSortOption {
  return isSortCompatibleWithPriceMode(sort, priceMode)
    ? sort
    : DEFAULT_PRODUCT_SORT;
}

function compareNameSku(a: SortableProduct, b: SortableProduct): number {
  const byName = naturalCollator.compare(a.name, b.name);
  if (byName !== 0) return byName;
  return naturalCollator.compare(a.sku, b.sku);
}

function toNumericPrice(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function compareOptionalPrice(
  a: SortableProduct,
  b: SortableProduct,
  field: "retailPricePaise" | "wholesalePricePaise",
  direction: "asc" | "desc",
): number {
  const pa = toNumericPrice(a[field]);
  const pb = toNumericPrice(b[field]);
  // Missing prices ALWAYS appear last — never coerced to 0.
  if (pa === null && pb === null) return compareNameSku(a, b);
  if (pa === null) return 1;
  if (pb === null) return -1;
  if (pa !== pb) return direction === "asc" ? pa - pb : pb - pa;
  return compareNameSku(a, b);
}

/**
 * Mixed counted/manual stock urgency rank (never invents quantities for manual stock):
 * 0 = Review Required (negative stock — urgent review)
 * 1 = Out of Stock (counted 0 or manual Out of Stock)
 * 2 = Very Low (manual Very Low)
 * 3 = Low Stock (counted 0 < qty <= threshold or manual Low)
 * 4 = Medium (manual Medium)
 * 5 = Available / High (counted qty > threshold or manual High)
 * 99 = Stock Not Set (always last in both ascending and descending!)
 */
export function getStockSortGroup(product: SortableProduct): {
  rank: number;
  countedQty: number | null;
} {
  const f = getProductStockFlags(product);
  const countedQty =
    product.stock.mode === "counted" &&
    typeof product.stock.qty === "number" &&
    Number.isFinite(product.stock.qty)
      ? Math.trunc(product.stock.qty)
      : null;

  if (f.notSet) return { rank: 99, countedQty: null };
  if (f.reviewRequired) return { rank: 0, countedQty };
  if (f.outOfStock) return { rank: 1, countedQty };
  if (f.manualLevel === "Very Low") return { rank: 2, countedQty: null };
  if (f.lowStock) return { rank: 3, countedQty };
  if (f.manualLevel === "Medium") return { rank: 4, countedQty: null };
  return { rank: 5, countedQty };
}

function compareStock(
  a: SortableProduct,
  b: SortableProduct,
  direction: "asc" | "desc",
  cache: Map<string, { rank: number; countedQty: number | null }>,
): number {
  const ga = cache.get(a.sku)!;
  const gb = cache.get(b.sku)!;

  // Keep Stock Not Set strictly at the end in BOTH directions.
  if (ga.rank === 99 && gb.rank === 99) return compareNameSku(a, b);
  if (ga.rank === 99) return 1;
  if (gb.rank === 99) return -1;

  if (ga.rank !== gb.rank) {
    return direction === "asc" ? ga.rank - gb.rank : gb.rank - ga.rank;
  }

  // Within comparable urgency groups, sort counted products by actual numeric qty.
  if (ga.countedQty !== null && gb.countedQty !== null) {
    if (ga.countedQty !== gb.countedQty) {
      return direction === "asc"
        ? ga.countedQty - gb.countedQty
        : gb.countedQty - ga.countedQty;
    }
  } else if (ga.countedQty !== null && gb.countedQty === null) {
    // Keep counted items grouped cleanly before manual items on equal urgency rank.
    return -1;
  } else if (ga.countedQty === null && gb.countedQty !== null) {
    return 1;
  }

  return compareNameSku(a, b);
}

function toTimestampMs(
  value: string | number | null | undefined,
): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function compareOptionalDate(
  a: SortableProduct,
  b: SortableProduct,
  field: "createdAt" | "updatedAt",
): number {
  const ta = toTimestampMs(a[field]);
  const tb = toTimestampMs(b[field]);
  // Missing timestamps always appear consistently at the end — never invented.
  if (ta === null && tb === null) return compareNameSku(a, b);
  if (ta === null) return 1;
  if (tb === null) return -1;
  if (ta !== tb) return tb - ta; // Newest first
  return compareNameSku(a, b);
}

/**
 * Pure, immutable ProductSortEngine (Phase 06.4).
 *
 * When `sort === "default"`, returns the input order untouched so search
 * relevance ranking (or stock-alert priority) is preserved cleanly.
 */
export function sortProducts<T extends SortableProduct>(
  products: readonly T[],
  sort: ProductSortOption,
): T[] {
  if (sort === "default" || products.length <= 1) {
    return [...products];
  }

  const out = [...products];

  switch (sort) {
    case "name_asc":
      out.sort(compareNameSku);
      break;
    case "name_desc":
      out.sort((a, b) => compareNameSku(b, a));
      break;
    case "retail_asc":
      out.sort((a, b) => compareOptionalPrice(a, b, "retailPricePaise", "asc"));
      break;
    case "retail_desc":
      out.sort((a, b) =>
        compareOptionalPrice(a, b, "retailPricePaise", "desc"),
      );
      break;
    case "wholesale_asc":
      out.sort((a, b) =>
        compareOptionalPrice(a, b, "wholesalePricePaise", "asc"),
      );
      break;
    case "wholesale_desc":
      out.sort((a, b) =>
        compareOptionalPrice(a, b, "wholesalePricePaise", "desc"),
      );
      break;
    case "stock_asc":
    case "stock_desc": {
      const cache = new Map<
        string,
        { rank: number; countedQty: number | null }
      >();
      for (let i = 0; i < out.length; i++) {
        const p = out[i]!;
        cache.set(p.sku, getStockSortGroup(p));
      }
      const dir = sort === "stock_asc" ? "asc" : "desc";
      out.sort((a, b) => compareStock(a, b, dir, cache));
      break;
    }
    case "recently_added":
      out.sort((a, b) => compareOptionalDate(a, b, "createdAt"));
      break;
    case "recently_updated":
      out.sort((a, b) => compareOptionalDate(a, b, "updatedAt"));
      break;
  }

  return out;
}

export const ProductSortEngine = {
  options: PRODUCT_SORT_OPTION_LIST,
  defaultSort: DEFAULT_PRODUCT_SORT,
  sort: sortProducts,
  getStockSortGroup,
  getAvailableOptions: getAvailableSortOptions,
  isCompatibleWithPriceMode: isSortCompatibleWithPriceMode,
  resolveEffectiveSort,
  readPreference: readInventorySortPreference,
  writePreference: writeInventorySortPreference,
} as const;
