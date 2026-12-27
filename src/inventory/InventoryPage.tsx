import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useNavigate,
  useNavigationType,
  useSearchParams,
} from "react-router-dom";
import { saveCurrentScrollPosition } from "../app/useScrollRestoration";
import { Button, StatusBadge } from "../design-system/components";
import {
  getProductPhotos,
  ProductImageViewer,
  useProductImageViewer,
} from "../image-viewer";
import type { StockAlertProduct } from "../home/stockAlerts";
import { BottomSheet } from "../layout/Overlay";
import { CategoryChips } from "./CategoryChips";
import {
  filterInventoryProducts,
  getActiveInventoryProducts,
  getCategoryCounts,
  getToolbarLabel,
  INVENTORY_CATEGORIES,
  sampleInventoryProducts,
  type InventoryCategory,
  type InventoryProduct,
} from "./inventoryData";
import { InventoryEmptyState } from "./InventoryEmptyState";
import { InventoryFilterButton } from "./InventoryFilterButton";
import { InventoryHeader } from "./InventoryHeader";
import type { InventoryViewMode } from "./InventoryPreferences";
import { ProductContentArea } from "./ProductContentArea";
import { ProductListToolbar } from "./ProductListToolbar";
import { ProductSearchBar } from "./ProductSearchBar";
import {
  ProductQuickActions,
  useProductQuickActions,
} from "./ProductQuickActions";
import { StockInformationSheet } from "./StockInformationSheet";
import {
  readInventorySessionState,
  saveInventorySessionState,
  useInventoryScrollRestoration,
} from "./useInventoryScrollRestoration";
import { useInventoryViewMode } from "./useInventoryViewMode";
import { useStockInfoSheet } from "./useStockInfoSheet";
import type { VirtualListScrollHandle } from "./VirtualProductList";

export interface InventoryPageProps {
  /** Optional product catalog; defaults to isolated preview sample data. */
  products?: readonly InventoryProduct[];
  /** Optional virtualization override (used strictly by dev performance benchmarks). */
  forceVirtual?: boolean;
}

/**
 * Main Inventory page layout (Phase 05.1–05.8).
 *
 * - Compact title area with real active product count & "+ Add Product" CTA
 * - Sticky search bar + filter trigger pinned cleanly below AppHeader
 * - Horizontally scrollable single-line category chips
 * - Toolbar with dynamic label/count, price visibility selector & persistent List/Grid switch
 * - Smart anchor-based scroll restoration across view switches and orientation changes
 * - Preserves incoming ?filter=stock-alerts from Home Low Stock Alerts
 */
