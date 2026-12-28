import { AlertCircle, Archive, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { SubcategoryRecord } from "../data/apartsDb";

export interface ArchiveSubcategoryDialogProps {
  subcategory: SubcategoryRecord | null;
  parentCategoryName?: string;
  productCount: number;
  archivedProductCount: number;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: (subcategory: SubcategoryRecord) => void;
}

/**
 * Confirmation dialog shown before archiving a subcategory.
 * Displays affected product counts and explains that existing links remain safe.
 */
export function ArchiveSubcategoryDialog({
  subcategory,
  parentCategoryName,
  productCount,
  archivedProductCount,
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}: ArchiveSubcategoryDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const open = Boolean(subcategory);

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

  if (!subcategory) return null;

  const totalLinkedProducts = productCount + archivedProductCount;
  const productLabel = totalLinkedProducts === 1 ? "product" : "products";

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
        aria-labelledby="archive-subcategory-title"
        aria-describedby="archive-subcategory-desc"
        data-testid="archive-subcategory-dialog"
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
              id="archive-subcategory-title"
              className="text-[16px] font-semibold leading-[22px] text-fg-primary"
            >
              Archive subcategory?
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
            id="archive-subcategory-desc"
            className="text-[14px] leading-5 text-fg-secondary"
          >
            <span className="font-semibold text-fg-primary">
              {subcategory.name}
            </span>
            {parentCategoryName ? (
              <>
                {" "}
                under{" "}
                <span className="font-medium text-fg-primary">
                  {parentCategoryName}
                </span>
              </>
            ) : null}{" "}
            will be hidden from new product selection. Existing products and
            historical records stay linked and safe. You can restore it anytime.
          </p>

          <div
            data-testid="archive-subcategory-linked-counts"
            className="rounded-lg border border-edge-subtle bg-surface-subtle p-3"
          >
            <span className="text-[12px] leading-4 text-fg-muted">
              Affected {productLabel}
            </span>
            <span className="ds-numeric block text-[18px] font-bold leading-6 text-fg-primary">
              {totalLinkedProducts}
            </span>
            {archivedProductCount > 0 && (
              <span className="text-[11px] leading-3.5 text-fg-muted">
                {productCount} active, {archivedProductCount} archived
              </span>
            )}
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
              data-testid="archive-subcategory-cancel-btn"
              className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-primary shadow-xs transition-colors duration-100 hover:bg-surface-subtle disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(subcategory)}
              data-testid="archive-subcategory-confirm-btn"
              className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-warning-solid bg-warning-solid px-4 text-[14px] font-semibold text-fg-inverse shadow-xs transition-colors duration-100 hover:brightness-95 active:brightness-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Archiving..." : "Archive Subcategory"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
