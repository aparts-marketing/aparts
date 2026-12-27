import { SlidersHorizontal } from "lucide-react";

export interface InventoryFilterButtonProps {
  /** Highlights the button when an active filter is applied. */
  hasActiveFilter?: boolean;
  /** Number of active filter groups shown in the badge. */
  activeCount?: number;
  onClick: () => void;
}

/**
 * Compact 44×44 filter trigger aligned beside ProductSearchBar (Phase 06.3).
 * Opens the responsive InventoryFilterSheet (mobile bottom sheet / desktop drawer).
 */
export function InventoryFilterButton({
  hasActiveFilter = false,
  activeCount = 0,
  onClick,
}: InventoryFilterButtonProps) {
  const isActive = hasActiveFilter || activeCount > 0;
  const ariaLabel =
    activeCount > 0
      ? `Open filters (${activeCount} active ${activeCount === 1 ? "filter" : "filters"})`
      : isActive
        ? "Open filters (active filter applied)"
        : "Open filters";

  return (
    <button
      type="button"
      data-testid="inventory-filter-button"
      aria-label={ariaLabel}
      aria-pressed={isActive}
      onClick={onClick}
      className={[
        "ds-focus-ring relative inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border shadow-xs transition-colors duration-100 motion-reduce:transition-none",
        isActive
          ? "border-brand-primary bg-brand-primary-soft text-fg-brand hover:bg-brand-primary-soft/80"
          : "border-edge-default bg-surface text-fg-secondary hover:border-edge-strong hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
      ].join(" ")}
    >
      <SlidersHorizontal size={18} strokeWidth={1.9} aria-hidden="true" />
      {activeCount > 0 ? (
        <span
          data-testid="inventory-filter-count-badge"
          aria-hidden="true"
          className="ds-numeric absolute -right-1.5 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-primary px-1 text-[10px] font-bold leading-none text-fg-inverse shadow-xs"
        >
          {activeCount}
        </span>
      ) : (
        isActive && (
          <span
            aria-hidden="true"
            className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-primary"
          />
        )
      )}
    </button>
  );
}
