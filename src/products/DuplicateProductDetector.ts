import {
  normalizeMeasurements,
  normalizeSearchText,
  type SearchableProduct,
} from "../inventory/productSearch.ts";
import type { StockAlertProduct } from "../home/stockAlerts.ts";

/**
 * Centralized product candidate shape compatible with InventoryProduct,
 * archived records, and future unsynced local records.
 * Intentionally excludes purchase costs and image blobs.
 */
export interface ProductDuplicateCandidate extends SearchableProduct {
  id?: string;
  photo?: number | string | null;
  stock?: StockAlertProduct["stock"];
  retailPricePaise?: number | null;
  wholesalePricePaise?: number | null;
  archived?: boolean;
  unsynced?: boolean;
}

export interface ExactDuplicateMatch<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  product: T;
  isArchived: boolean;
  message: string;
}

export const EXACT_DUPLICATE_MESSAGES = {
  active: "A product with this name already exists.",
  archived: "An archived product already uses this name.",
} as const;

/**
 * Centralized product name normalization key for exact duplicate detection.
 *
 * - Reuses NFKC Unicode normalization, lowercase, decimal preservation (1.5L, 7.5L),
 *   and inch quote handling from src/inventory/productSearch.ts.
 * - Preserves numeric fractions (1/2 vs 3/4) so distinct pipe/hardware sizes
 *   never collapse into each other.
 * - Collapses leading/trailing/repeated whitespace and non-meaningful punctuation.
 * - Normalizes equivalent spacing around units (e.g. "5 L" / "5 litre" -> "5l")
 *   while keeping distinct capacities/ratings strictly separate (5L != 15L, 110V != 220V).
 * - Never alters the original display name stored on the product.
 */
export function normalizeProductNameKey(rawName: string): string {
  if (!rawName) return "";
  // Shield numeric fractions (e.g. "1/2", "3/4") before general punctuation cleanup.
  const shielded = rawName.replace(/(\d+)\s*\/\s*(\d+)/g, "$1\u0002$2");
  const normalized = normalizeMeasurements(
    normalizeSearchText(shielded.replace(/\u0002/g, " FRACTOKEN ")),
  );
  return normalized.replace(/\s+fractoken\s+/g, "/").trim();
}

/**
 * Pre-indexed O(1) exact duplicate product detector supporting thousands of
 * local products (active, archived, and locally created unsynced records).
 *
 * Note: Local duplicate checks cannot guarantee uniqueness across disconnected
 * offline devices. Final cloud sync must revalidate normalized names on the server.
 */
export class DuplicateProductDetector<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  private readonly byKey = new Map<string, T[]>();

  constructor(products: readonly T[]) {
    for (let i = 0; i < products.length; i++) {
      const product = products[i]!;
      const key = normalizeProductNameKey(product.name);
      if (!key) continue;
      const bucket = this.byKey.get(key);
      if (bucket) {
        bucket.push(product);
      } else {
        this.byKey.set(key, [product]);
      }
    }
  }

  get indexedCount(): number {
    let total = 0;
    for (const bucket of this.byKey.values()) {
      total += bucket.length;
    }
    return total;
  }

  /**
   * Returns an exact duplicate match if any product (including archived or
   * unsynced local records) shares the same normalized name key.
   * Excludes the current product when editing (`excludeSku` / `excludeId`).
   */
  findExactDuplicate(
    rawName: string,
    options: { excludeSku?: string | null; excludeId?: string | null } = {},
  ): ExactDuplicateMatch<T> | null {
    const key = normalizeProductNameKey(rawName);
    if (!key) return null;

    const bucket = this.byKey.get(key);
    if (!bucket || bucket.length === 0) return null;

    const excludeSkuLower = options.excludeSku?.trim().toLowerCase() ?? null;
    const excludeId = options.excludeId ?? null;

    // Prefer returning an active duplicate if both active and archived exist.
    let archivedMatch: T | null = null;
    for (let i = 0; i < bucket.length; i++) {
      const candidate = bucket[i]!;
      if (excludeId && candidate.id && candidate.id === excludeId) continue;
      if (
        excludeSkuLower &&
        candidate.sku.trim().toLowerCase() === excludeSkuLower
      ) {
        continue;
      }
      if (!candidate.archived) {
        return {
          product: candidate,
          isArchived: false,
          message: EXACT_DUPLICATE_MESSAGES.active,
        };
      }
      if (!archivedMatch) {
        archivedMatch = candidate;
      }
    }

    if (archivedMatch) {
      return {
        product: archivedMatch,
        isArchived: true,
        message: EXACT_DUPLICATE_MESSAGES.archived,
      };
    }

    return null;
  }
}
