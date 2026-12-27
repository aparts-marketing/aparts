import {
  buildProductSearchIndex,
  getQueryTokens,
  matchProductKeywords,
  normalizeMeasurements,
  normalizeSearchText,
  normalizeSKU,
  type ProductSearchIndexEntry,
  type RankedSearchResult,
  type SearchableProduct,
} from "./productSearch.ts";

export interface FuzzyVocabEntry {
  word: string;
  display: string;
  frequency: number;
  inName: boolean;
  skeleton: string;
}

export interface FuzzyVocabulary {
  entries: ReadonlyMap<string, FuzzyVocabEntry>;
  wordsByLength: ReadonlyMap<number, readonly string[]>;
  maxWordLength: number;
}

export interface FuzzyTokenCorrection {
  original: string;
  corrected: string;
  display: string;
  distance: number;
  similarity: number;
  inName: boolean;
  frequency: number;
}

export interface SearchSuggestionInfo {
  originalQuery: string;
  suggestedQuery: string;
  replacedTokens: ReadonlyArray<{ from: string; to: string }>;
}

export type IntelligentSearchMatchMode = "none" | "direct" | "mixed" | "fuzzy";

export interface IntelligentSearchResult<T extends SearchableProduct> {
  directMatches: RankedSearchResult<T>[];
  fuzzyMatches: RankedSearchResult<T>[];
  rankedResults: RankedSearchResult<T>[];
  results: T[];
  matchMode: IntelligentSearchMatchMode;
  hasDirectMatches: boolean;
  hasStrongDirectMatch: boolean;
  similarCount: number;
  suggestion: SearchSuggestionInfo | null;
  /** Words from direct/fuzzy query interpretation useful for safe UI highlighting. */
  highlightQuery: string;
}

const nameCollator = new Intl.Collator("en");
const HAS_DIGIT_RE = /\d/;
const PURE_ALPHA_RE = /^[a-z]+$/;

/**
 * Protects numbers, measurements (5L, 1.5L), voltages (220V), wattages (500W),
 * SKUs (AP-1002), model numbers, and short tokens (<= 3 chars) from fuzzy matching.
 */
export function isProtectedSearchToken(token: string): boolean {
  if (!token) return true;
  if (token.length <= 3) return true;
  if (HAS_DIGIT_RE.test(token)) return true;
  if (!PURE_ALPHA_RE.test(token)) return true;
  return false;
}

/**
 * Lightweight English consonant skeleton used solely as a conservative guard
 * for 5-character typos requiring edit distance 2 (e.g. "cuker" -> "ckr" == "cooker").
 */
export function getConsonantSkeleton(word: string): string {
  if (!word) return "";
  let out = word[0]!;
  let prev = out;
  for (let i = 1; i < word.length; i++) {
    const ch = word[i]!;
    if (ch === "a" || ch === "e" || ch === "i" || ch === "o" || ch === "u") {
      continue;
    }
    if (ch === prev) continue;
    out += ch;
    prev = ch;
  }
  return out;
}

// Reusable scratch buffers to keep Damerau-Levenshtein allocation-free during typing.
let _dlPrev2: Int32Array = new Int32Array(64);
let _dlPrev: Int32Array = new Int32Array(64);
let _dlCurr: Int32Array = new Int32Array(64);

function ensureScratch(len: number): void {
  if (_dlCurr.length > len) return;
  const nextSize = Math.max(len + 16, _dlCurr.length * 2);
  _dlPrev2 = new Int32Array(nextSize);
  _dlPrev = new Int32Array(nextSize);
  _dlCurr = new Int32Array(nextSize);
}

/**
 * Optimal string alignment (restricted Damerau-Levenshtein) distance with
 * early bailout when minimum row value exceeds maxDistance.
 * Handles missing letters, extra letters, substitutions, and adjacent transpositions.
 */
