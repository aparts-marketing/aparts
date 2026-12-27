import {
  damerauLevenshteinDistance,
  getConsonantSkeleton,
  isProtectedSearchToken,
} from "../inventory/fuzzyProductSearch.ts";
import {
  normalizeMeasurements,
  normalizeSearchText,
} from "../inventory/productSearch.ts";
import type { ProductDuplicateCandidate } from "./DuplicateProductDetector.ts";

/**
 * Similarity match classification (internal ordering only — never shown as
 * invented AI percentages or confidence scores).
 */
export type SimilarMatchReason =
  | "variant" // Same core product name with different measurement/capacity/voltage/model
  | "spelling" // Close spelling match across product tokens
  | "brand_type" // Strong overlap of brand & product type tokens (any order)
  | "keywords" // Strong meaningful keyword overlap
  | "partial"; // Meaningful partial match

export interface SimilarProductMatch<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  product: T;
  reason: SimilarMatchReason;
  /** Internal deterministic rank (lower = more relevant). */
  rankScore: number;
}

interface IndexedCandidate<T extends ProductDuplicateCandidate> {
  product: T;
  skuLower: string;
  normalizedName: string;
  coreName: string;
  tokens: readonly string[];
  tokenSet: ReadonlySet<string>;
  nonMeasurementTokens: readonly string[];
  brandNormalized: string;
  skeletonByToken: ReadonlyMap<string, string>;
}

const MEASUREMENT_OR_RATING_RE =
  /^\d+(?:\.\d+)?(?:l|kg|g|ml|mm|cm|m|in|inch|v|w|hz|a)?$/;
const FRACTION_RE = /^\d+\/\d+$/;
const STOP_WORDS = new Set([
  "of",
  "in",
  "on",
  "to",
  "for",
  "the",
  "and",
  "with",
  "by",
  "at",
  "or",
  "is",
  "as",
  "new",
  "set",
  "pcs",
  "pc",
  "piece",
  "type",
  "part",
  "parts",
  "inch",
  "inches",
]);

function tokenizeProductName(raw: string): {
  normalizedName: string;
  tokens: string[];
  nonMeasurementTokens: string[];
  coreName: string;
} {
  const shielded = raw.replace(/(\d+)\s*\/\s*(\d+)/g, "$1\u0002$2");
  const base = normalizeMeasurements(
    normalizeSearchText(shielded.replace(/\u0002/g, " fractoken ")),
  ).replace(/\s+fractoken\s+/g, "/");

  if (!base) {
    return {
      normalizedName: "",
      tokens: [],
      nonMeasurementTokens: [],
      coreName: "",
    };
  }

  const tokens = base.split(" ").filter(Boolean);
  const nonMeasurementTokens = tokens.filter(
    (t) =>
      !MEASUREMENT_OR_RATING_RE.test(t) &&
      !FRACTION_RE.test(t) &&
      !STOP_WORDS.has(t),
  );
  return {
    normalizedName: base,
    tokens,
    nonMeasurementTokens,
    coreName: nonMeasurementTokens.join(" "),
  };
}

function isTokenSpellingSimilar(
  queryToken: string,
  querySkeleton: string,
  candToken: string,
  candSkeleton: string,
): boolean {
  if (queryToken === candToken) return false;
  // Never fuzzy-match numbers, measurements, voltages, wattages, model codes, or short words.
  if (isProtectedSearchToken(queryToken) || isProtectedSearchToken(candToken)) {
    return false;
  }
  const maxLen = Math.max(queryToken.length, candToken.length);
  const maxDist = maxLen <= 5 ? 1 : 2;
  if (Math.abs(queryToken.length - candToken.length) > maxDist) return false;
  const dist = damerauLevenshteinDistance(queryToken, candToken, maxDist);
  if (dist <= 0 || dist > maxDist) return false;

  const similarity = 1 - dist / maxLen;
  if (similarity < 0.68) return false;

  if (dist === 2) {
    // Require matching start character or consonant skeleton for edit distance 2.
    return (
      queryToken[0] === candToken[0] &&
      (querySkeleton === candSkeleton || similarity >= 0.72)
    );
  }
  return (
    queryToken[0] === candToken[0] ||
    (queryToken[0] === candToken[1] && queryToken[1] === candToken[0])
  );
}

const nameCollator = new Intl.Collator("en");

