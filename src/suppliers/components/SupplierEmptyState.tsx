import { AlertCircle, Plus, SearchX, Truck } from "lucide-react";
import { Button } from "../../design-system";

export interface SupplierEmptyStateProps {
  variant: "empty" | "no_results" | "error";
  message?: string;
  canAdd?: boolean;
  onAdd?: () => void;
  onClearFilters?: () => void;
  onRetry?: () => void;
}

export function SupplierEmptyState({
  variant,
  message,
  canAdd = false,
  onAdd,
  onClearFilters,
  onRetry,
}: SupplierEmptyStateProps) {
  if (variant === "error") {
    return (
      <div
        role="alert"
        data-testid="supplier-error-state"
        className="flex flex-col items-center gap-3 rounded-xl border border-error-border bg-error-soft px-5 py-10 text-center"
      >
        <AlertCircle size={32} strokeWidth={1.8} className="text-error-solid" />
        <div>
          <h3 className="text-[16px] font-semibold text-fg-primary">
            Unable to load suppliers
          </h3>
          <p className="mt-1 text-[13px] text-fg-secondary">
            {message || "Please check your browser storage and try again."}
          </p>
        </div>
        {onRetry && (
          <Button type="button" variant="outline" onClick={onRetry}>
            Try Again
          </Button>
        )}
      </div>
    );
  }

  if (variant === "no_results") {
    return (
      <div
        data-testid="supplier-no-results"
        className="flex flex-col items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-5 py-10 text-center"
      >
        <SearchX size={32} strokeWidth={1.7} className="text-fg-muted" />
        <div>
          <h3 className="text-[16px] font-semibold text-fg-primary">
            No matching suppliers
          </h3>
          <p className="mt-1 text-[13px] text-fg-secondary">
            Try a different name, contact person, phone number, or location.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {onClearFilters && (
            <Button type="button" variant="outline" onClick={onClearFilters}>
              Clear Filters
            </Button>
          )}
          {canAdd && onAdd && (
            <Button
              type="button"
              variant="primary"
              leadingIcon={<Plus />}
              onClick={onAdd}
            >
              Add Supplier
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="supplier-empty-state"
      className="flex flex-col items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-5 py-12 text-center"
    >
      <Truck size={36} strokeWidth={1.6} className="text-fg-muted" />
      <div>
        <h3 className="text-[16px] font-semibold text-fg-primary">
          {message || "No suppliers yet"}
        </h3>
        <p className="mt-1 text-[13px] text-fg-secondary">
          Add the spare parts suppliers you purchase from to keep contacts
          organized.
        </p>
      </div>
      {canAdd && onAdd && (
        <Button
          type="button"
          variant="primary"
          leadingIcon={<Plus />}
          onClick={onAdd}
        >
          Add Supplier
        </Button>
      )}
    </div>
  );
}
