import { loadBillingDraft } from "../billing/billingLogic";
import { loadPostingStore } from "../billing/postingService";
import { addFromInventory } from "../billing/addFromInventory";
import { demoCatalog, demoCatalogChange } from "../product-details/catalogDemo";
import { setLocalArchive } from "../data/localProductChanges";
import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useNavigate,
  useNavigationType,
  useSearchParams,
} from "react-router-dom";
import { saveCurrentScrollPosition } from "../app/useScrollRestoration";
import { StatusBadge } from "../design-system/components";
import {
  getProductPhotos,
  ProductImageViewer,
  useProductImageViewer,
} from "../image-viewer";
import {
  evaluateProductStock,
  type StockAlertProduct,
} from "../home/stockAlerts";
import { ActiveFilterChips } from "./ActiveFilterChips";
import { CategoryChips } from "./CategoryChips";
import { resolveCategoryFromUrlParam } from "../categories/categoryRules";
import { resolveSubcategoryFromUrlParam } from "../categories/subcategoryRules";
import { isNumericFieldType } from "../categories/customFieldRules";
import {
  useCategoryCatalog,
  useCustomFieldCatalog,
  useProductCatalog,
} from "../data";
import {
  getActiveInventoryProducts,
  getCategoryCounts,
  getToolbarLabel,
  type InventoryProduct,
} from "./inventoryData";
import { InventoryEmptyState } from "./InventoryEmptyState";
import { InventoryFilterButton } from "./InventoryFilterButton";
import { InventoryFilterSheet } from "./InventoryFilterSheet";
import { InventoryHeader } from "./InventoryHeader";
import type { InventoryViewMode } from "./InventoryPreferences";
import { InventorySortControl } from "./InventorySortControl";
import { ProductContentArea } from "./ProductContentArea";
import {
  cloneFilterState,
  createEmptyFilterState,
  normalizeFilterValue,
  type CustomFilterFieldConfig,
} from "./productFilterEngine";
import { ProductListToolbar } from "./ProductListToolbar";
import { ProductSearchBar } from "./ProductSearchBar";
import { ProductSearchEngine } from "./fuzzyProductSearch";
import {
  ProductQuickActions,
  useProductQuickActions,
} from "./ProductQuickActions";
import { sortProducts } from "./productSortEngine";
import { RecentSearchPanel } from "./RecentSearchPanel";
import { SearchSuggestion } from "./SearchSuggestion";
import { StockInformationSheet } from "./StockInformationSheet";
import { useInventoryFilters } from "./useInventoryFilters";
import {
  readInventorySessionState,
  saveInventorySessionState,
  useInventoryScrollRestoration,
} from "./useInventoryScrollRestoration";
import { useInventorySort } from "./useInventorySort";
import { useInventoryViewMode } from "./useInventoryViewMode";
import { useProductSearch } from "./useProductSearch";
import { useRecentSearches } from "./useRecentSearches";
import { useStockInfoSheet } from "./useStockInfoSheet";
import type { VirtualListScrollHandle } from "./VirtualProductList";

const sortCollator = new Intl.Collator("en");

export interface InventoryPageProps {
  role?: import("../more/menuConfig").UserRole;
  /** Optional product catalog override; defaults to unified IndexedDB + sample catalog. */
  products?: readonly InventoryProduct[];
  /** Optional virtualization override (used strictly by dev performance benchmarks). */
  forceVirtual?: boolean;
}

/**
 * Main Inventory page layout (Phase 05.1–06.3).
 *
 * - Compact title area with real active product count & "+ Add Product" CTA
 * - Sticky search bar + active-counted filter trigger pinned cleanly below AppHeader
 * - Intelligent search: exact/partial/multi-keyword/SKU + typo tolerance,
 *   "Did you mean" suggestions, similar-results notice, and recent searches
 * - Data-driven advanced filters (mobile bottom sheet / desktop side drawer)
 * - Synchronized category quick chips + removable active filter chips
 * - Toolbar with dynamic label/count, price visibility selector & persistent List/Grid switch
 * - Smart anchor-based scroll restoration across view switches and orientation changes
 * - Preserves incoming ?filter=stock-alerts from Home Low Stock Alerts
 */