export function damerauLevenshteinDistance(
  a: string,
  b: string,
  maxDistance: number,
): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDistance) return maxDistance + 1;
  if (a === b) return 0;

  ensureScratch(n);

  for (let j = 0; j <= n; j++) {
    _dlPrev[j] = j;
  }

  for (let i = 1; i <= m; i++) {
    _dlCurr[0] = i;
    let rowMin = i;
    const ai = a.charCodeAt(i - 1);

    for (let j = 1; j <= n; j++) {
      const bj = b.charCodeAt(j - 1);
      const cost = ai === bj ? 0 : 1;
      let val = _dlPrev[j]! + 1; // deletion
      const ins = _dlCurr[j - 1]! + 1; // insertion
      if (ins < val) val = ins;
      const sub = _dlPrev[j - 1]! + cost; // substitution
      if (sub < val) val = sub;

      // Adjacent transposition (e.g. "gakset" <-> "gasket")
      if (
        i > 1 &&
        j > 1 &&
        ai === b.charCodeAt(j - 2) &&
        a.charCodeAt(i - 2) === bj
      ) {
        const trans = _dlPrev2[j - 2]! + 1;
        if (trans < val) val = trans;
      }

      _dlCurr[j] = val;
      if (val < rowMin) rowMin = val;
    }

    if (rowMin > maxDistance) {
      return maxDistance + 1;
    }

    // Rotate buffers
    const tmp = _dlPrev2;
    _dlPrev2 = _dlPrev;
    _dlPrev = _dlCurr;
    _dlCurr = tmp;
  }

  return _dlPrev[n]!;
}

/**
 * Conservative allowed edit distance bounds tuned for appliance spare-part names:
 * - 1-3 chars: exact/partial only (0)
 * - 4 chars: max 1 edit (strict similarity >= 0.72)
 * - 5 chars: max 1 edit, or 2 edits only with exact consonant skeleton match
 * - 6+ chars: max 2 edits with similarity >= 0.65
 */
export function getMaxFuzzyDistance(tokenLength: number): number {
  if (tokenLength <= 3) return 0;
  if (tokenLength === 4) return 1;
  return 2;
}

function isAcceptableFuzzyMatch(
  queryToken: string,
  candidate: FuzzyVocabEntry,
  distance: number,
  querySkeleton: string,
): boolean {
  if (distance <= 0) return false;
  const maxLen = Math.max(queryToken.length, candidate.word.length);
  const similarity = 1 - distance / maxLen;

  if (queryToken.length <= 3) return false;

  if (queryToken.length === 4) {
    if (distance > 1) return false;
    if (similarity < 0.72) return false;
    // Allow first-char transposition or matching first char
    return (
      queryToken[0] === candidate.word[0] ||
      (queryToken[0] === candidate.word[1] &&
        queryToken[1] === candidate.word[0])
    );
  }

  if (queryToken.length === 5) {
    if (distance === 1) {
      return (
        similarity >= 0.75 &&
        (queryToken[0] === candidate.word[0] ||
          (queryToken[0] === candidate.word[1] &&
            queryToken[1] === candidate.word[0]))
      );
    }
    if (distance === 2) {
      // Conservative phonetic skeleton guard so "cuker" -> "cooker" passes
      // without letting unrelated 5-letter words match each other.
      return (
        similarity >= 0.65 &&
        queryToken[0] === candidate.word[0] &&
        querySkeleton === candidate.skeleton
      );
    }
    return false;
  }

  // 6+ characters
  if (distance > 2) return false;
  if (similarity < 0.65) return false;
  if (distance === 1) {
    return (
      queryToken[0] === candidate.word[0] ||
      (queryToken[0] === candidate.word[1] &&
        queryToken[1] === candidate.word[0])
    );
  }
  return queryToken[0] === candidate.word[0];
}

function extractPreferredDisplayWord(
  rawText: string,
  displayMap: Map<string, string>,
): void {
  const matches = rawText.match(/[A-Za-z]+/g);
  if (!matches) return;
  for (let i = 0; i < matches.length; i++) {
    const raw = matches[i]!;
    if (raw.length < 4) continue;
    const lower = raw.toLowerCase();
    const existing = displayMap.get(lower);
    // Prefer Title Case words over ALL CAPS or all lowercase.
    const isTitleCase =
      raw[0] === raw[0]!.toUpperCase() &&
      raw.slice(1) === raw.slice(1).toLowerCase();
    if (!existing || isTitleCase) {
      displayMap.set(lower, raw);
    }
  }
}

function titleCase(word: string): string {
  return word ? word[0]!.toUpperCase() + word.slice(1) : word;
}

/**
 * Builds an ordinary-word vocabulary strictly from non-numeric words in product
 * names and optional searchable attributes. Excludes SKUs, model numbers,
 * measurements, ratings, and financial fields.
 */
