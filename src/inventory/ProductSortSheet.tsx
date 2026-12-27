import { RotateCcw, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FilterOption } from "./FilterOption";
import {
  DEFAULT_PRODUCT_SORT,
  type ProductSortOption,
  type ProductSortOptionMeta,
} from "./productSortEngine";

export interface ProductSortSheetProps {
  open: boolean;
  selected: ProductSortOption;
  options: readonly ProductSortOptionMeta[];
  onSelect: (sort: ProductSortOption) => void;
  onReset: () => void;
  onClose: () => void;
}

/**
 * Mobile-friendly "Sort by" bottom sheet (centered dialog on tablet/desktop)
 * for Phase 06.4 Inventory sorting.
 *
 * - Radio-style selection indicators with immediate apply + auto-close
 * - Reset to Default action
 * - Supports Android Back, Escape, backdrop tap, and Close button
 */
export function ProductSortSheet({
  open,
  selected,
  options,
  onSelect,
  onReset,
  onClose,
}: ProductSortSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    closedByPopStateRef.current = false;
    window.history.pushState(
      { ...(window.history.state ?? {}), __apartsSortSheet: true },
      "",
    );
    pushedHistoryRef.current = true;

    const handlePop = () => {
      if (!pushedHistoryRef.current) return;
      pushedHistoryRef.current = false;
      closedByPopStateRef.current = true;
      onClose();
    };
    window.addEventListener("popstate", handlePop);

    return () => {
      window.removeEventListener("popstate", handlePop);
      if (pushedHistoryRef.current && !closedByPopStateRef.current) {
        pushedHistoryRef.current = false;
        window.history.back();
      }
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const isDefault = selected === DEFAULT_PRODUCT_SORT;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 md:items-center md:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sort by"
        data-testid="inventory-sort-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-2xl"
      >
        {/* Mobile handle bar */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        {/* Header */}
        <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="text-[16px] font-semibold leading-[22px] text-fg-primary">
              Sort by
            </h2>
            <button
              type="button"
              data-testid="sort-reset-default"
              disabled={isDefault}
              onClick={() => {
                onReset();
                onClose();
              }}
              className="ds-focus-ring inline-flex min-h-[36px] items-center gap-1 rounded-md px-2 text-[12px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft disabled:cursor-not-allowed disabled:text-fg-disabled disabled:hover:bg-transparent"
            >
              <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
              <span>Reset to Default</span>
            </button>
          </div>

          <button
            ref={closeRef}
            type="button"
            data-testid="sort-sheet-close"
            aria-label="Close Sort by"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {/* Options list */}
        <div
          role="radiogroup"
          aria-label="Sort products by"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 md:pb-3"
        >
          <div className="flex flex-col gap-0.5">
            {options.map((opt) => (
              <FilterOption
                key={opt.value}
                type="radio"
                label={opt.label}
                selected={selected === opt.value}
                onToggle={() => {
                  onSelect(opt.value);
                  onClose();
                }}
                testId={`sort-option-${opt.value}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
