import { Plus, RotateCcw, SearchX, Users } from "lucide-react";
import { Button } from "../../design-system";

export interface CustomerEmptyStateProps {
  variant: "empty" | "no-matches";
  query?: string;
  hasActiveFilters?: boolean;
  onAddCustomer?: () => void;
  onClearFilters?: () => void;
}

export function CustomerEmptyState({
  variant,
  query = "",
  hasActiveFilters = false,
  onAddCustomer,
  onClearFilters,
}: CustomerEmptyStateProps) {
  const isEmpty = variant === "empty";
  const Icon = isEmpty ? Users : SearchX;

  return (
    <div
      data-testid={isEmpty ? "customers-empty-state" : "customers-no-matches"}
      className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-edge-default bg-surface-subtle px-5 py-10 text-center"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-bg-subtle text-fg-muted"
      >
        <Icon size={24} strokeWidth={1.8} />
      </span>

      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-[16px] font-semibold leading-[22px] text-fg-primary">
          {isEmpty ? "No customers yet" : "No matching customers"}
        </p>
        <p className="text-[14px] leading-5 text-fg-secondary">
          {isEmpty
            ? "Add wholesale shops or regular retail customers to get started."
            : query.trim()
              ? `No customers matched "${query.trim()}". Try a different name, phone number, or location.`
              : "Try adjusting or clearing your active filters."}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {!isEmpty && (hasActiveFilters || query.trim()) && onClearFilters && (
          <Button
            variant="outline"
            data-testid="customers-clear-filters-empty"
            leadingIcon={<RotateCcw aria-hidden="true" />}
            onClick={onClearFilters}
          >
            Clear Filters
          </Button>
        )}
        {onAddCustomer && (
          <Button
            variant="primary"
            leadingIcon={<Plus aria-hidden="true" />}
            onClick={onAddCustomer}
          >
            Add Customer
          </Button>
        )}
      </div>
    </div>
  );
}
