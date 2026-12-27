import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";

export interface RemoveLastPhotoDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirmRemove: () => void;
}

/**
 * Confirmation dialog shown before removing the final remaining product photo.
 */
export function RemoveLastPhotoDialog({
  open,
  onCancel,
  onConfirmRemove,
}: RemoveLastPhotoDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onCancel]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onCancel}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="remove-last-photo-title"
        aria-describedby="remove-last-photo-message"
        data-testid="remove-last-photo-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-xl sm:pb-5"
      >
        <h2
          id="remove-last-photo-title"
          className="text-[17px] font-semibold leading-6 text-fg-primary"
        >
          Remove this photo?
        </h2>

        <p
          id="remove-last-photo-message"
          className="mt-2 text-[14px] leading-5 text-fg-secondary"
        >
          At least one photo is required to save this product.
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            data-testid="remove-last-photo-cancel"
            onClick={onCancel}
            className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-primary transition-colors duration-150 hover:bg-surface-subtle active:bg-bg-subtle sm:w-auto"
          >
            Cancel
          </button>

          <Button
            type="button"
            variant="primary"
            data-testid="remove-last-photo-confirm"
            onClick={onConfirmRemove}
            className="min-h-touch w-full border-error-solid bg-error-solid text-fg-inverse hover:border-error-text hover:bg-error-text active:bg-error-text sm:w-auto"
          >
            Remove
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
