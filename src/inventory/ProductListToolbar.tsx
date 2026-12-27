import { LayoutGrid, List } from "lucide-react";

export type InventoryViewMode = "list" | "grid";

export interface ProductListToolbarProps {
  label: string;
  count: number;
  viewMode: InventoryViewMode;
  onChangeViewMode: (mode: InventoryViewMode) => void;
}

/**
 * Toolbar displaying the active category/filter label and matching product
 * count on the left, with reserved List / Grid view switcher controls on the right.
 */
export function ProductListToolbar({
  label,
  count,
  viewMode,
  onChangeViewMode,
}: ProductListToolbarProps) {
  return (
    <div
      data-testid="inventory-toolbar"
      className="flex items-center justify-between gap-3"
    >
      <h2
        data-testid="inventory-toolbar-heading"
        className="ds-numeric min-w-0 truncate text-[14px] font-semibold leading-5 text-fg-primary sm:text-[15px]"
      >
        {label} <span className="font-medium text-fg-muted">({count})</span>
      </h2>

      <div
        role="group"
        aria-label="View layout"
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
              ? "bg-brand-primary-soft text-fg-brand"
              : "text-fg-muted hover:bg-surface-subtle hover:text-fg-primary",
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
              ? "bg-brand-primary-soft text-fg-brand"
              : "text-fg-muted hover:bg-surface-subtle hover:text-fg-primary",
          ].join(" ")}
        >
          <LayoutGrid size={18} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
