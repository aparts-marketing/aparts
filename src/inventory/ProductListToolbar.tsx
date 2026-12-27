import type { InventoryViewMode } from "./InventoryPreferences";
import { InventoryViewSwitcher } from "./InventoryViewSwitcher";
import { PriceDisplaySelector } from "./PriceDisplaySelector";

export type { InventoryViewMode };

export interface ProductListToolbarProps {
  label: string;
  count: number;
  viewMode: InventoryViewMode;
  onChangeViewMode: (mode: InventoryViewMode) => void;
}

/**
 * Toolbar displaying the active category/filter label and matching product
 * count on the left, with the compact Price Display selector and List / Grid
 * view switcher on the right. Wraps cleanly on narrow screens (320px).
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
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5"
    >
      <h2
        data-testid="inventory-toolbar-heading"
        className="ds-numeric min-w-0 truncate text-[14px] font-semibold leading-5 text-fg-primary sm:text-[15px]"
      >
        {label} <span className="font-medium text-fg-muted">({count})</span>
      </h2>

      <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:ml-auto sm:w-auto sm:justify-end">
        <PriceDisplaySelector />

        <InventoryViewSwitcher
          viewMode={viewMode}
          onChangeViewMode={onChangeViewMode}
        />
      </div>
    </div>
  );
}
