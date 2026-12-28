export interface SearchableProduct {
  sku: string;
  name: string;
  category?: string;
  subcategory?: string;
  brand?: string;
  modelNumber?: string;
  compatibleModels?: string | readonly string[];
  capacity?: string;
  size?: string;
  material?: string;
  searchableAttributes?: readonly string[];
}

export interface ProductSearchIndexEntry<
  T extends SearchableProduct = SearchableProduct,
> {
  product: T;
  skuNormalized: string;
  nameNormalized: string;
  nameTokens: readonly string[];
  nameTokenSet: ReadonlySet<string>;
  extraNormalized: string;
  extraTokens: readonly string[];
  extraTokenSet: ReadonlySet<string>;
  originalIndex: number;
}

export type SearchMatchTier =
  | 1 // Exact normalized SKU match
  | 2 // Exact normalized product name match
  | 3 // Product name starts with search query
  | 4 // Complete keyword matches in name/SKU
  | 5 // Partial keyword matches in name/SKU
  | 6 // Matches found only in additional attributes
  | 7; // Relevant fuzzy typo-tolerant matches (Phase 06.2)

export interface RankedSearchResult<T extends SearchableProduct> {
  product: T;
  tier: SearchMatchTier;
}

const MEASUREMENT_TOKEN_RE =
  /^\d+(?:\.\d+)?(?:l|kg|g|ml|mm|cm|m|in|v|w|kw|hz|a|rpm|uf|ohm|hp|ton)$/;
const BARE_NUMBER_RE = /^\d+(?:\.\d+)?$/;
const MEASUREMENT_VALUE_RE =
  /^(\d+(?:\.\d+)?)(?:l|kg|g|ml|mm|cm|m|in|v|w|kw|hz|a|rpm|uf|ohm|hp|ton)$/;

const UNIT_PATTERNS: ReadonlyArray<{ pattern: RegExp; unit: string }> = [
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:litres?|liters?|ltrs?|l)\b/gi,
    unit: "l",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:kilograms?|kilos?|kgs?)\b/gi,
    unit: "kg",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:millilitres?|milliliters?|ml)\b/gi,
    unit: "ml",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:millimetres?|millimeters?|mm)\b/gi,
    unit: "mm",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:centimetres?|centimeters?|cm)\b/gi,
    unit: "cm",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:metres?|meters?)\b/gi,
    unit: "m",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:grams?|gms?|g)\b/gi,
    unit: "g",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:inches?|inch|in)\b/gi,
    unit: "in",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:kilowatts?|kw)\b/gi,
    unit: "kw",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:watts?|w)\b/gi,
    unit: "w",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:volts?|v)\b/gi,
    unit: "v",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:amps?|amperes?|a)\b/gi,
    unit: "a",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:hertz|hz)\b/gi,
    unit: "hz",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:rpm)\b/gi,
    unit: "rpm",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:µf|μf|mfd|uf)(?=$|[^\p{L}\p{N}])/giu,
    unit: "uf",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:Ω|ω|ohms?|ohm)(?=$|[^\p{L}\p{N}])/giu,
    unit: "ohm",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:hp)\b/gi,
    unit: "hp",
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*(?:tons?|ton)\b/gi,
    unit: "ton",
  },
];

const nameCollator = new Intl.Collator("en");

/**
 * Normalizes free text for search indexing and query matching without altering
 * stored product names or identifiers.
 * - NFKC Unicode normalization
 * - Lowercase
 * - Preserves decimals inside numbers (1.5, 2.5, 0.5)
 * - Turns inch quotes after digits into " inch "
 * - Replaces hyphens and punctuation with single spaces
 */
export function normalizeSearchText(input: string): string {
  if (!input) return "";
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(\d+(?:\.\d+)?)\s*"/g, "$1 inch ")
    .replace(/(\d)\.(\d)/g, "$1\u0000$2")
    .replace(/[^\p{L}\p{N}\u0000]+/gu, " ")
    .replace(/\u0000/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes SKUs for case-, hyphen-, underscore-, dot-, and space-insensitive
 * matching while keeping original display SKUs untouched.
 */
export function normalizeSKU(sku: string): string {
  if (!sku) return "";
  return sku
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\-_./]+/g, "");
}

/**
 * Normalizes common spare-part measurement units strictly in numeric contexts
 * so 5L / 5 L / 5 litre / 5 litres / 5 liter / 5ltr all map to "5l", while
 * preserving decimals (1.5L -> "1.5l") and keeping 5L distinct from 15L / 50L.
 */
