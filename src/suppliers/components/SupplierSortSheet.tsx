import { Check, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { SupplierSortOption } from "../types/supplier";
import type { SupplierSortOptionMeta } from "../utils/supplierQuery";

export interface SupplierSortSheetProps {
  open: boolean;
  options: readonly SupplierSortOptionMeta[];
  selected: SupplierSortOption;
  onSelect: (option: SupplierSortOption) => void;
  onClose: () => void;
}

export function SupplierSortSheet({
  open,
  options,
  selected,
  onSelect,
  onClose,
}: SupplierSortSheetProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="supplier-sort-title"
        data-testid="supplier-sort-sheet"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-2xl sm:pb-2"
      >
        <div className="flex min-h-[52px] items-center justify-between border-b border-edge-subtle px-4 py-2">
          <h2
            id="supplier-sort-title"
            className="text-[16px] font-semibold text-fg-primary"
          >
            Sort Suppliers
          </h2>
          <button
            type="button"
            aria-label="Close sort options"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div role="radiogroup" aria-label="Sort suppliers" className="p-2">
          {options.map((opt) => {
            const active = selected === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`sort-option-${opt.value}`}
                onClick={() => {
                  onSelect(opt.value);
                  onClose();
                }}
                className={[
                  "ds-focus-ring flex min-h-touch w-full items-center justify-between rounded-lg px-3 text-left text-[14px] transition-colors",
                  active
                    ? "bg-brand-primary-soft font-semibold text-fg-brand"
                    : "font-medium text-fg-primary hover:bg-surface-subtle",
                ].join(" ")}
              >
                <span>{opt.label}</span>
                {active && (
                  <Check size={17} strokeWidth={2.5} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
