import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { saveCurrentScrollPosition } from "../app/useScrollRestoration";
import { Button, StatusBadge } from "../design-system/components";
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
import { ProductContentArea } from "./ProductContentArea";
import {
  ProductListToolbar,
  type InventoryViewMode,
} from "./ProductListToolbar";
import { ProductSearchBar } from "./ProductSearchBar";

export interface InventoryPageProps {
  /** Optional product catalog; defaults to isolated preview sample data. */
  products?: readonly InventoryProduct[];
}

/**
 * Main Inventory page layout (Phase 05.1).
 *
 * - Compact title area with real active product count & "+ Add Product" CTA
 * - Sticky search bar + filter trigger pinned cleanly below AppHeader
 * - Horizontally scrollable single-line category chips
 * - Toolbar with dynamic label/count and List/Grid layout switch
 * - Temporary lightweight product rows (detailed cards planned for Phase 05.2)
 * - Preserves incoming ?filter=stock-alerts from Home Low Stock Alerts
 */
export function InventoryPage({
  products = sampleInventoryProducts,
}: InventoryPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedCategory, setSelectedCategory] =
    useState<InventoryCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<InventoryViewMode>("list");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const stockAlertsOnly = searchParams.get("filter") === "stock-alerts";

  const activeProducts = useMemo(
    () => getActiveInventoryProducts(products),
    [products],
  );

  const categoryCounts = useMemo(
    () => getCategoryCounts(products, { stockAlertsOnly }),
    [products, stockAlertsOnly],
  );

  const filteredProducts = useMemo(
    () =>
      filterInventoryProducts(products, {
        category: selectedCategory,
        query: searchQuery,
        stockAlertsOnly,
      }),
    [products, selectedCategory, searchQuery, stockAlertsOnly],
  );

  const toolbarLabel = getToolbarLabel(selectedCategory, stockAlertsOnly);

  function handleAddProduct() {
    saveCurrentScrollPosition("/inventory");
    navigate("/inventory/new");
  }

  function handleSelectProduct(product: InventoryProduct) {
    saveCurrentScrollPosition(
      stockAlertsOnly ? "/inventory?filter=stock-alerts" : "/inventory",
    );
    navigate(`/inventory/${encodeURIComponent(product.sku)}`);
  }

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
        className="sticky top-[calc(60px+env(safe-area-inset-top))] z-10 -mx-4 mt-3 border-b border-edge-subtle bg-canvas px-4 py-2.5 md:-mx-6 md:px-6 lg:top-[calc(64px+env(safe-area-inset-top))] lg:-mx-8 lg:px-8"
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
      <div className="mt-3 flex flex-col gap-3">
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
          onChangeViewMode={setViewMode}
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
            showStockAlertStatus={stockAlertsOnly}
            onSelectProduct={handleSelectProduct}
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
    </div>
  );
}