export function InventoryPage({
  role = "owner",
  products: providedProducts,
  forceVirtual,
}: InventoryPageProps) {
  const {
    categories: liveCategories,
    subcategories: liveSubcategories,
    inventoryCategoryNames,
    isLoading: categoriesLoading,
  } = useCategoryCatalog();
  const { products: catalogProducts, refreshCatalog } = useProductCatalog();
  const { customFields } = useCustomFieldCatalog();
  const products = providedProducts ?? catalogProducts;

  const customFieldConfigs = useMemo(() => {
    const map = new Map<string, CustomFilterFieldConfig>();
    for (const field of customFields) {
      const key = normalizeFilterValue(field.attributeKey);
      if (!key) continue;
      // Prefer active/filterable config when multiple scopes share an attributeKey.
      const prev = map.get(key);
      if (!prev || (!prev.filterable && field.filterable) || !field.archived) {
        map.set(key, {
          label: field.name,
          filterable: field.archived ? false : field.filterable,
          isNumeric: isNumericFieldType(field.type),
          unit: field.unit ?? field.units?.[0] ?? null,
        });
      }
    }
    return map;
  }, [customFields]);
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const stockAlertsOnlyUrl = searchParams.get("filter") === "stock-alerts";
  const urlQueryParam = searchParams.get("q") ?? "";
  const urlCategoryParam = searchParams.get("category") ?? "";
  const urlSubcategoryParam = searchParams.get("subcategory") ?? "";
  const sessionKey = stockAlertsOnlyUrl
    ? "/inventory?filter=stock-alerts"
    : urlCategoryParam || urlSubcategoryParam
      ? `/inventory?category=${encodeURIComponent(urlCategoryParam)}&subcategory=${encodeURIComponent(urlSubcategoryParam)}`
      : "/inventory";

  const resolvedUrlCategory = useMemo(
    () => resolveCategoryFromUrlParam(urlCategoryParam, liveCategories),
    [liveCategories, urlCategoryParam],
  );

  const resolvedUrlSubcategory = useMemo(
    () =>
      resolveSubcategoryFromUrlParam(
        urlSubcategoryParam,
        liveSubcategories,
        resolvedUrlCategory?.id ?? null,
      ),
    [liveSubcategories, resolvedUrlCategory?.id, urlSubcategoryParam],
  );

  const initialSessionState = useMemo(
    () =>
      navigationType === "POP" ? readInventorySessionState(sessionKey) : null,
    // Read once on mount for POP restoration only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (urlQueryParam.trim().length > 0) return urlQueryParam;
    return initialSessionState?.searchQuery ?? "";
  });
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const searchAreaRef = useRef<HTMLDivElement | null>(null);
  const {
    searches: recentSearches,
    saveSearch: saveRecentSearch,
    removeSearch: removeRecentSearch,
    clearAll: clearAllRecentSearches,
  } = useRecentSearches();
  const { viewMode, setViewMode } = useInventoryViewMode();
  const sortState = useInventorySort();
  const virtualScrollHandleRef = useRef<VirtualListScrollHandle | null>(null);

  const activeProducts = useMemo(
    () => getActiveInventoryProducts(products),
    [products],
  );

  const handleClearStockAlertFilterUrl = useCallback(() => {
    if (
      searchParams.get("filter") !== "stock-alerts" &&
      !searchParams.has("category") &&
      !searchParams.has("subcategory")
    ) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete("filter");
    next.delete("category");
    next.delete("subcategory");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleClearCategoryUrl = useCallback(() => {
    if (!searchParams.has("category") && !searchParams.has("subcategory")) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete("category");
    next.delete("subcategory");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleClearSubcategoryUrl = useCallback(() => {
    if (!searchParams.has("subcategory")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("subcategory");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const initialFilters = useMemo(() => {
    // Incoming global search (?q=) must never be silently hidden by stale category filters.
    if (urlQueryParam.trim().length > 0 && navigationType !== "POP") {
      return createEmptyFilterState({ stockAlertsOnly: stockAlertsOnlyUrl });
    }
    if (
      urlCategoryParam.trim().length > 0 ||
      urlSubcategoryParam.trim().length > 0
    ) {
      const catName = resolvedUrlCategory?.name;
      const subName = resolvedUrlSubcategory?.name;
      return createEmptyFilterState({
        categories: catName ? [catName] : [],
        subcategories: subName ? [subName.toLowerCase()] : [],
        stockAlertsOnly: stockAlertsOnlyUrl,
      });
    }
    if (initialSessionState?.filters) {
      return cloneFilterState({
        ...initialSessionState.filters,
        stockAlertsOnly:
          stockAlertsOnlyUrl || initialSessionState.filters.stockAlertsOnly,
      });
    }
    return createEmptyFilterState({
      categories:
        initialSessionState?.category && initialSessionState.category !== "All"
          ? [initialSessionState.category]
          : [],
      stockAlertsOnly: stockAlertsOnlyUrl,
    });
  }, [
    initialSessionState,
    navigationType,
    resolvedUrlCategory?.name,
    resolvedUrlSubcategory?.name,
    stockAlertsOnlyUrl,
    urlCategoryParam,
    urlQueryParam,
    urlSubcategoryParam,
  ]);

  const filters = useInventoryFilters({
    products: activeProducts,
    knownCategories: inventoryCategoryNames,
    customFieldConfigs,
    initialState: initialFilters,
    onResetStockAlertsUrl: handleClearStockAlertFilterUrl,
  });

  // Sync incoming ?category= / ?subcategory= once IndexedDB categories finish loading.
  const lastSyncedCategoryKeyRef = useRef<string>("");
  useEffect(() => {
    if (!urlCategoryParam.trim() && !urlSubcategoryParam.trim()) {
      lastSyncedCategoryKeyRef.current = "";
      return;
    }
    if (categoriesLoading) return;
    const targetCatName = resolvedUrlCategory?.name ?? urlCategoryParam.trim();
    const targetSubName =
      resolvedUrlSubcategory?.name ?? urlSubcategoryParam.trim();
    const syncKey = `${urlCategoryParam}::${targetCatName}::${urlSubcategoryParam}::${targetSubName}`;
    if (lastSyncedCategoryKeyRef.current === syncKey) return;
    lastSyncedCategoryKeyRef.current = syncKey;
    filters.setAppliedFiltersDirect(
      createEmptyFilterState({
        categories: targetCatName ? [targetCatName] : [],
        subcategories: targetSubName
          ? [targetSubName.toLowerCase().trim()]
          : [],
        stockAlertsOnly: stockAlertsOnlyUrl,
      }),
    );
  }, [
    categoriesLoading,
    filters,
    resolvedUrlCategory?.name,
    resolvedUrlSubcategory?.name,
    stockAlertsOnlyUrl,
    urlCategoryParam,
    urlSubcategoryParam,
  ]);

  // Sync incoming ?q= changes while already on /inventory (e.g. Global Search -> View all results).
  const prevUrlQueryRef = useRef<string>(urlQueryParam);
  useEffect(() => {
    if (urlQueryParam === prevUrlQueryRef.current) return;
    prevUrlQueryRef.current = urlQueryParam;
    if (urlQueryParam.trim().length > 0) {
      setSearchQuery(urlQueryParam);
      filters.setAppliedFiltersDirect(
        createEmptyFilterState({ stockAlertsOnly: stockAlertsOnlyUrl }),
      );
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [filters, stockAlertsOnlyUrl, urlQueryParam]);

  const stockAlertsOnly = filters.appliedFilters.stockAlertsOnly;
  const selectedCategory: string =
    filters.appliedFilters.categories.length === 1
      ? (filters.appliedFilters.categories[0] ?? "All")
      : "All";

  const handleSelectQuickCategory = useCallback(
    (category: string) => {
      if (category === "All") {
        handleClearCategoryUrl();
      } else if (searchParams.has("category")) {
        const matched = liveCategories.find((c) => c.name === category);
        const next = new URLSearchParams(searchParams);
        next.set("category", matched ? matched.id : category);
        setSearchParams(next, { replace: true });
      }
      filters.selectQuickCategory(category);
    },
    [
      filters,
      handleClearCategoryUrl,
      liveCategories,
      searchParams,
      setSearchParams,
    ],
  );

  // Persist category, search, and full applied filter state for Back restoration.
  useEffect(() => {
    saveInventorySessionState(sessionKey, {
      category: selectedCategory,
      searchQuery,
      filters: filters.appliedFilters,
    });
  }, [sessionKey, selectedCategory, searchQuery, filters.appliedFilters]);

  // Dismiss Recent Searches when tapping outside the search bar/panel.
  useEffect(() => {
    if (!isSearchFocused || clearConfirmOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const container = searchAreaRef.current;
      if (container && !container.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isSearchFocused, clearConfirmOpen]);

  const {
    openSku: viewerSku,
    initialIndex: viewerInitialIndex,
    triggerElRef: viewerTriggerRef,
    openViewer,
    closeViewer,
  } = useProductImageViewer();

  const {
    openSku: stockSheetSku,
    openStockInfo,
    closeStockInfo,
  } = useStockInfoSheet();

  const {
    openSku: actionsSku,
    openMode: actionsMode,
    triggerEl: actionsTriggerEl,
    openActions,
    openArchive,
    closeActions,
  } = useProductQuickActions();

  const productBySku = useMemo(() => {
    const map = new Map<string, InventoryProduct>();
    for (let i = 0; i < products.length; i++) {
      const p = products[i]!;
      map.set(p.sku.toLowerCase(), p);
    }
    return map;
  }, [products]);

  const viewerProduct = viewerSku
    ? (productBySku.get(viewerSku.toLowerCase()) ?? null)
    : null;
  const stockSheetProduct = stockSheetSku
    ? (productBySku.get(stockSheetSku.toLowerCase()) ?? null)
    : null;
  const actionsProduct = actionsSku
    ? (productBySku.get(actionsSku.toLowerCase()) ?? null)
    : null;

  const viewerPhotos = useMemo(
    () => (viewerProduct ? getProductPhotos(viewerProduct) : []),
    [viewerProduct],
  );

  const categoryCounts = useMemo(
    () =>
      getCategoryCounts(activeProducts, {
        stockAlertsOnly,
        knownCategories: inventoryCategoryNames,
      }),
    [activeProducts, inventoryCategoryNames, stockAlertsOnly],
  );

  // Filter strictly via ProductFilterEngine BEFORE search so fuzzy matching
  // can never override an explicit filter selection.
  const filteredByFilters = useMemo(() => {
    const items = [...filters.filteredProducts];
    if (stockAlertsOnly) {
      const cache = new Map<
        string,
        NonNullable<ReturnType<typeof evaluateProductStock>>
      >();
      for (let i = 0; i < items.length; i++) {
        const res = evaluateProductStock(items[i]!);
        if (res) cache.set(items[i]!.sku, res);
      }
      items.sort((a, b) => {
        const evalA = cache.get(a.sku);
        const evalB = cache.get(b.sku);
        if (evalA && evalB) {
          if (evalA.priority !== evalB.priority) {
            return evalA.priority - evalB.priority;
          }
          if (evalA.sortOrder !== evalB.sortOrder) {
            return evalA.sortOrder - evalB.sortOrder;
          }
        }
        const byName = sortCollator.compare(a.name, b.name);
        if (byName !== 0) return byName;
        return sortCollator.compare(a.sku, b.sku);
      });
    } else {
      items.sort((a, b) => {
        const byName = sortCollator.compare(a.name, b.name);
        if (byName !== 0) return byName;
        return sortCollator.compare(a.sku, b.sku);
      });
    }
    return items;
  }, [filters.filteredProducts, stockAlertsOnly]);

  const {
    results: searchMatchedProducts,
    isSearching,
    resultCountLabel,
    matchMode,
    suggestion,
    highlightQuery: searchHighlightQuery,
  } = useProductSearch(filteredByFilters, searchQuery);

  // When sort === "default", search relevance ranking (or stock-alert priority) is preserved.
  const filteredProducts = useMemo(
    () =>
      sortState.isDefault
        ? searchMatchedProducts
        : sortProducts(searchMatchedProducts, sortState.sort),
    [searchMatchedProducts, sortState.isDefault, sortState.sort],
  );

  // Exact live preview count inside Filter Sheet (reflects search + draft filters combined).
  const fullSearchEngine = useMemo(
    () =>
      filters.isOpen && isSearching
        ? new ProductSearchEngine(activeProducts)
        : null,
    [activeProducts, filters.isOpen, isSearching],
  );
  const draftCombinedPreviewCount = useMemo(() => {
    if (!filters.isOpen || !isSearching || !fullSearchEngine) {
      return filters.draftPreviewCount;
    }
    const matchedSkus = new Set(
      fullSearchEngine.search(searchQuery).results.map((p) => p.sku),
    );
    const draftMatches = filters.engine.filter(filters.draftFilters);
    let count = 0;
    for (let i = 0; i < draftMatches.length; i++) {
      if (matchedSkus.has(draftMatches[i]!.sku)) count += 1;
    }
    return count;
  }, [
    filters.draftFilters,
    filters.draftPreviewCount,
    filters.engine,
    filters.isOpen,
    fullSearchEngine,
    isSearching,
    searchQuery,
  ]);

  const hasActiveFilters = filters.hasActiveFilters;
  const hasAdvancedFilters =
    filters.activeGroupCount >
    (filters.appliedFilters.categories.length === 1 ? 1 : 0);
  const toolbarLabel =
    filters.appliedFilters.categories.length > 1
      ? "Filtered Products"
      : getToolbarLabel(selectedCategory, stockAlertsOnly);

  const { captureBeforeViewChange } = useInventoryScrollRestoration({
    viewMode,
    productCount: filteredProducts.length,
    virtualScrollHandleRef,
  });

  const handleSearchChange = useCallback((nextQuery: string) => {
    setSearchQuery(nextQuery);
    // Start new search results near the top without affecting Back restoration.
    if (nextQuery.trim().length > 0 && window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  const handleSubmitSearch = useCallback(
    (submittedQuery: string) => {
      if (submittedQuery.trim().length > 0 && filteredProducts.length > 0) {
        saveRecentSearch(submittedQuery);
      }
      setIsSearchFocused(false);
    },
    [filteredProducts.length, saveRecentSearch],
  );

  const handleAcceptSuggestion = useCallback(
    (suggestedQuery: string) => {
      setSearchQuery(suggestedQuery);
      saveRecentSearch(suggestedQuery);
      setIsSearchFocused(false);
      if (window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    },
    [saveRecentSearch],
  );

  const handleSelectRecentSearch = useCallback(
    (query: string) => {
      setSearchQuery(query);
      saveRecentSearch(query);
      setIsSearchFocused(false);
      if (window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    },
    [saveRecentSearch],
  );

  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
  }, []);

  const handleChangeViewMode = useCallback(
    (nextMode: InventoryViewMode) => {
      if (nextMode === viewMode) return;
      captureBeforeViewChange();
      setViewMode(nextMode);
    },
    [viewMode, captureBeforeViewChange, setViewMode],
  );

  const handleAddProduct = useCallback(() => {
    saveCurrentScrollPosition(sessionKey);
    navigate("/inventory/new");
  }, [navigate, sessionKey]);

  const handleSelectProduct = useCallback(
    (product: InventoryProduct, replaceHistory = false) => {
      if (searchQuery.trim().length > 0 && filteredProducts.length > 0) {
        saveRecentSearch(searchQuery);
      }
      saveCurrentScrollPosition(sessionKey);
      navigate(`/inventory/${encodeURIComponent(product.sku)}`, {
        replace: replaceHistory,
      });
    },
    [
      filteredProducts.length,
      navigate,
      saveRecentSearch,
      searchQuery,
      sessionKey,
    ],
  );

  const handleCardSelect = useCallback(
    (product: InventoryProduct) => handleSelectProduct(product),
    [handleSelectProduct],
  );

  const handleOpenImagePreview = useCallback(
    (product: InventoryProduct, triggerEl?: HTMLElement | null) => {
      openViewer(product.sku, 0, triggerEl);
    },
    [openViewer],
  );

  const handleOpenStockInfo = useCallback(
    (product: StockAlertProduct, triggerEl?: HTMLElement | null) => {
      openStockInfo(product.sku, triggerEl);
    },
    [openStockInfo],
  );

  const handleOpenActions = useCallback(
    (product: InventoryProduct, triggerEl?: HTMLElement | null) => {
      openActions(product.sku, triggerEl);
    },
    [openActions],
  );

  const handleAdjustStock = useCallback(
    (product: InventoryProduct, replaceSheetEntry = false) => {
      saveCurrentScrollPosition(sessionKey);
      // Keep persisted Dexie items on their real product page until Phase 10 Dexie v6 wiring.
      if (product.isPersistedLocal) {
        navigate(`/inventory/${encodeURIComponent(product.sku)}`, {
          replace: replaceSheetEntry,
        });
        return;
      }
      const params = new URLSearchParams({
        sku: product.sku,
        action: "new_adjustment",
      });
      navigate(`/stock-adjustments?${params.toString()}`, {
        replace: replaceSheetEntry,
      });
    },
    [navigate, sessionKey],
  );

  const [actionNotice, setActionNotice] = useState("");
  const draft = actionsProduct && role === "owner" ? loadBillingDraft() : null;
  const quickProduct =
    actionsProduct && draft
      ? {
          ...actionsProduct,
          stock:
            loadPostingStore().stockOverrides[actionsProduct.sku] ??
            actionsProduct.stock,
        }
      : actionsProduct;
  function startEdit(
    product: InventoryProduct,
    replace = false,
    price = false,
  ) {
    saveCurrentScrollPosition(sessionKey);
    navigate("/inventory/" + encodeURIComponent(product.sku), {
      replace,
      state: { editMode: price ? "price" : "edit" },
    });
  }
  const quickActionHandlers = {
    onAdjustStock: handleAdjustStock,
    onEditProduct: startEdit,
    onUpdatePrice: (p: InventoryProduct, replace = false) =>
      startEdit(p, replace, true),
    onAddToBill: (p: InventoryProduct, replace = false) => {
      if (role !== "owner") return;
      const error = addFromInventory(p);
      if (error) {
        if (replace) closeActions();
        setActionNotice(error);
        return;
      }
      saveCurrentScrollPosition(sessionKey);
      navigate("/billing", { replace });
    },
    onConfirmArchive: async (p: InventoryProduct) => {
      if (role !== "owner") return;
      try {
        if (p.isPersistedLocal) {
          await setLocalArchive(p, true);
          await refreshCatalog();
        } else {
          demoCatalog.archiveProduct({
            sku: p.sku,
            role,
            reason: "Archived from Inventory",
          });
          window.dispatchEvent(new Event(demoCatalogChange));
        }
        setActionNotice(p.name + " archived.");
      } catch (e) {
        setActionNotice(
          e instanceof Error ? e.message : "Could not archive this product.",
        );
      }
    },
  };

  function handleClearStockAlertFilter() {
    filters.removeChip({
      id: "stockAlerts:on",
      group: "stockAlerts",
      value: "on",
      label: "Stock Alerts",
    });
  }

  function handleClearAllFilters() {
    filters.resetAllApplied();
  }

  const handleApplyFilters = useCallback(() => {
    filters.applyDraft();
    if (window.scrollY > 4) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [filters]);

  const recentPanelOpen =
    isSearchFocused && searchQuery.trim().length === 0 && !clearConfirmOpen;

  return (
    <div data-testid="inventory-page" className="flex flex-col">
      {actionNotice && (
        <p role="status" className="p-2 text-sm">
          {actionNotice}
        </p>
      )}
      {/* 1. Compact Title Area (scrolls away naturally) */}
      <InventoryHeader
        activeProductCount={activeProducts.length}
        onAddProduct={handleAddProduct}
      />

      {products.some((p) => p.archived) && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer py-3 font-semibold text-fg-secondary">
            Archived products
          </summary>
          {products
            .filter((p) => p.archived)
            .map((p) => (
              <button
                key={p.sku}
                className="block min-h-touch text-left text-fg-brand"
                onClick={() =>
                  navigate("/inventory/" + encodeURIComponent(p.sku))
                }
              >
                {p.name} · {p.sku}
              </button>
            ))}
        </details>
      )}
      {/* 2. Sticky Search & Filter Row (pins cleanly below AppHeader) */}
      <div
        data-testid="inventory-sticky-search"
        className="sticky top-[calc(60px+env(safe-area-inset-top))] z-[15] -mx-4 mt-2 border-b border-edge-subtle bg-canvas px-4 py-1.5 md:-mx-6 md:px-6 lg:top-[calc(64px+env(safe-area-inset-top))] lg:-mx-8 lg:px-8"
      >
        <div
          ref={searchAreaRef}
          className="relative flex w-full flex-col lg:max-w-2xl"
        >
          <div className="flex w-full items-center gap-2">
            <ProductSearchBar
              value={searchQuery}
              onChange={handleSearchChange}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => {
                if (!clearConfirmOpen) setIsSearchFocused(false);
              }}
              onSubmit={handleSubmitSearch}
              onEscape={() => setIsSearchFocused(false)}
            />
            <InventoryFilterButton
              hasActiveFilter={hasActiveFilters}
              activeCount={filters.activeGroupCount}
              onClick={filters.openSheet}
            />
          </div>

          <RecentSearchPanel
            open={recentPanelOpen}
            searches={recentSearches}
            onSelect={handleSelectRecentSearch}
            onRemove={removeRecentSearch}
            onClearAll={clearAllRecentSearches}
            onRequestConfirmChange={(open) => {
              setClearConfirmOpen(open);
              if (!open) setIsSearchFocused(false);
            }}
          />

          {isSearching && (
            <SearchSuggestion
              query={searchQuery}
              matchMode={matchMode}
              suggestion={suggestion}
              onAcceptSuggestion={handleAcceptSuggestion}
            />
          )}
        </div>
      </div>

      {/* 3. Category Quick Filters (scrolls horizontally, page never scrolls X) */}
      <div className="mt-2 flex flex-col gap-2">
        <CategoryChips
          categories={inventoryCategoryNames}
          selectedCategories={filters.appliedFilters.categories}
          counts={categoryCounts}
          onSelect={handleSelectQuickCategory}
        />

        {/* Active removable filter chips (excludes redundant single-category chip) */}
        <ActiveFilterChips
          chips={filters.activeChips}
          onRemoveChip={(chip) => {
            if (chip.group === "category") {
              handleClearCategoryUrl();
            } else if (chip.group === "subcategory") {
              handleClearSubcategoryUrl();
            }
            filters.removeChip(chip);
          }}
          onClearAll={handleClearAllFilters}
        />

        {/* Indicate when viewing products linked to an archived category */}
        {resolvedUrlCategory?.archived &&
          selectedCategory === resolvedUrlCategory.name && (
            <div
              data-testid="inventory-archived-category-banner"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-border bg-neutral-soft px-3 py-2"
            >
              <StatusBadge variant="neutral" dot>
                Archived category: {resolvedUrlCategory.name}
              </StatusBadge>
              <button
                type="button"
                data-testid="inventory-clear-archived-category"
                onClick={() => handleSelectQuickCategory("All")}
                className="ds-focus-ring inline-flex min-h-touch items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-fg-secondary transition-colors duration-100 hover:bg-bg-muted/50 hover:text-fg-primary"
              >
                <X size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          )}

        {/* Indicate when viewing products linked to an archived subcategory */}
        {resolvedUrlSubcategory?.archived &&
          filters.appliedFilters.subcategories.includes(
            resolvedUrlSubcategory.name.toLowerCase().trim(),
          ) && (
            <div
              data-testid="inventory-archived-subcategory-banner"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-border bg-neutral-soft px-3 py-2"
            >
              <StatusBadge variant="neutral" dot>
                Archived subcategory: {resolvedUrlSubcategory.name}
              </StatusBadge>
              <button
                type="button"
                data-testid="inventory-clear-archived-subcategory"
                onClick={() => {
                  handleClearSubcategoryUrl();
                  filters.removeChip({
                    id: `subcategory:${resolvedUrlSubcategory.name.toLowerCase().trim()}`,
                    group: "subcategory",
                    value: resolvedUrlSubcategory.name.toLowerCase().trim(),
                    label: resolvedUrlSubcategory.name,
                  });
                }}
                className="ds-focus-ring inline-flex min-h-touch items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-fg-secondary transition-colors duration-100 hover:bg-bg-muted/50 hover:text-fg-primary"
              >
                <X size={14} strokeWidth={2.2} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          )}

        {/* Preserve incoming ?filter=stock-alerts context visibly */}
        {stockAlertsOnly && (
          <div
            data-testid="inventory-stock-alerts-banner"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning-border bg-warning-soft/70 px-3 py-2"
          >
            <StatusBadge variant="warning" dot>
              Filter: Stock Alerts ({categoryCounts.All})
            </StatusBadge>
            <button
              type="button"
              data-testid="inventory-clear-stock-alert"
              onClick={handleClearStockAlertFilter}
              className="ds-focus-ring inline-flex min-h-touch items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-warning-text transition-colors duration-100 hover:bg-warning-border/30"
            >
              <X size={14} strokeWidth={2.2} aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        )}

        {/* 4. Product List Toolbar */}
        <ProductListToolbar
          label={toolbarLabel}
          count={filteredProducts.length}
          searchCountLabel={isSearching ? resultCountLabel : undefined}
          sortControl={
            <InventorySortControl
              sort={sortState.sort}
              activeMeta={sortState.activeMeta}
              isDefault={sortState.isDefault}
              options={sortState.availableOptions}
              onSelect={sortState.setSort}
              onReset={sortState.resetSort}
            />
          }
          viewMode={viewMode}
          onChangeViewMode={handleChangeViewMode}
        />

        {/* 5. Product Content Area / Empty States */}
        {activeProducts.length === 0 ? (
          <InventoryEmptyState
            variant="no-products"
            onAddProduct={handleAddProduct}
          />
        ) : filteredProducts.length === 0 ? (
          <InventoryEmptyState
            variant="no-matches"
            hasSearchQuery={searchQuery.trim().length > 0}
            searchQuery={searchQuery}
            hasActiveFilters={hasActiveFilters}
            hasAdvancedFilters={hasAdvancedFilters}
            onClearSearch={handleClearSearch}
            onAddProduct={handleAddProduct}
            onClearFilters={handleClearAllFilters}
            onEditFilters={filters.openSheet}
          />
        ) : (
          <ProductContentArea
            products={filteredProducts}
            viewMode={viewMode}
            onSelectProduct={handleCardSelect}
            onImageClick={handleOpenImagePreview}
            onStockClick={handleOpenStockInfo}
            onActionsClick={handleOpenActions}
            activeActionsSku={actionsSku}
            forceVirtual={forceVirtual}
            scrollHandleRef={virtualScrollHandleRef}
            highlightQuery={isSearching ? searchHighlightQuery : undefined}
          />
        )}
      </div>

      {/* Phase 06.3 Advanced Product Filters (Mobile Sheet / Desktop Side Drawer) */}
      <InventoryFilterSheet
        open={filters.isOpen}
        draft={filters.draftFilters}
        options={filters.draftOptions}
        previewCount={draftCombinedPreviewCount}
        onCancel={filters.cancelSheet}
        onApply={handleApplyFilters}
        onResetDraft={filters.resetDraft}
        onToggleCategory={filters.toggleDraftCategory}
        onToggleSubcategory={filters.toggleDraftSubcategory}
        onToggleBrand={filters.toggleDraftBrand}
        onToggleModel={filters.toggleDraftModel}
        onToggleCapacity={filters.toggleDraftCapacity}
        onToggleSize={filters.toggleDraftSize}
        onToggleMaterial={filters.toggleDraftMaterial}
        onToggleCustomAttribute={filters.toggleDraftCustomAttribute}
        onChangeNumericRange={filters.setDraftNumericRange}
        onToggleStockStatus={filters.toggleDraftStockStatus}
        onClearStockStatuses={filters.clearDraftStockStatuses}
        onChangeTrackingType={filters.setDraftTrackingType}
        onToggleManualLevel={filters.toggleDraftManualLevel}
      />

      {/* Customer-safe full-screen product photo viewer (Phase 05.4) */}
      <ProductImageViewer
        open={Boolean(viewerProduct)}
        productName={viewerProduct?.name ?? ""}
        sku={viewerProduct?.sku ?? ""}
        photos={viewerPhotos}
        initialIndex={viewerInitialIndex}
        onClose={closeViewer}
        returnFocusTo={viewerTriggerRef.current}
        revokeBlobUrlsOnUnmount={false}
      />

      {/* Read-only Stock Information bottom sheet (Phase 05.6) */}
      <StockInformationSheet
        product={stockSheetProduct}
        onClose={closeStockInfo}
      />

      {/* Product Quick Actions (Phase 05.7: mobile sheet, desktop menu, archive preview) */}
      <ProductQuickActions
        role={role}
        product={quickProduct}
        draftQty={draft?.items.find((i) => i.sku === actionsSku)?.quantity}
        draftMode={draft?.priceMode}
        mode={actionsMode}
        triggerEl={actionsTriggerEl}
        handlers={quickActionHandlers}
        onOpenArchive={openArchive}
        onClose={closeActions}
        onViewDetails={(product, replaceSheetEntry) =>
          handleSelectProduct(product, replaceSheetEntry)
        }
      />
    </div>
  );
}