export function InventoryPage({
  products = sampleInventoryProducts,
  forceVirtual,
}: InventoryPageProps) {
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const stockAlertsOnly = searchParams.get("filter") === "stock-alerts";
  const sessionKey = stockAlertsOnly
    ? "/inventory?filter=stock-alerts"
    : "/inventory";

  const [selectedCategory, setSelectedCategory] = useState<InventoryCategory>(
    () => {
      if (navigationType !== "POP") return "All";
      return readInventorySessionState(sessionKey)?.category ?? "All";
    },
  );
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (navigationType !== "POP") return "";
    return readInventorySessionState(sessionKey)?.searchQuery ?? "";
  });
  const { viewMode, setViewMode } = useInventoryViewMode();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const virtualScrollHandleRef = useRef<VirtualListScrollHandle | null>(null);

  // Persist category & search in memory for the session so Back from details restores everything.
  useEffect(() => {
    saveInventorySessionState(sessionKey, {
      category: selectedCategory,
      searchQuery,
    });
  }, [sessionKey, selectedCategory, searchQuery]);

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

  const activeProducts = useMemo(
    () => getActiveInventoryProducts(products),
    [products],
  );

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
    () => getCategoryCounts(activeProducts, { stockAlertsOnly }),
    [activeProducts, stockAlertsOnly],
  );

  const filteredProducts = useMemo(
    () =>
      filterInventoryProducts(activeProducts, {
        category: selectedCategory,
        query: searchQuery,
        stockAlertsOnly,
      }),
    [activeProducts, selectedCategory, searchQuery, stockAlertsOnly],
  );

  const toolbarLabel = getToolbarLabel(selectedCategory, stockAlertsOnly);

  const { captureBeforeViewChange } = useInventoryScrollRestoration({
    viewMode,
    productCount: filteredProducts.length,
    virtualScrollHandleRef,
  });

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
      saveCurrentScrollPosition(sessionKey);
      navigate(`/inventory/${encodeURIComponent(product.sku)}`, {
        replace: replaceHistory,
      });
    },
    [navigate, sessionKey],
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

  function handleClearStockAlertFilter() {
    const next = new URLSearchParams(searchParams);
    next.delete("filter");
    setSearchParams(next, { replace: true });
  }

  function handleClearAllFilters() {
    setSelectedCategory("All");
    setSearchQuery("");
    if (stockAlertsOnly) {
      handleClearStockAlertFilter();
    }
  }

  return (
    <div data-testid="inventory-page" className="flex flex-col">
      {/* 1. Compact Title Area (scrolls away naturally) */}
      <InventoryHeader
        activeProductCount={activeProducts.length}
        onAddProduct={handleAddProduct}
      />

      {/* 2. Sticky Search & Filter Row (pins cleanly below AppHeader) */}
      <div
        data-testid="inventory-sticky-search"
        className="sticky top-[calc(60px+env(safe-area-inset-top))] z-[15] -mx-4 mt-2 border-b border-edge-subtle bg-canvas px-4 py-1.5 md:-mx-6 md:px-6 lg:top-[calc(64px+env(safe-area-inset-top))] lg:-mx-8 lg:px-8"
      >
        <div className="flex w-full items-center gap-2 lg:max-w-2xl">
          <ProductSearchBar value={searchQuery} onChange={setSearchQuery} />
          <InventoryFilterButton
            hasActiveFilter={stockAlertsOnly}
            onClick={() => setFilterSheetOpen(true)}
          />
        </div>
      </div>

      {/* 3. Category Quick Filters (scrolls horizontally, page never scrolls X) */}
      <div className="mt-2 flex flex-col gap-2">
        <CategoryChips
          categories={INVENTORY_CATEGORIES}
          selected={selectedCategory}
          counts={categoryCounts}
          onSelect={setSelectedCategory}
        />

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
            onClearFilters={handleClearAllFilters}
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
          />
        )}
      </div>

      {/* Lightweight Filter Preview Sheet (advanced filters planned for Phase 06) */}
      <BottomSheet
        open={filterSheetOpen}
        title="Filters"
        onClose={() => setFilterSheetOpen(false)}
      >
        <div
          data-testid="inventory-filter-sheet"
          className="flex flex-col gap-4"
        >
          <p className="text-[14px] leading-5 text-fg-secondary">
            Advanced search and filtering options (stock status, tracking mode,
            and sorting) will be available in Phase 06.
          </p>

          {stockAlertsOnly ? (
            <div className="flex flex-col gap-3 rounded-lg border border-warning-border bg-warning-soft/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-warning-text">
                  Active filter: Stock Alerts
                </span>
                <span className="ds-numeric text-[12px] font-medium text-warning-text">
                  {categoryCounts.All} items
                </span>
              </div>
              <Button
                variant="outline"
                fullWidth
                onClick={() => {
                  handleClearStockAlertFilter();
                  setFilterSheetOpen(false);
                }}
              >
                Clear Stock Alerts Filter
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              fullWidth
              onClick={() => setFilterSheetOpen(false)}
            >
              Close
            </Button>
          )}
        </div>
      </BottomSheet>

      {/* Customer-safe full-screen product photo viewer (Phase 05.4) */}
      <ProductImageViewer
        open={Boolean(viewerProduct)}
        productName={viewerProduct?.name ?? ""}
        sku={viewerProduct?.sku ?? ""}
        photos={viewerPhotos}
        initialIndex={viewerInitialIndex}
        onClose={closeViewer}
        returnFocusTo={viewerTriggerRef.current}
      />

      {/* Read-only Stock Information bottom sheet (Phase 05.6) */}
      <StockInformationSheet
        product={stockSheetProduct}
        onClose={closeStockInfo}
      />

      {/* Product Quick Actions (Phase 05.7: mobile sheet, desktop menu, archive preview) */}
      <ProductQuickActions
        product={actionsProduct}
        mode={actionsMode}
        triggerEl={actionsTriggerEl}
        onOpenArchive={openArchive}
        onClose={closeActions}
        onViewDetails={(product, replaceSheetEntry) =>
          handleSelectProduct(product, replaceSheetEntry)
        }
      />
    </div>
  );
}
