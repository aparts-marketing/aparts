import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";

export interface DiscardChangesDialogProps {
  open: boolean;
  onContinueEditing: () => void;
  onDiscardChanges: () => void;
}

/**
 * Accessible confirmation dialog shown when leaving Add Product with
 * meaningful unsaved changes.
 */
export function DiscardChangesDialog({
  open,
  onContinueEditing,
  onDiscardChanges,
}: DiscardChangesDialogProps) {
  const continueButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    continueButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onContinueEditing();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onContinueEditing]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onContinueEditing}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 p-0 sm:items-center sm:p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="discard-changes-title"
        aria-describedby="discard-changes-message"
        data-testid="discard-changes-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-xl sm:pb-5"
      >
        <h2
          id="discard-changes-title"
          className="text-[17px] font-semibold leading-6 text-fg-primary"
        >
          Discard changes?
        </h2>

        <p
          id="discard-changes-message"
          className="mt-2 text-[14px] leading-5 text-fg-secondary"
        >
          Your unsaved product details will be lost.
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={continueButtonRef}
            type="button"
            data-testid="discard-dialog-continue"
            onClick={onContinueEditing}
            className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-primary transition-colors duration-150 hover:bg-surface-subtle active:bg-bg-subtle sm:w-auto"
          >
            Continue Editing
          </button>

          <Button
            type="button"
            variant="primary"
            data-testid="discard-dialog-confirm"
            onClick={onDiscardChanges}
            className="min-h-touch w-full border-error-solid bg-error-solid text-fg-inverse hover:border-error-text hover:bg-error-text active:bg-error-text sm:w-auto"
          >
            Discard Changes
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
