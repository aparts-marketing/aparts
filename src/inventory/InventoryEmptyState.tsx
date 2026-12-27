import { Package, Plus, RotateCcw } from "lucide-react";
import { Button } from "../design-system/components";

export interface InventoryEmptyStateProps {
  variant: "no-products" | "no-matches";
  hasSearchQuery?: boolean;
  onAddProduct?: () => void;
  onClearFilters?: () => void;
}

/**
 * Clean empty states for an empty catalog ("No products yet") or an empty
 * category / search selection ("No products in this category.").
 */
export function InventoryEmptyState({
  variant,
  hasSearchQuery = false,
  onAddProduct,
  onClearFilters,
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
          {hasSearchQuery
            ? "No matching products found."
            : "No products in this category."}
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
