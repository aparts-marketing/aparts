import { ArrowUpDown } from "lucide-react";
import { useCallback, useState } from "react";
import type {
  ProductSortOption,
  ProductSortOptionMeta,
} from "./productSortEngine";
import { ProductSortSheet } from "./ProductSortSheet";

export interface InventorySortControlProps {
  sort: ProductSortOption;
  activeMeta: ProductSortOptionMeta;
  isDefault: boolean;
  options: readonly ProductSortOptionMeta[];
  onSelect: (sort: ProductSortOption) => void;
  onReset: () => void;
}

/**
 * Compact Inventory toolbar Sort button (Phase 06.4) opening ProductSortSheet.
 * Minimum 44px touch target, highlights primary teal when a non-default sort is active,
 * and shows the selected sort label clearly without overcrowding narrow 320px toolbars.
 */
export function InventorySortControl({
  sort,
  activeMeta,
  isDefault,
  options,
  onSelect,
  onReset,
}: InventorySortControlProps) {
  const [open, setOpen] = useState(false);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  return (
    <>
      <button
        type="button"
        data-testid="inventory-sort-button"
        aria-label={`Sort products: ${activeMeta.label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-pressed={!isDefault}
        onClick={() => setOpen(true)}
        className={[
          "ds-focus-ring relative inline-flex h-touch min-w-touch shrink-0 items-center justify-center gap-1.5 rounded-md border px-2 text-[13px] font-medium leading-none shadow-xs transition-colors duration-100 motion-reduce:transition-none sm:px-2.5",
          isDefault
            ? "border-edge-default bg-surface text-fg-secondary hover:border-edge-strong hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle"
            : "border-brand-primary bg-brand-primary-soft text-fg-brand hover:bg-brand-primary-soft/80",
        ].join(" ")}
      >
        <ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />
        <span
          className={[
            "max-w-[116px] truncate",
            isDefault ? "hidden sm:inline" : "hidden min-[400px]:inline",
          ].join(" ")}
        >
          {isDefault ? "Sort" : activeMeta.shortLabel}
        </span>
        {!isDefault && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-primary min-[400px]:hidden"
          />
        )}
      </button>

      <ProductSortSheet
        open={open}
        selected={sort}
        options={options}
        onSelect={onSelect}
        onReset={onReset}
        onClose={handleClose}
      />
    </>
  );
}