export function buildFuzzyVocabulary<T extends SearchableProduct>(
  index: readonly ProductSearchIndexEntry<T>[],
): FuzzyVocabulary {
  const counts = new Map<string, { frequency: number; inName: boolean }>();
  const displayMap = new Map<string, string>();

  const recordToken = (token: string, inName: boolean) => {
    if (isProtectedSearchToken(token)) return;
    const prev = counts.get(token);
    if (prev) {
      prev.frequency += 1;
      if (inName) prev.inName = true;
    } else {
      counts.set(token, { frequency: 1, inName });
    }
  };

  for (let i = 0; i < index.length; i++) {
    const entry = index[i]!;
    extractPreferredDisplayWord(entry.product.name, displayMap);
    for (let j = 0; j < entry.nameTokens.length; j++) {
      recordToken(entry.nameTokens[j]!, true);
    }
    if (entry.product.category) {
      extractPreferredDisplayWord(entry.product.category, displayMap);
    }
    if (entry.product.brand) {
      extractPreferredDisplayWord(entry.product.brand, displayMap);
    }
    for (let j = 0; j < entry.extraTokens.length; j++) {
      recordToken(entry.extraTokens[j]!, false);
    }
  }

  const entries = new Map<string, FuzzyVocabEntry>();
  const buckets = new Map<number, string[]>();
  let maxWordLength = 0;

  for (const [word, meta] of counts.entries()) {
    const len = word.length;
    if (len > maxWordLength) maxWordLength = len;
    const entry: FuzzyVocabEntry = {
      word,
      display: displayMap.get(word) ?? titleCase(word),
      frequency: meta.frequency,
      inName: meta.inName,
      skeleton: getConsonantSkeleton(word),
    };
    entries.set(word, entry);
    let bucket = buckets.get(len);
    if (!bucket) {
      bucket = [];
      buckets.set(len, bucket);
    }
    bucket.push(word);
  }

  return {
    entries,
    wordsByLength: buckets,
    maxWordLength,
  };
}

/**
 * Finds all conservative fuzzy vocabulary matches for a single unprotected token,
 * sorted by edit distance, name presence, similarity, and frequency.
 */
export function findFuzzyWordMatches(
  token: string,
  vocab: FuzzyVocabulary,
): FuzzyTokenCorrection[] {
  if (isProtectedSearchToken(token)) return [];
  const maxDist = getMaxFuzzyDistance(token.length);
  if (maxDist <= 0) return [];

  const minLen = Math.max(4, token.length - maxDist);
  const maxLen = Math.min(vocab.maxWordLength, token.length + maxDist);
  const querySkeleton = getConsonantSkeleton(token);
  const matches: FuzzyTokenCorrection[] = [];

  for (let len = minLen; len <= maxLen; len++) {
    const bucket = vocab.wordsByLength.get(len);
    if (!bucket) continue;

    for (let i = 0; i < bucket.length; i++) {
      const candidateWord = bucket[i]!;
      if (candidateWord === token) continue;
      const entry = vocab.entries.get(candidateWord);
      if (!entry) continue;

      const effectiveMaxDist =
        token.length === 4 ? 1 : token.length === 5 ? 2 : maxDist;
      const dist = damerauLevenshteinDistance(
        token,
        candidateWord,
        effectiveMaxDist,
      );
      if (dist > effectiveMaxDist) continue;
      if (!isAcceptableFuzzyMatch(token, entry, dist, querySkeleton)) continue;

      const similarity =
        1 - dist / Math.max(token.length, candidateWord.length);
      matches.push({
        original: token,
        corrected: candidateWord,
        display: entry.display,
        distance: dist,
        similarity,
        inName: entry.inName,
        frequency: entry.frequency,
      });
    }
  }

  matches.sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance;
    if (a.inName !== b.inName) return a.inName ? -1 : 1;
    if (b.similarity !== a.similarity) return b.similarity - a.similarity;
    if (b.frequency !== a.frequency) return b.frequency - a.frequency;
    return nameCollator.compare(a.corrected, b.corrected);
  });

  return matches;
}

function tokenHasExactOrPartialInVocab(
  token: string,
  vocab: FuzzyVocabulary,
): boolean {
  if (vocab.entries.has(token)) return true;
  if (isProtectedSearchToken(token)) return true;
  // Check exact prefix / substring in vocab (so partial words like "machin" or "gask" stay valid)
  for (const word of vocab.entries.keys()) {
    if (word.includes(token)) return true;
  }
  return false;
}

