import { AlertCircle, Archive, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { CategoryRecord } from "../data/apartsDb";
import { Button } from "../design-system/components";

export interface ArchiveCategoryDialogProps {
  category: CategoryRecord | null;
  productCount: number;
  archivedProductCount: number;
  subcategoryCount: number;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: (category: CategoryRecord) => void;
}

/**
 * Confirmation dialog shown before archiving a category.
 * Always displays linked product and subcategory counts and makes clear
 * that archiving never deletes products or historical records.
 */
export function ArchiveCategoryDialog({
  category,
  productCount,
  archivedProductCount,
  subcategoryCount,
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}: ArchiveCategoryDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const open = Boolean(category);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelBtnRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || busy) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel, open]);

  if (!category) return null;

  const totalLinkedProducts = productCount + archivedProductCount;
  const productLabel = totalLinkedProducts === 1 ? "product" : "products";
  const subcategoryLabel =
    subcategoryCount === 1 ? "subcategory" : "subcategories";

  return createPortal(
    <div
      role="presentation"
      onClick={() => {
        if (!busy) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="archive-category-title"
        aria-describedby="archive-category-desc"
        data-testid="archive-category-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-xl border border-edge-subtle bg-surface pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-lg md:rounded-xl md:pb-5"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-bg-muted md:hidden"
        />

        <div className="flex min-h-[52px] items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2 md:px-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-warning-soft text-warning-text">
              <Archive size={17} strokeWidth={2} aria-hidden="true" />
            </span>
            <h2
              id="archive-category-title"
              className="text-[16px] font-semibold leading-[22px] text-fg-primary"
            >
              Archive category?
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            aria-label="Close archive dialog"
            onClick={onCancel}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary disabled:opacity-50"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-4 px-4 pt-4 md:px-5">
          <p
            id="archive-category-desc"
            className="text-[14px] leading-5 text-fg-secondary"
          >
            <span className="font-semibold text-fg-primary">
              {category.name}
            </span>{" "}
            will be hidden from new product selection. Existing products and
            historical records stay linked and safe. You can restore it anytime.
          </p>

          <div
            data-testid="archive-linked-counts"
            className="grid grid-cols-2 gap-2.5 rounded-lg border border-edge-subtle bg-surface-subtle p-3"
          >
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] leading-4 text-fg-muted">
                Linked {productLabel}
              </span>
              <span className="ds-numeric text-[18px] font-bold leading-6 text-fg-primary">
                {totalLinkedProducts}
              </span>
              {archivedProductCount > 0 && (
                <span className="text-[11px] leading-3.5 text-fg-muted">
                  {productCount} active, {archivedProductCount} archived
                </span>
              )}
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] leading-4 text-fg-muted">
                Linked {subcategoryLabel}
              </span>
              <span className="ds-numeric text-[18px] font-bold leading-6 text-fg-primary">
                {subcategoryCount}
              </span>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium leading-[18px] text-error-text"
            >
              <AlertCircle
                size={16}
                strokeWidth={2}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              ref={cancelBtnRef}
              type="button"
              disabled={busy}
              onClick={onCancel}
              data-testid="archive-cancel-btn"
              className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-primary shadow-xs transition-colors duration-100 hover:bg-surface-subtle disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(category)}
              data-testid="archive-confirm-btn"
              className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-warning-solid bg-warning-solid px-4 text-[14px] font-semibold text-fg-inverse shadow-xs transition-colors duration-100 hover:brightness-95 active:brightness-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Archiving..." : "Archive Category"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
