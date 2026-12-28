import { useCallback, useMemo, useState } from "react";
import type { ManualStockLevel } from "../home/stockAlerts";
import {
  buildActiveFilterChips,
  cloneFilterState,
  countActiveFilterGroups,
  createEmptyFilterState,
  hasAnyActiveFilters,
  ProductFilterEngine,
  pruneIncompatibleSubcategories,
  removeFilterChip,
  type ActiveFilterChip,
  type CustomFilterFieldConfig,
  type ExtractedFilterOptions,
  type FilterableProduct,
  type InventoryFilterState,
  type NumericRangeFilter,
  type StockStatusFilterValue,
  type StockTrackingFilterValue,
} from "./productFilterEngine";

export interface UseInventoryFiltersOptions<T extends FilterableProduct> {
  products: readonly T[];
  knownCategories: readonly string[];
  customFieldConfigs?: ReadonlyMap<string, CustomFilterFieldConfig>;
  initialState?: InventoryFilterState;
  onResetStockAlertsUrl?: () => void;
}

export interface UseInventoryFiltersResult<T extends FilterableProduct> {
  engine: ProductFilterEngine<T>;
  appliedFilters: InventoryFilterState;
  draftFilters: InventoryFilterState;
  isOpen: boolean;
  /** Options computed for the currently applied filters (used for chips & sync). */
  appliedOptions: ExtractedFilterOptions;
  /** Options computed for draft categories inside the open filter sheet. */
  draftOptions: ExtractedFilterOptions;
  /** Products matching appliedFilters (before search query). */
  filteredProducts: T[];
  /** Live matching product count for draftFilters inside the filter sheet. */
  draftPreviewCount: number;
  activeGroupCount: number;
  hasActiveFilters: boolean;
  activeChips: ActiveFilterChip[];
  openSheet: () => void;
  cancelSheet: () => void;
  applyDraft: () => void;
  resetDraft: () => void;
  resetAllApplied: () => void;
  selectQuickCategory: (category: string) => void;
  removeChip: (chip: ActiveFilterChip) => void;
  toggleDraftCategory: (category: string) => void;
  toggleDraftSubcategory: (value: string) => void;
  toggleDraftBrand: (value: string) => void;
  toggleDraftModel: (value: string) => void;
  toggleDraftCapacity: (value: string) => void;
  toggleDraftSize: (value: string) => void;
  toggleDraftMaterial: (value: string) => void;
  toggleDraftCustomAttribute: (attrKey: string, value: string) => void;
  setDraftNumericRange: (attrKey: string, range: NumericRangeFilter) => void;
  toggleDraftStockStatus: (status: StockStatusFilterValue) => void;
  clearDraftStockStatuses: () => void;
  setDraftTrackingType: (tracking: StockTrackingFilterValue) => void;
  toggleDraftManualLevel: (level: ManualStockLevel) => void;
  setAppliedFiltersDirect: (next: InventoryFilterState) => void;
}

function toggleInArray<V>(arr: readonly V[], value: V): V[] {
  return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
}

/**
 * Reusable state hook for Phase 06.3 Advanced Product Filters.
 *
 * Maintains separate `appliedFilters` and `draftFilters` so Reset All / Cancel /
 * Escape / outside tap never accidentally mutate applied results until Apply is tapped.
 */
