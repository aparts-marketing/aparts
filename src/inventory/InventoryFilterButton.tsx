import { SlidersHorizontal } from "lucide-react";

export interface InventoryFilterButtonProps {
  /** Highlights the button when an active filter (e.g. Stock Alerts) is applied. */
  hasActiveFilter?: boolean;
  onClick: () => void;
}

/**
 * Compact 44×44 filter trigger aligned beside ProductSearchBar.
 * Opens the filter preview sheet (advanced filters planned for Phase 06).
 */
export function InventoryFilterButton({
  hasActiveFilter = false,
  onClick,
}: InventoryFilterButtonProps) {
  return (
    <button
      type="button"
      data-testid="inventory-filter-button"
      aria-label={
        hasActiveFilter
          ? "Open filters (active filter applied)"
          : "Open filters"
      }
      aria-pressed={hasActiveFilter}
      onClick={onClick}
      className={[
        "ds-focus-ring relative inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border shadow-xs transition-colors duration-100 motion-reduce:transition-none",
        hasActiveFilter
          ? "border-brand-primary bg-brand-primary-soft text-fg-brand hover:bg-brand-primary-soft/80"
          : "border-edge-default bg-surface text-fg-secondary hover:border-edge-strong hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
      ].join(" ")}
    >
      <SlidersHorizontal size={18} strokeWidth={1.9} aria-hidden="true" />
      {hasActiveFilter && (
        <span
          aria-hidden="true"
          className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-primary"
        />
      )}
    </button>
  );
}
