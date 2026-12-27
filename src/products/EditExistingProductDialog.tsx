import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import type { ProductDuplicateCandidate } from "./DuplicateProductDetector";

export interface EditExistingProductDialogProps {
  open: boolean;
  product: ProductDuplicateCandidate | null;
  onContinueNew: () => void;
  onConfirmEdit: (product: ProductDuplicateCandidate) => void;
}

/**
 * Confirmation dialog shown when tapping Edit on an existing duplicate or
 * similar product while the Add Product form has unsaved changes.
 */
export function EditExistingProductDialog({
  open,
  product,
  onContinueNew,
  onConfirmEdit,
}: EditExistingProductDialogProps) {
  const continueRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    continueRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onContinueNew();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onContinueNew]);

  if (!open || !product || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onContinueNew}
      className="fixed inset-0 z-[62] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="edit-existing-title"
        aria-describedby="edit-existing-message"
        data-testid="edit-existing-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-xl sm:pb-5"
      >
        <h2
          id="edit-existing-title"
          className="text-[17px] font-semibold leading-6 text-fg-primary"
        >
          Edit Existing Product?
        </h2>

        <p
          id="edit-existing-message"
          className="mt-2 text-[14px] leading-5 text-fg-secondary"
        >
          You have unsaved changes in this form. Would you like to continue
          editing the existing product?
        </p>

        <p className="mt-2 rounded-md border border-edge-subtle bg-surface-subtle px-2.5 py-1.5 text-[12px] text-fg-muted">
          <span className="font-semibold text-fg-primary">{product.name}</span>{" "}
          (<span className="ds-numeric font-mono">{product.sku}</span>)
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={continueRef}
            type="button"
            data-testid="edit-existing-continue-new"
            onClick={onContinueNew}
            className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface px-3.5 text-[13px] font-semibold text-fg-primary transition-colors duration-150 hover:bg-surface-subtle sm:w-auto"
          >
            Continue Editing New Product
          </button>

          <Button
            type="button"
            variant="primary"
            data-testid="edit-existing-confirm"
            onClick={() => onConfirmEdit(product)}
            className="min-h-touch w-full sm:w-auto"
          >
            Edit Existing Product
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
