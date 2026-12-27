import { useMemo } from "react";
import {
  getActiveInventoryProducts,
  sampleInventoryProducts,
  type InventoryProduct,
} from "./inventoryData";
import { useProductSearch } from "./useProductSearch";
import { useRecentSearches } from "./useRecentSearches";

export const GLOBAL_SEARCH_RESULT_LIMIT = 8;

/**
 * Reusable Global Product Search hook (Phase 06.4).
 *
 * - Reuses the exact Phase 06.1 + 06.2 ProductSearchEngine and useRecentSearches
 * - Searches ALL active products independently of Inventory category/filter state
 * - Displays up to 8 compact matching rows initially while reporting total count
 */
export function useGlobalProductSearch(
  query: string,
  products: readonly InventoryProduct[] = sampleInventoryProducts,
  limit = GLOBAL_SEARCH_RESULT_LIMIT,
) {
  const activeProducts = useMemo(
    () => getActiveInventoryProducts(products),
    [products],
  );

  const search = useProductSearch(activeProducts, query);
  const history = useRecentSearches();

  const visibleResults = useMemo(
    () => search.results.slice(0, Math.max(1, limit)),
    [limit, search.results],
  );

  const totalCount = search.results.length;
  const hasMore = totalCount > visibleResults.length;

  return {
    ...search,
    activeProducts,
    visibleResults,
    totalCount,
    hasMore,
    recentSearches: history.searches,
    saveRecentSearch: history.saveSearch,
    removeRecentSearch: history.removeSearch,
    clearAllRecentSearches: history.clearAll,
  };
}
