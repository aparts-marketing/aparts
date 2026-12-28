import { createPortal } from "react-dom";
import { Button } from "../../design-system";

export interface SupplierUnsavedDialogProps {
  open: boolean;
  onContinueEditing: () => void;
  onDiscard: () => void;
}

export function SupplierUnsavedDialog({
  open,
  onContinueEditing,
  onDiscard,
}: SupplierUnsavedDialogProps) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onContinueEditing}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="supplier-unsaved-title"
        data-testid="supplier-unsaved-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-2xl sm:pb-5"
      >
        <h2
          id="supplier-unsaved-title"
          className="text-[17px] font-semibold text-fg-primary"
        >
          Discard changes?
        </h2>
        <p className="mt-2 text-[14px] leading-5 text-fg-secondary">
          Your unsaved supplier details will be lost.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            data-testid="supplier-unsaved-continue"
            onClick={onContinueEditing}
            className="min-h-touch w-full sm:w-auto"
          >
            Continue Editing
          </Button>
          <Button
            type="button"
            variant="primary"
            data-testid="supplier-unsaved-discard"
            onClick={onDiscard}
            className="min-h-touch w-full border-error-solid bg-error-solid text-fg-inverse hover:border-error-text hover:bg-error-text sm:w-auto"
          >
            Discard Changes
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