export function normalizeMeasurements(text: string): string {
  if (!text) return "";
  let out = text;
  for (const { pattern, unit } of UNIT_PATTERNS) {
    out = out.replace(pattern, (_match, num: string) => `${num}${unit}`);
  }
  return out.replace(/\s+/g, " ").trim();
}

function tokenizeNormalized(text: string): string[] {
  const normalized = normalizeMeasurements(normalizeSearchText(text));
  if (!normalized) return [];
  return normalized.split(" ").filter(Boolean);
}

/**
 * Pre-computes normalized searchable metadata for a product list.
 * Intentionally excludes financial fields (purchase cost, profit, notes) and
 * never stores image blobs.
 */
export function buildProductSearchIndex<T extends SearchableProduct>(
  products: readonly T[],
): ProductSearchIndexEntry<T>[] {
  const entries: ProductSearchIndexEntry<T>[] = new Array(products.length);

  for (let i = 0; i < products.length; i++) {
    const product = products[i]!;
    const skuNormalized = normalizeSKU(product.sku);
    const nameNormalized = normalizeMeasurements(
      normalizeSearchText(product.name),
    );
    const nameTokens = nameNormalized ? nameNormalized.split(" ") : [];

    const extraParts: string[] = [];
    if (product.category) extraParts.push(product.category);
    if (product.subcategory) extraParts.push(product.subcategory);
    if (product.brand) extraParts.push(product.brand);
    if (product.modelNumber) extraParts.push(product.modelNumber);
    if (product.compatibleModels) {
      if (typeof product.compatibleModels === "string") {
        extraParts.push(product.compatibleModels);
      } else {
        extraParts.push(...product.compatibleModels);
      }
    }
    if (product.capacity) extraParts.push(product.capacity);
    if (product.size) extraParts.push(product.size);
    if (product.material) extraParts.push(product.material);
    if (product.searchableAttributes) {
      extraParts.push(...product.searchableAttributes);
    }

    const extraNormalized = normalizeMeasurements(
      normalizeSearchText(extraParts.join(" ")),
    );
    const extraTokens = extraNormalized ? extraNormalized.split(" ") : [];

    entries[i] = {
      product,
      skuNormalized,
      nameNormalized,
      nameTokens,
      nameTokenSet: new Set(nameTokens),
      extraNormalized,
      extraTokens,
      extraTokenSet: new Set(extraTokens),
      originalIndex: i,
    };
  }

  return entries;
}

type TokenMatchKind = "exact" | "partial" | "none";

function matchSingleToken(
  token: string,
  tokens: readonly string[],
  tokenSet: ReadonlySet<string>,
  skuNormalized?: string,
): TokenMatchKind {
  // Exact measurement tokens (e.g. "5l") must NEVER substring-match "15l" or "50l".
  if (MEASUREMENT_TOKEN_RE.test(token)) {
    return tokenSet.has(token) ? "exact" : "none";
  }

  // Bare numeric tokens match exact numbers, numeric part of measurements ("5" -> "5l"),
  // or SKU digit fragments ("1005" -> "ap1005"). Never confuse "5" with "15l".
  if (BARE_NUMBER_RE.test(token)) {
    if (tokenSet.has(token)) return "exact";
    for (let i = 0; i < tokens.length; i++) {
      const m = MEASUREMENT_VALUE_RE.exec(tokens[i]!);
      if (m && m[1] === token) return "exact";
    }
    if (skuNormalized && skuNormalized.includes(token)) {
      return skuNormalized === token ? "exact" : "partial";
    }
    return "none";
  }

  if (tokenSet.has(token)) return "exact";

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i]!.includes(token)) return "partial";
  }

  if (skuNormalized && skuNormalized.includes(token)) {
    return skuNormalized === token ? "exact" : "partial";
  }

  return "none";
}

export interface KeywordMatchOutcome {
  matched: boolean;
  tier: SearchMatchTier;
}

/**
 * Evaluates AND keyword matching and determines the Phase 06.1 priority tier
 * for a single indexed product.
 */
