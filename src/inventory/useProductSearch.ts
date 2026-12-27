import { useDeferredValue, useMemo } from "react";
import {
  formatSimilarResultCount,
  ProductSearchEngine,
  type IntelligentSearchMatchMode,
  type SearchSuggestionInfo,
} from "./fuzzyProductSearch";
import {
  formatSearchResultCount,
  getQueryTokens,
  type SearchableProduct,
} from "./productSearch";

export interface UseProductSearchResult<T extends SearchableProduct> {
  /** Matched products sorted by Phase 06.1–06.2 priority tiers (direct before fuzzy). */
  results: T[];
  /** True when the trimmed query contains at least one searchable character. */
  isSearching: boolean;
  /** Normalized meaningful tokens from the active query. */
  queryTokens: string[];
  /** Dynamic result count text (e.g. "1 product found", "6 similar products found"). */
  resultCountLabel: string;
  /** Whether results come from direct, mixed, fuzzy, or zero matches. */
  matchMode: IntelligentSearchMatchMode;
  /** True when at least one non-fuzzy direct match exists. */
  hasDirectMatches: boolean;
  /** True when at least one strong direct match (tiers 1–4) exists. */
  hasStrongDirectMatch: boolean;
  /** Number of fuzzy fallback matches shown. */
  similarCount: number;
  /** Optional high-confidence "Did you mean" correction when no strong direct match exists. */
  suggestion: SearchSuggestionInfo | null;
  /** Query string used for safe UI highlighting (includes suggested term for fuzzy-only mode). */
  highlightQuery: string;
}

/**
 * Reusable intelligent product search hook (Phase 06.1 + 06.2).
 *
 * - Builds the normalized & fuzzy vocabulary index ONCE per product collection
 *   change (never rebuilds on every keystroke).
 * - Uses React useDeferredValue so typing stays responsive on 5,000+ products
 *   with zero artificial debounce delay.
 */
export function useProductSearch<T extends SearchableProduct>(
  products: readonly T[],
  query: string,
): UseProductSearchResult<T> {
  const engine = useMemo(() => new ProductSearchEngine(products), [products]);
  const deferredQuery = useDeferredValue(query);
  const trimmed = deferredQuery.trim();
  const isSearching = trimmed.length > 0;

  const outcome = useMemo(() => {
    if (!isSearching) return null;
    return engine.search(trimmed);
  }, [engine, isSearching, trimmed]);

  const queryTokens = useMemo(
    () => (isSearching ? getQueryTokens(trimmed) : []),
    [isSearching, trimmed],
  );

  const results = outcome ? outcome.results : (products as T[]);
  const matchMode: IntelligentSearchMatchMode = outcome
    ? outcome.matchMode
    : "none";
  const hasDirectMatches = outcome ? outcome.hasDirectMatches : true;
  const hasStrongDirectMatch = outcome ? outcome.hasStrongDirectMatch : true;
  const similarCount = outcome ? outcome.similarCount : 0;
  const suggestion = outcome ? outcome.suggestion : null;
  const highlightQuery = outcome ? outcome.highlightQuery : "";

  const resultCountLabel = useMemo(() => {
    if (matchMode === "fuzzy") {
      return formatSimilarResultCount(similarCount);
    }
    return formatSearchResultCount(results.length);
  }, [matchMode, results.length, similarCount]);

  return {
    results,
    isSearching,
    queryTokens,
    resultCountLabel,
    matchMode,
    hasDirectMatches,
    hasStrongDirectMatch,
    similarCount,
    suggestion,
    highlightQuery,
  };
}
