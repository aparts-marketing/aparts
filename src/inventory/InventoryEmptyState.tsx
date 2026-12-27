import { Package, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "../design-system/components";
import { SearchEmptyState } from "./SearchEmptyState";

export interface InventoryEmptyStateProps {
  variant: "no-products" | "no-matches";
  hasSearchQuery?: boolean;
  searchQuery?: string;
  hasActiveFilters?: boolean;
  hasAdvancedFilters?: boolean;
  onAddProduct?: () => void;
  onClearSearch?: () => void;
  onClearFilters?: () => void;
  onEditFilters?: () => void;
}

/**
 * Clean empty states for an empty catalog ("No products yet"), an empty
 * category ("No products in this category."), zero advanced filter matches
 * ("No matching products"), or zero search matches (SearchEmptyState).
 */
export function InventoryEmptyState({
  variant,
  hasSearchQuery = false,
  searchQuery = "",
  hasActiveFilters = false,
  hasAdvancedFilters = false,
  onAddProduct,
  onClearSearch,
  onClearFilters,
  onEditFilters,
}: InventoryEmptyStateProps) {
  if (variant === "no-products") {
    return (
      <div
        data-testid="inventory-empty-catalog"
        className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-edge-default bg-surface-subtle px-5 py-10 text-center"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-bg-subtle text-fg-muted"
        >
          <Package size={24} strokeWidth={1.75} />
        </span>

        <div className="flex flex-col gap-1">
          <p className="text-[16px] font-semibold leading-[22px] text-fg-primary">
            No products yet
          </p>
          <p className="text-[14px] leading-5 text-fg-secondary">
            Add your first product to get started.
          </p>
        </div>

        {onAddProduct && (
          <Button
            variant="primary"
            leadingIcon={<Plus aria-hidden="true" />}
            onClick={onAddProduct}
          >
            Add Product
          </Button>
        )}
      </div>
    );
  }

  if (hasSearchQuery) {
    return (
      <SearchEmptyState
        query={searchQuery}
        hasActiveFilters={hasActiveFilters}
        onClearSearch={onClearSearch ?? onClearFilters ?? (() => {})}
        onAddProduct={onAddProduct}
        onClearFilters={onClearFilters}
      />
    );
  }

  if (hasAdvancedFilters) {
    return (
      <div
        data-testid="inventory-empty-filtered"
        className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-8 text-center"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-bg-subtle text-fg-muted"
        >
          <SlidersHorizontal size={20} strokeWidth={1.8} />
        </span>

        <div className="flex max-w-sm flex-col gap-1">
          <p className="text-[16px] font-semibold leading-[22px] text-fg-primary">
            No matching products
          </p>
          <p className="text-[14px] leading-5 text-fg-secondary">
            Try removing a filter or changing your search.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {onClearFilters && (
            <Button
              variant="outline"
              data-testid="inventory-clear-filters"
              leadingIcon={<RotateCcw aria-hidden="true" />}
              onClick={onClearFilters}
            >
              Clear Filters
            </Button>
          )}
          {onEditFilters && (
            <Button
              variant="primary"
              data-testid="inventory-edit-filters"
              leadingIcon={<SlidersHorizontal aria-hidden="true" />}
              onClick={onEditFilters}
            >
              Edit Filters
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="inventory-empty-filtered"
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-edge-default bg-surface-subtle px-5 py-10 text-center"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-bg-subtle text-fg-muted"
      >
        <Package size={24} strokeWidth={1.75} />
      </span>

      <div className="flex flex-col gap-1">
        <p className="text-[16px] font-semibold leading-[22px] text-fg-primary">
          No products in this category.
        </p>
        <p className="text-[14px] leading-5 text-fg-secondary">
          Try clearing your filters to see all active products.
        </p>
      </div>

      {onClearFilters && (
        <Button
          variant="outline"
          data-testid="inventory-clear-filters"
          leadingIcon={<RotateCcw aria-hidden="true" />}
          onClick={onClearFilters}
        >
          Clear Filters
        </Button>
      )}
    </div>
  );
}