/**
 * Separate, conservative Similar Product detection engine (Phase 07.3).
 *
 * - Warning only: never blocks product creation or merges products.
 * - Pre-indexes catalog once per change (never scans image blobs).
 * - Excludes exact duplicate SKU and current product (in edit mode).
 * - Never displays invented AI confidence scores or similarity percentages.
 */
export class SimilarProductEngine<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  private readonly entries: IndexedCandidate<T>[];

  constructor(products: readonly T[]) {
    this.entries = new Array(products.length);
    for (let i = 0; i < products.length; i++) {
      const product = products[i]!;
      const parsed = tokenizeProductName(product.name);
      const skeletonByToken = new Map<string, string>();
      for (const tok of parsed.nonMeasurementTokens) {
        if (!isProtectedSearchToken(tok)) {
          skeletonByToken.set(tok, getConsonantSkeleton(tok));
        }
      }
      this.entries[i] = {
        product,
        skuLower: product.sku.trim().toLowerCase(),
        normalizedName: parsed.normalizedName,
        coreName: parsed.coreName,
        tokens: parsed.tokens,
        tokenSet: new Set(parsed.tokens),
        nonMeasurementTokens: parsed.nonMeasurementTokens,
        brandNormalized: product.brand
          ? normalizeSearchText(product.brand)
          : "",
        skeletonByToken,
      };
    }
  }

  /**
   * Finds relevant similar products ordered by conservative business priority:
   * 1. Very close spelling match (same measurements/core)
   * 2. Same core product name with different measurement/capacity/size/voltage
   * 3. Same brand and product type / strong keyword overlap (any word order)
   * 4. Meaningful partial match
   */
  findSimilar(
    rawName: string,
    options: {
      excludeSku?: string | null;
      excludeId?: string | null;
      exactDuplicateSku?: string | null;
      maxResults?: number;
    } = {},
  ): SimilarProductMatch<T>[] {
    const parsedQuery = tokenizeProductName(rawName);
    if (
      parsedQuery.normalizedName.length < 3 ||
      parsedQuery.nonMeasurementTokens.length === 0
    ) {
      return [];
    }

    const qTokens = parsedQuery.tokens;
    const qCoreTokens = parsedQuery.nonMeasurementTokens;
    const qCoreSet = new Set(qCoreTokens);
    const qCoreSkeletons = new Map<string, string>();
    for (const tok of qCoreTokens) {
      if (!isProtectedSearchToken(tok)) {
        qCoreSkeletons.set(tok, getConsonantSkeleton(tok));
      }
    }

    const excludeSkuLower = options.excludeSku?.trim().toLowerCase() ?? null;
    const exactDupSkuLower =
      options.exactDuplicateSku?.trim().toLowerCase() ?? null;
    const excludeId = options.excludeId ?? null;

    const results: SimilarProductMatch<T>[] = [];

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i]!;
      if (excludeId && entry.product.id && entry.product.id === excludeId) {
        continue;
      }
      if (excludeSkuLower && entry.skuLower === excludeSkuLower) continue;
      if (exactDupSkuLower && entry.skuLower === exactDupSkuLower) continue;
      if (entry.nonMeasurementTokens.length === 0) continue;

      let exactCoreMatches = 0;
      let fuzzyCoreMatches = 0;
      let partialMatches = 0;

      for (let j = 0; j < qCoreTokens.length; j++) {
        const qt = qCoreTokens[j]!;
        if (entry.tokenSet.has(qt)) {
          exactCoreMatches += 1;
          continue;
        }

        // Check close spelling match against entry's non-measurement tokens.
        const qSkel = qCoreSkeletons.get(qt) ?? "";
        let matchedFuzzy = false;
        if (qSkel) {
          for (let k = 0; k < entry.nonMeasurementTokens.length; k++) {
            const ct = entry.nonMeasurementTokens[k]!;
            const cSkel = entry.skeletonByToken.get(ct) ?? "";
            if (isTokenSpellingSimilar(qt, qSkel, ct, cSkel)) {
              fuzzyCoreMatches += 1;
              matchedFuzzy = true;
              break;
            }
          }
        }
        if (matchedFuzzy) continue;

        // Conservative partial match (only tokens >= 4 chars).
        if (qt.length >= 4) {
          for (let k = 0; k < entry.nonMeasurementTokens.length; k++) {
            const ct = entry.nonMeasurementTokens[k]!;
            if (ct.includes(qt) || (ct.length >= 4 && qt.includes(ct))) {
              partialMatches += 1;
              break;
            }
          }
        }
      }

      const totalCoreMatched = exactCoreMatches + fuzzyCoreMatches;
      const minCoreLen = Math.min(
        qCoreTokens.length,
        entry.nonMeasurementTokens.length,
      );
      const overlapRatio =
        minCoreLen > 0
          ? totalCoreMatched /
            Math.max(qCoreTokens.length, entry.nonMeasurementTokens.length)
          : 0;

      // Exact core name match with different measurements/voltage/model (e.g. 5L vs 15L, 110V vs 220V).
      const sameCoreName =
        parsedQuery.coreName.length >= 3 &&
        entry.coreName === parsedQuery.coreName;

      // Close spelling match covering all core tokens with >= 1 typo fix.
      const closeSpellingFull =
        fuzzyCoreMatches > 0 && totalCoreMatched === qCoreTokens.length;

      // Strong phrase / prefix containment (e.g. "Prestige Cooker Gasket" -> "Prestige Cooker Gasket 5L").
      const directPhraseMatch =
        parsedQuery.normalizedName.length >= 5 &&
        (entry.normalizedName.includes(parsedQuery.normalizedName) ||
          (entry.normalizedName.length >= 5 &&
            parsedQuery.normalizedName.includes(entry.normalizedName)));

      // Check measurement overlap (helps rank "Gaskit 5L" above "Gasket 3L").
      let sameMeasurementCount = 0;
      let queryMeasurementCount = 0;
      for (const qt of qTokens) {
        if (MEASUREMENT_OR_RATING_RE.test(qt) || FRACTION_RE.test(qt)) {
          queryMeasurementCount += 1;
          if (entry.tokenSet.has(qt)) sameMeasurementCount += 1;
        }
      }
      const measurementsAllMatch =
        queryMeasurementCount > 0 &&
        sameMeasurementCount === queryMeasurementCount;

      let reason: SimilarMatchReason | null = null;
      let rankScore = 999;

      if (closeSpellingFull && measurementsAllMatch) {
        reason = "spelling";
        rankScore = 10 + fuzzyCoreMatches;
      } else if (sameCoreName) {
        reason = "variant";
        rankScore = 20 - sameMeasurementCount;
      } else if (closeSpellingFull) {
        reason = "spelling";
        rankScore = 30 + fuzzyCoreMatches;
      } else if (directPhraseMatch) {
        reason = "keywords";
        rankScore = 40 - sameMeasurementCount;
      } else if (
        exactCoreMatches >= 2 ||
        (totalCoreMatched >= 2 && overlapRatio >= 0.5)
      ) {
        const brandHit =
          Boolean(entry.brandNormalized) && qCoreSet.has(entry.brandNormalized);
        reason = brandHit ? "brand_type" : "keywords";
        rankScore =
          (brandHit ? 48 : 55) -
          exactCoreMatches * 4 -
          fuzzyCoreMatches * 2 -
          sameMeasurementCount;
      } else if (
        qCoreTokens.length === 1 &&
        qCoreTokens[0]!.length >= 5 &&
        totalCoreMatched === 1
      ) {
        // Single distinctive word (e.g. "Compressor", "Thermostat", "Gaskit")
        reason = fuzzyCoreMatches > 0 ? "spelling" : "partial";
        rankScore = 80 + fuzzyCoreMatches * 5 - sameMeasurementCount;
      } else if (
        partialMatches >= 1 &&
        exactCoreMatches >= 1 &&
        qCoreTokens.length >= 2
      ) {
        reason = "partial";
        rankScore = 90 - exactCoreMatches * 3;
      }

      if (reason !== null) {
        results.push({ product: entry.product, reason, rankScore });
      }
    }

    results.sort((a, b) => {
      if (a.rankScore !== b.rankScore) return a.rankScore - b.rankScore;
      // Prefer active products over archived ones on equal relevance.
      const archA = a.product.archived ? 1 : 0;
      const archB = b.product.archived ? 1 : 0;
      if (archA !== archB) return archA - archB;
      const byName = nameCollator.compare(a.product.name, b.product.name);
      if (byName !== 0) return byName;
      return nameCollator.compare(a.product.sku, b.product.sku);
    });

    if (typeof options.maxResults === "number" && options.maxResults > 0) {
      return results.slice(0, options.maxResults);
    }
    return results;
  }
}