function matchEntryTokenWithFuzzy(
  token: string,
  fuzzyCandidates: readonly string[],
  entry: ProductSearchIndexEntry,
): { matched: boolean; usedFuzzy: boolean; bestDist: number } {
  // Exact measurement & electrical rating tokens (e.g. "5l", "220v", "500w", "6mm")
  // must match EXACTLY — never substring (5l != 15l, 500w != 1500w, 6mm != 16mm) or fuzzy.
  if (/^\d+(?:\.\d+)?(?:l|kg|g|ml|mm|in|v|w|hz|a)$/.test(token)) {
    const exact =
      entry.nameTokenSet.has(token) || entry.extraTokenSet.has(token);
    return { matched: exact, usedFuzzy: false, bestDist: exact ? 0 : 99 };
  }

  // Bare numbers match exact numbers, numeric part of measurements ("5" -> "5l"), or SKU digits.
  if (/^\d+(?:\.\d+)?$/.test(token)) {
    if (entry.nameTokenSet.has(token) || entry.extraTokenSet.has(token)) {
      return { matched: true, usedFuzzy: false, bestDist: 0 };
    }
    const re = /^(\d+(?:\.\d+)?)(?:l|kg|g|ml|mm|in)$/;
    for (let i = 0; i < entry.nameTokens.length; i++) {
      const m = re.exec(entry.nameTokens[i]!);
      if (m && m[1] === token) {
        return { matched: true, usedFuzzy: false, bestDist: 0 };
      }
    }
    for (let i = 0; i < entry.extraTokens.length; i++) {
      const m = re.exec(entry.extraTokens[i]!);
      if (m && m[1] === token) {
        return { matched: true, usedFuzzy: false, bestDist: 0 };
      }
    }
    if (entry.skuNormalized.includes(token)) {
      return { matched: true, usedFuzzy: false, bestDist: 0 };
    }
    return { matched: false, usedFuzzy: false, bestDist: 99 };
  }

  // Direct exact/partial match for ordinary words (or mixed alphanumeric tokens/SKUs).
  if (entry.nameTokenSet.has(token) || entry.extraTokenSet.has(token)) {
    return { matched: true, usedFuzzy: false, bestDist: 0 };
  }
  for (let i = 0; i < entry.nameTokens.length; i++) {
    if (entry.nameTokens[i]!.includes(token)) {
      return { matched: true, usedFuzzy: false, bestDist: 0 };
    }
  }
  for (let i = 0; i < entry.extraTokens.length; i++) {
    if (entry.extraTokens[i]!.includes(token)) {
      return { matched: true, usedFuzzy: false, bestDist: 0 };
    }
  }
  if (entry.skuNormalized.includes(token)) {
    return { matched: true, usedFuzzy: false, bestDist: 0 };
  }

  // Protected tokens never fall back to fuzzy candidates.
  if (fuzzyCandidates.length === 0) {
    return { matched: false, usedFuzzy: false, bestDist: 99 };
  }

  for (let i = 0; i < fuzzyCandidates.length; i++) {
    const candidate = fuzzyCandidates[i]!;
    if (
      entry.nameTokenSet.has(candidate) ||
      entry.extraTokenSet.has(candidate)
    ) {
      return { matched: true, usedFuzzy: true, bestDist: i };
    }
  }

  return { matched: false, usedFuzzy: false, bestDist: 99 };
}

/**
 * Replaces misspelled tokens in the user's raw query while preserving valid
 * terms, numbers, measurements, and original spacing/casing.
 */
function buildSuggestedQueryText(
  rawQuery: string,
  replacements: ReadonlyMap<string, FuzzyTokenCorrection>,
): {
  suggestedQuery: string;
  replacedTokens: Array<{ from: string; to: string }>;
} {
  const replacedTokens: Array<{ from: string; to: string }> = [];
  const seen = new Set<string>();
  const trimmed = rawQuery.trim();

  const suggestedQuery = trimmed.replace(/[A-Za-z]+/g, (rawWord) => {
    const lower = rawWord.toLowerCase();
    const correction = replacements.get(lower);
    if (!correction) return rawWord;

    if (!seen.has(lower)) {
      seen.add(lower);
      replacedTokens.push({ from: rawWord, to: correction.display });
    }

    // Preserve single-word suggestion capitalization cleanly; for multi-word queries
    // keep the vocabulary's clean display casing (e.g. "Gaskit 5L" -> "Gasket 5L").
    return correction.display;
  });

  return { suggestedQuery, replacedTokens };
}

