import { useCallback, useEffect, useMemo, useState } from "react";
import { usePriceVisibility } from "./PriceVisibilityProvider";
import {
  DEFAULT_PRODUCT_SORT,
  getAvailableSortOptions,
  getSortOptionMeta,
  readInventorySortPreference,
  resolveEffectiveSort,
  writeInventorySortPreference,
  type ProductSortOption,
} from "./productSortEngine";

/**
 * Persistent Inventory sorting hook (Phase 06.4).
 *
 * - Reads `aparts.inventory.sortBy` synchronously to prevent initial sort flash
 * - Automatically falls back to Default if the active price visibility mode
 *   hides the currently selected price sort
 */
export function useInventorySort(userId?: string) {
  const { mode: priceMode } = usePriceVisibility();
  const [rawSort, setRawSort] = useState<ProductSortOption>(() =>
    readInventorySortPreference(userId),
  );

  useEffect(() => {
    setRawSort(readInventorySortPreference(userId));
  }, [userId]);

  const effectiveSort = useMemo(
    () => resolveEffectiveSort(rawSort, priceMode),
    [rawSort, priceMode],
  );

  // Persist fallback to Default whenever privacy mode makes current price sort incompatible.
  useEffect(() => {
    if (effectiveSort !== rawSort) {
      setRawSort(effectiveSort);
      writeInventorySortPreference(effectiveSort, userId);
    }
  }, [effectiveSort, rawSort, userId]);

  const setSort = useCallback(
    (next: ProductSortOption) => {
      const safe = resolveEffectiveSort(next, priceMode);
      setRawSort(safe);
      writeInventorySortPreference(safe, userId);
    },
    [priceMode, userId],
  );

  const resetSort = useCallback(() => {
    setRawSort(DEFAULT_PRODUCT_SORT);
    writeInventorySortPreference(DEFAULT_PRODUCT_SORT, userId);
  }, [userId]);

  const availableOptions = useMemo(
    () => getAvailableSortOptions(priceMode),
    [priceMode],
  );

  const activeMeta = useMemo(
    () => getSortOptionMeta(effectiveSort),
    [effectiveSort],
  );

  return {
    sort: effectiveSort,
    activeMeta,
    isDefault: effectiveSort === DEFAULT_PRODUCT_SORT,
    availableOptions,
    setSort,
    resetSort,
  };
}
