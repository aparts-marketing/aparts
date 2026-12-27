import { Plus, RotateCcw, SearchX } from "lucide-react";
import { Button } from "../design-system/components";

export interface SearchEmptyStateProps {
  /** Safely rendered search query string. */
  query: string;
  /** True when additional filters (category or stock-alerts) are narrowing results. */
  hasActiveFilters?: boolean;
  onClearSearch: () => void;
  onAddProduct?: () => void;
  onClearFilters?: () => void;
}

/**
 * Compact no-results state for Inventory search (Phase 06.1).
 * Safely renders the current query via React text nodes, offers Clear Search
 * and Add Product actions, and surfaces a separate Clear Filters button when
 * active filters are narrowing the search.
 */
export function SearchEmptyState({
  query,
  hasActiveFilters = false,
  onClearSearch,
  onAddProduct,
  onClearFilters,
}: SearchEmptyStateProps) {
  const trimmedQuery = query.trim();

  return (
    <div
      data-testid="inventory-empty-filtered"
      className="flex flex-col items-center gap-2.5 rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-6 text-center"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-bg-subtle text-fg-muted"
      >
        <SearchX size={22} strokeWidth={1.75} />
      </span>

      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-[16px] font-semibold leading-[22px] text-fg-primary">
          No products found
        </p>
        <p className="text-[14px] leading-5 text-fg-secondary">
          Try a different product name, SKU or keyword.
        </p>
        {trimmedQuery.length > 0 && (
          <p
            data-testid="search-empty-query"
            className="mt-0.5 break-words text-[13px] leading-5 text-fg-muted"
          >
            No match for{" "}
            <span className="font-semibold text-fg-primary">
              “{trimmedQuery}”
            </span>
          </p>
        )}
        {hasActiveFilters && (
          <p
            data-testid="search-active-filters-note"
            className="mt-1 text-[12px] font-medium leading-4 text-warning-text"
          >
            Active filters are narrowing these results.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="outline"
          data-testid="search-empty-clear"
          leadingIcon={<RotateCcw aria-hidden="true" />}
          onClick={onClearSearch}
        >
          Clear Search
        </Button>
        {onAddProduct && (
          <Button
            variant="primary"
            data-testid="search-empty-add-product"
            leadingIcon={<Plus aria-hidden="true" />}
            onClick={onAddProduct}
          >
            Add Product
          </Button>
        )}
      </div>

      {hasActiveFilters && onClearFilters && (
        <button
          type="button"
          data-testid="inventory-clear-filters"
          onClick={onClearFilters}
          className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60"
        >
          Clear Filters
        </button>
      )}
    </div>
  );
}