/**
 * Creates a reusable local search engine combining Phase 06.1 exact/partial/SKU
 * search with Phase 06.2 typo-tolerant fuzzy search and "Did you mean" suggestions.
 *
 * Indexes products ONCE per dataset change — never rebuilds on every keystroke.
 */
export class ProductSearchEngine<T extends SearchableProduct> {
  readonly index: readonly ProductSearchIndexEntry<T>[];
  readonly vocabulary: FuzzyVocabulary;
  private readonly correctionCache = new Map<
    string,
    readonly FuzzyTokenCorrection[]
  >();

  constructor(products: readonly T[]) {
    this.index = buildProductSearchIndex(products);
    this.vocabulary = buildFuzzyVocabulary(this.index);
  }

  private getFuzzyCandidates(token: string): readonly FuzzyTokenCorrection[] {
    if (isProtectedSearchToken(token)) return [];
    const cached = this.correctionCache.get(token);
    if (cached) return cached;
    const computed = findFuzzyWordMatches(token, this.vocabulary);
    // Bound cache size gently for long editing sessions.
    if (this.correctionCache.size > 256) {
      this.correctionCache.clear();
    }
    this.correctionCache.set(token, computed);
    return computed;
  }

  search(rawQuery: string): IntelligentSearchResult<T> {
    const trimmed = rawQuery.trim();
    const normalizedQuery = normalizeMeasurements(normalizeSearchText(trimmed));

    if (!normalizedQuery) {
      const ranked = this.index.map((entry) => ({
        product: entry.product,
        tier: 4 as const,
      }));
      return {
        directMatches: ranked,
        fuzzyMatches: [],
        rankedResults: ranked,
        results: ranked.map((r) => r.product),
        matchMode: "none",
        hasDirectMatches: true,
        hasStrongDirectMatch: true,
        similarCount: 0,
        suggestion: null,
        highlightQuery: "",
      };
    }

    const queryTokens = getQueryTokens(trimmed);
    const skuQuery = normalizeSKU(trimmed);

    // 1. Direct Phase 06.1 matching (tiers 1-6)
    const directMatches: RankedSearchResult<T>[] = [];
    const seenSkus = new Set<string>();
    let hasStrongDirectMatch = false;

    for (let i = 0; i < this.index.length; i++) {
      const entry = this.index[i]!;
      if (seenSkus.has(entry.skuNormalized)) continue;

      const outcome = matchProductKeywords(
        entry,
        normalizedQuery,
        queryTokens,
        skuQuery,
      );
      if (!outcome.matched) continue;

      seenSkus.add(entry.skuNormalized);
      if (outcome.tier <= 4) hasStrongDirectMatch = true;
      directMatches.push({ product: entry.product, tier: outcome.tier });
    }

    directMatches.sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      const byName = nameCollator.compare(a.product.name, b.product.name);
      if (byName !== 0) return byName;
      return nameCollator.compare(a.product.sku, b.product.sku);
    });

    // 2. Determine whether any unprotected token is eligible for typo tolerance
    const tokenCandidates = queryTokens.map((token) => ({
      token,
      inVocabOrPartial: tokenHasExactOrPartialInVocab(token, this.vocabulary),
      corrections: isProtectedSearchToken(token)
        ? []
        : this.getFuzzyCandidates(token),
    }));

    const hasAnyFuzzyToken = tokenCandidates.some(
      (t) => t.corrections.length > 0,
    );
    // Always append conservative fuzzy matches strictly BELOW direct matches when
    // eligible typo candidates exist (direct matches keep tiers 1-6; fuzzy gets tier 7).
    // "Did you mean" suggestions remain strictly hidden whenever hasStrongDirectMatch is true.
    const canRunFuzzy = hasAnyFuzzyToken;

    // Also compute fuzzy matches when there are weak/partial direct matches or 0 direct matches
    const fuzzyRankedWithScore: Array<{
      product: T;
      tier: 7;
      fuzzyScore: number;
    }> = [];

    if (canRunFuzzy && queryTokens.length > 0) {
      const candidateWordsPerToken = tokenCandidates.map((t) =>
        t.corrections.map((c) => c.corrected),
      );

      for (let i = 0; i < this.index.length; i++) {
        const entry = this.index[i]!;
        if (seenSkus.has(entry.skuNormalized)) continue;

        let allMatched = true;
        let usedFuzzy = false;
        let scoreSum = 0;

        for (let t = 0; t < queryTokens.length; t++) {
          const outcome = matchEntryTokenWithFuzzy(
            queryTokens[t]!,
            candidateWordsPerToken[t]!,
            entry,
          );
          if (!outcome.matched) {
            allMatched = false;
            break;
          }
          if (outcome.usedFuzzy) usedFuzzy = true;
          scoreSum += outcome.bestDist;
        }

        if (!allMatched || !usedFuzzy) continue;

        seenSkus.add(entry.skuNormalized);
        fuzzyRankedWithScore.push({
          product: entry.product,
          tier: 7,
          fuzzyScore: scoreSum,
        });
      }

      fuzzyRankedWithScore.sort((a, b) => {
        if (a.fuzzyScore !== b.fuzzyScore) return a.fuzzyScore - b.fuzzyScore;
        const byName = nameCollator.compare(a.product.name, b.product.name);
        if (byName !== 0) return byName;
        return nameCollator.compare(a.product.sku, b.product.sku);
      });
    }

    const fuzzyMatches: RankedSearchResult<T>[] = fuzzyRankedWithScore.map(
      (item) => ({ product: item.product, tier: item.tier }),
    );

    const rankedResults =
      fuzzyMatches.length > 0
        ? [...directMatches, ...fuzzyMatches]
        : directMatches;

    // 3. Build high-confidence "Did you mean" suggestion ONLY when no strong direct match exists
    let suggestion: SearchSuggestionInfo | null = null;
    if (!hasStrongDirectMatch && hasAnyFuzzyToken && fuzzyMatches.length > 0) {
      const replacements = new Map<string, FuzzyTokenCorrection>();
      for (let i = 0; i < tokenCandidates.length; i++) {
        const tc = tokenCandidates[i]!;
        if (tc.inVocabOrPartial) continue;
        const best = tc.corrections[0];
        if (!best) continue;
        // Prefer replacements that actually appear in the top matched fuzzy products
        replacements.set(tc.token, best);
      }

      if (replacements.size > 0) {
        const { suggestedQuery, replacedTokens } = buildSuggestedQueryText(
          trimmed,
          replacements,
        );
        if (
          replacedTokens.length > 0 &&
          suggestedQuery.toLowerCase() !== trimmed.toLowerCase()
        ) {
          suggestion = {
            originalQuery: trimmed,
            suggestedQuery,
            replacedTokens,
          };
        }
      }
    }

    const hasDirectMatches = directMatches.length > 0;
    const matchMode: IntelligentSearchMatchMode =
      hasDirectMatches && fuzzyMatches.length > 0
        ? "mixed"
        : hasDirectMatches
          ? "direct"
          : fuzzyMatches.length > 0
            ? "fuzzy"
            : "none";

    // Highlight direct tokens plus corrected word when displaying fuzzy results.
    const highlightQuery =
      suggestion && matchMode === "fuzzy" ? suggestion.suggestedQuery : trimmed;

    return {
      directMatches,
      fuzzyMatches,
      rankedResults,
      results: rankedResults.map((r) => r.product),
      matchMode,
      hasDirectMatches,
      hasStrongDirectMatch,
      similarCount: fuzzyMatches.length,
      suggestion,
      highlightQuery,
    };
  }
}

/**
 * Convenience helper for one-off or reusable fuzzy product searches.
 */
export function FuzzyProductSearch<T extends SearchableProduct>(
  products: readonly T[],
  rawQuery: string,
): IntelligentSearchResult<T> {
  return new ProductSearchEngine(products).search(rawQuery);
}

/**
 * Formats similar-result count text (e.g. "1 similar product found", "6 similar products found").
 */
export function formatSimilarResultCount(count: number): string {
  const safe = Math.max(0, Math.trunc(count));
  const formatted = safe.toLocaleString("en-IN");
  return `${formatted} ${safe === 1 ? "similar product found" : "similar products found"}`;
}
