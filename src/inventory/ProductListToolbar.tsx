import type { ReactNode } from "react";
import type { InventoryViewMode } from "./InventoryPreferences";
import { InventoryViewSwitcher } from "./InventoryViewSwitcher";
import { PriceDisplaySelector } from "./PriceDisplaySelector";

export type { InventoryViewMode };

export interface ProductListToolbarProps {
  label: string;
  count: number;
  /** Dynamic search count text shown when a search query is active (e.g. "1 product found"). */
  searchCountLabel?: string;
  /** Optional Phase 06.4 Sort control rendered compactly beside Price Display and View Switch. */
  sortControl?: ReactNode;
  viewMode: InventoryViewMode;
  onChangeViewMode: (mode: InventoryViewMode) => void;
}

/**
 * Toolbar displaying the active category/filter label and matching product
 * count on the left, with compact Price Display, Sort, and List / Grid
 * view switcher on the right. Wraps cleanly on narrow screens (320px).
 */
export function ProductListToolbar({
  label,
  count,
  searchCountLabel,
  sortControl,
  viewMode,
  onChangeViewMode,
}: ProductListToolbarProps) {
  return (
    <div
      data-testid="inventory-toolbar"
      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5"
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h2
          data-testid="inventory-toolbar-heading"
          className="ds-numeric min-w-0 truncate text-[14px] font-semibold leading-5 text-fg-primary sm:text-[15px]"
        >
          {label} <span className="font-medium text-fg-muted">({count})</span>
        </h2>
        {searchCountLabel && (
          <span
            data-testid="search-result-count"
            className="ds-numeric whitespace-nowrap text-[12px] font-medium leading-4 text-fg-brand"
          >
            {searchCountLabel}
          </span>
        )}
      </div>

      <div className="flex w-full shrink-0 items-center justify-between gap-1.5 sm:ml-auto sm:w-auto sm:justify-end sm:gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <PriceDisplaySelector />
          {sortControl}
        </div>

        <InventoryViewSwitcher
          viewMode={viewMode}
          onChangeViewMode={onChangeViewMode}
        />
      </div>
    </div>
  );
}
