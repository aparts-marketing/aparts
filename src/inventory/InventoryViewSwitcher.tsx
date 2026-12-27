import { LayoutGrid, List } from "lucide-react";
import type { InventoryViewMode } from "./InventoryPreferences";

export interface InventoryViewSwitcherProps {
  viewMode: InventoryViewMode;
  onChangeViewMode: (mode: InventoryViewMode) => void;
}

/**
 * Compact segmented control for switching between List View and Grid View
 * (Phase 05.8).
 *
 * - Lucide List and LayoutGrid icons
 * - Active view: soft primary teal background and teal icon
 * - Inactive view: neutral background and muted grey icon
 * - Minimum 44×44px touch targets, aria-pressed, visible focus ring
 * - Avoids unnecessary animation and never pushes history entries
 */
export function InventoryViewSwitcher({
  viewMode,
  onChangeViewMode,
}: InventoryViewSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="View layout"
      data-testid="inventory-view-switcher"
      className="inline-flex shrink-0 items-center rounded-md border border-edge-default bg-surface p-0.5 shadow-xs"
    >
      <button
        type="button"
        data-testid="view-mode-list"
        aria-label="List view"
        aria-pressed={viewMode === "list"}
        title="List view"
        onClick={() => onChangeViewMode("list")}
        className={[
          "ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded transition-colors duration-100 motion-reduce:transition-none",
          viewMode === "list"
            ? "bg-brand-primary-soft text-fg-brand active:bg-brand-primary-border/40"
            : "bg-transparent text-fg-muted hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
        ].join(" ")}
      >
        <List size={18} strokeWidth={1.9} aria-hidden="true" />
      </button>

      <button
        type="button"
        data-testid="view-mode-grid"
        aria-label="Grid view"
        aria-pressed={viewMode === "grid"}
        title="Grid view"
        onClick={() => onChangeViewMode("grid")}
        className={[
          "ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded transition-colors duration-100 motion-reduce:transition-none",
          viewMode === "grid"
            ? "bg-brand-primary-soft text-fg-brand active:bg-brand-primary-border/40"
            : "bg-transparent text-fg-muted hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
        ].join(" ")}
      >
        <LayoutGrid size={18} strokeWidth={1.9} aria-hidden="true" />
      </button>
    </div>
  );
}