export function matchProductKeywords(
  entry: ProductSearchIndexEntry,
  normalizedQuery: string,
  queryTokens: readonly string[],
  skuQuery: string,
): KeywordMatchOutcome {
  if (!normalizedQuery || queryTokens.length === 0) {
    return { matched: true, tier: 4 };
  }

  // Priority 1: Exact normalized SKU match (e.g. "AP1002", "ap-1002", "AP 1002")
  if (skuQuery.length > 0 && entry.skuNormalized === skuQuery) {
    return { matched: true, tier: 1 };
  }

  // Priority 2: Exact normalized product name match
  if (entry.nameNormalized === normalizedQuery) {
    return { matched: true, tier: 2 };
  }

  // Multi-token AND check — every meaningful query token must match
  let allMatchedInNameOrSku = true;
  let allExactInNameOrSku = true;
  let anyMatchedInNameOrSku = false;
  let allMatchedExtraOnly = true;

  for (let i = 0; i < queryTokens.length; i++) {
    const token = queryTokens[i]!;
    const nameSkuMatch = matchSingleToken(
      token,
      entry.nameTokens,
      entry.nameTokenSet,
      entry.skuNormalized,
    );

    if (nameSkuMatch !== "none") {
      anyMatchedInNameOrSku = true;
      allMatchedExtraOnly = false;
      if (nameSkuMatch !== "exact") {
        allExactInNameOrSku = false;
      }
      continue;
    }

    allMatchedInNameOrSku = false;
    allExactInNameOrSku = false;

    const extraMatch = matchSingleToken(
      token,
      entry.extraTokens,
      entry.extraTokenSet,
    );
    if (extraMatch === "none") {
      // Allow compact joined SKU query across spaces/hyphens (e.g. "ap 1002")
      if (skuQuery.length >= 2 && entry.skuNormalized.includes(skuQuery)) {
        return { matched: true, tier: 5 };
      }
      return { matched: false, tier: 6 };
    }
  }

  // Also check compact SKU partial match when query was single/multi-token like "1005"
  if (
    skuQuery.length >= 3 &&
    entry.skuNormalized.includes(skuQuery) &&
    !allMatchedInNameOrSku
  ) {
    return { matched: true, tier: 5 };
  }

  // Priority 3: Product name starts with the normalized query
  if (entry.nameNormalized.startsWith(normalizedQuery)) {
    return { matched: true, tier: 3 };
  }

  // Priority 6: Matches found ONLY in extra searchable attributes
  if (allMatchedExtraOnly || !anyMatchedInNameOrSku) {
    return { matched: true, tier: 6 };
  }

  // Priority 4: Complete keyword matches in product name/SKU
  if (allMatchedInNameOrSku && allExactInNameOrSku) {
    return { matched: true, tier: 4 };
  }

  // Priority 5: Partial keyword matches (or mixed name + extra attribute matches)
  return { matched: true, tier: 5 };
}

/**
 * Ranks matching products according to Phase 06.1 priority tiers:
 * 1. Exact SKU
 * 2. Exact name
 * 3. Name starts with query
 * 4. Complete keyword matches
 * 5. Partial keyword matches
 * 6. Additional attribute matches only
 *
 * Equal ranks break ties stably by product name then SKU, with zero duplicates.
 */
export function rankSearchResults<T extends SearchableProduct>(
  index: readonly ProductSearchIndexEntry<T>[],
  rawQuery: string,
): RankedSearchResult<T>[] {
  const normalizedQuery = normalizeMeasurements(normalizeSearchText(rawQuery));
  if (!normalizedQuery) {
    return index.map((entry) => ({ product: entry.product, tier: 4 }));
  }

  const queryTokens = tokenizeNormalized(rawQuery);
  const skuQuery = normalizeSKU(rawQuery);
  const matches: RankedSearchResult<T>[] = [];
  const seenSkus = new Set<string>();

  for (let i = 0; i < index.length; i++) {
    const entry = index[i]!;
    if (seenSkus.has(entry.skuNormalized)) continue;

    const outcome = matchProductKeywords(
      entry,
      normalizedQuery,
      queryTokens,
      skuQuery,
    );
    if (!outcome.matched) continue;

    seenSkus.add(entry.skuNormalized);
    matches.push({ product: entry.product, tier: outcome.tier });
  }

  matches.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    const byName = nameCollator.compare(a.product.name, b.product.name);
    if (byName !== 0) return byName;
    return nameCollator.compare(a.product.sku, b.product.sku);
  });

  return matches;
}

/**
 * Formats dynamic search count copy (e.g. "1 product found", "8 products found").
 */
export function formatSearchResultCount(count: number): string {
  const safe = Math.max(0, Math.trunc(count));
  const formatted = safe.toLocaleString("en-IN");
  return `${formatted} ${safe === 1 ? "product found" : "products found"}`;
}

/**
 * Extracts normalized search query tokens for safe UI text highlighting.
 */
export function getQueryTokens(rawQuery: string): string[] {
  return tokenizeNormalized(rawQuery);
}