export function useInventoryFilters<T extends FilterableProduct>({
  products,
  knownCategories,
  customFieldConfigs,
  initialState,
  onResetStockAlertsUrl,
}: UseInventoryFiltersOptions<T>): UseInventoryFiltersResult<T> {
  const engine = useMemo(() => new ProductFilterEngine(products), [products]);

  const [appliedFilters, setAppliedFilters] = useState<InventoryFilterState>(
    () =>
      initialState ? cloneFilterState(initialState) : createEmptyFilterState(),
  );
  const [draftFilters, setDraftFilters] = useState<InventoryFilterState>(() =>
    cloneFilterState(appliedFilters),
  );
  const [isOpen, setIsOpen] = useState(false);

  const appliedOptions = useMemo(
    () =>
      engine.extractOptions(
        knownCategories,
        appliedFilters.categories,
        customFieldConfigs,
      ),
    [engine, knownCategories, appliedFilters.categories, customFieldConfigs],
  );

  const draftOptions = useMemo(
    () =>
      engine.extractOptions(
        knownCategories,
        draftFilters.categories,
        customFieldConfigs,
      ),
    [engine, knownCategories, draftFilters.categories, customFieldConfigs],
  );

  const filteredProducts = useMemo(
    () => engine.filter(appliedFilters),
    [engine, appliedFilters],
  );

  const draftPreviewCount = useMemo(() => {
    if (!isOpen) return filteredProducts.length;
    return engine.filter(draftFilters).length;
  }, [draftFilters, engine, filteredProducts.length, isOpen]);

  const activeGroupCount = useMemo(
    () => countActiveFilterGroups(appliedFilters),
    [appliedFilters],
  );

  const hasActiveFilters = useMemo(
    () => hasAnyActiveFilters(appliedFilters),
    [appliedFilters],
  );

  const activeChips = useMemo(
    () => buildActiveFilterChips(appliedFilters, appliedOptions),
    [appliedFilters, appliedOptions],
  );

  const openSheet = useCallback(() => {
    setDraftFilters(cloneFilterState(appliedFilters));
    setIsOpen(true);
  }, [appliedFilters]);

  const cancelSheet = useCallback(() => {
    setDraftFilters(cloneFilterState(appliedFilters));
    setIsOpen(false);
  }, [appliedFilters]);

  const applyDraft = useCallback(() => {
    const next = cloneFilterState(draftFilters);
    // Sync ?filter=stock-alerts URL when the user clears it via Apply.
    if (appliedFilters.stockAlertsOnly && !next.stockAlertsOnly) {
      onResetStockAlertsUrl?.();
    }
    setAppliedFilters(next);
    setIsOpen(false);
  }, [appliedFilters.stockAlertsOnly, draftFilters, onResetStockAlertsUrl]);

  const resetDraft = useCallback(() => {
    setDraftFilters(createEmptyFilterState());
  }, []);

  const resetAllApplied = useCallback(() => {
    const empty = createEmptyFilterState();
    setAppliedFilters(empty);
    setDraftFilters(cloneFilterState(empty));
    onResetStockAlertsUrl?.();
  }, [onResetStockAlertsUrl]);

  const selectQuickCategory = useCallback(
    (category: string) => {
      setAppliedFilters((prev) => {
        const nextCategories = category === "All" ? [] : [category];
        const prunedSubcategories = pruneIncompatibleSubcategories(
          nextCategories,
          prev.subcategories,
          appliedOptions.subcategoryCategories,
        );
        return {
          ...prev,
          categories: nextCategories,
          subcategories: prunedSubcategories,
        };
      });
    },
    [appliedOptions.subcategoryCategories],
  );

  const removeChip = useCallback(
    (chip: ActiveFilterChip) => {
      setAppliedFilters((prev) => {
        const next = removeFilterChip(prev, chip);
        if (chip.group === "category") {
          next.subcategories = pruneIncompatibleSubcategories(
            next.categories,
            next.subcategories,
            appliedOptions.subcategoryCategories,
          );
        }
        return next;
      });
      if (chip.group === "stockAlerts") {
        onResetStockAlertsUrl?.();
      }
    },
    [appliedOptions.subcategoryCategories, onResetStockAlertsUrl],
  );

  const toggleDraftCategory = useCallback(
    (category: string) => {
      setDraftFilters((prev) => {
        const nextCategories = toggleInArray(prev.categories, category);
        const prunedSubcategories = pruneIncompatibleSubcategories(
          nextCategories,
          prev.subcategories,
          draftOptions.subcategoryCategories,
        );
        return {
          ...prev,
          categories: nextCategories,
          subcategories: prunedSubcategories,
        };
      });
    },
    [draftOptions.subcategoryCategories],
  );

  const toggleDraftSubcategory = useCallback((value: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      subcategories: toggleInArray(prev.subcategories, value),
    }));
  }, []);

  const toggleDraftBrand = useCallback((value: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      brands: toggleInArray(prev.brands, value),
    }));
  }, []);

  const toggleDraftModel = useCallback((value: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      models: toggleInArray(prev.models, value),
    }));
  }, []);

  const toggleDraftCapacity = useCallback((value: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      capacities: toggleInArray(prev.capacities, value),
    }));
  }, []);

  const toggleDraftSize = useCallback((value: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      sizes: toggleInArray(prev.sizes, value),
    }));
  }, []);

  const toggleDraftMaterial = useCallback((value: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      materials: toggleInArray(prev.materials, value),
    }));
  }, []);

  const toggleDraftCustomAttribute = useCallback(
    (attrKey: string, value: string) => {
      setDraftFilters((prev) => {
        const existing = prev.customAttributes[attrKey] ?? [];
        const updated = toggleInArray(existing, value);
        const nextCustom = { ...prev.customAttributes };
        if (updated.length === 0) {
          delete nextCustom[attrKey];
        } else {
          nextCustom[attrKey] = updated;
        }
        return { ...prev, customAttributes: nextCustom };
      });
    },
    [],
  );

  const setDraftNumericRange = useCallback(
    (attrKey: string, range: NumericRangeFilter) => {
      setDraftFilters((prev) => {
        const nextRanges = { ...(prev.customNumericRanges ?? {}) };
        if (!range.min?.trim() && !range.max?.trim()) {
          delete nextRanges[attrKey];
        } else {
          nextRanges[attrKey] = range;
        }
        return { ...prev, customNumericRanges: nextRanges };
      });
    },
    [],
  );

  const toggleDraftStockStatus = useCallback(
    (status: StockStatusFilterValue) => {
      setDraftFilters((prev) => ({
        ...prev,
        stockStatuses: toggleInArray(prev.stockStatuses, status),
      }));
    },
    [],
  );

  const clearDraftStockStatuses = useCallback(() => {
    setDraftFilters((prev) => ({
      ...prev,
      stockStatuses: [],
      stockAlertsOnly: false,
    }));
  }, []);

  const setDraftTrackingType = useCallback(
    (tracking: StockTrackingFilterValue) => {
      setDraftFilters((prev) => ({
        ...prev,
        trackingType: tracking,
        manualLevels: tracking === "manual" ? prev.manualLevels : [],
      }));
    },
    [],
  );

  const toggleDraftManualLevel = useCallback((level: ManualStockLevel) => {
    setDraftFilters((prev) => ({
      ...prev,
      manualLevels: toggleInArray(prev.manualLevels, level),
    }));
  }, []);

  const setAppliedFiltersDirect = useCallback((next: InventoryFilterState) => {
    setAppliedFilters(cloneFilterState(next));
    setDraftFilters(cloneFilterState(next));
  }, []);

  return {
    engine,
    appliedFilters,
    draftFilters,
    isOpen,
    appliedOptions,
    draftOptions,
    filteredProducts,
    draftPreviewCount,
    activeGroupCount,
    hasActiveFilters,
    activeChips,
    openSheet,
    cancelSheet,
    applyDraft,
    resetDraft,
    resetAllApplied,
    selectQuickCategory,
    removeChip,
    toggleDraftCategory,
    toggleDraftSubcategory,
    toggleDraftBrand,
    toggleDraftModel,
    toggleDraftCapacity,
    toggleDraftSize,
    toggleDraftMaterial,
    toggleDraftCustomAttribute,
    setDraftNumericRange,
    toggleDraftStockStatus,
    clearDraftStockStatuses,
    setDraftTrackingType,
    toggleDraftManualLevel,
    setAppliedFiltersDirect,
  };
}
