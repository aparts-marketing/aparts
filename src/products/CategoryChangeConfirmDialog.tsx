import { AlertTriangle } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";

export interface CategoryChangeConfirmDialogProps {
  open: boolean;
  affectedFieldLabels: readonly string[];
  onKeepCurrent: () => void;
  onConfirmChange: () => void;
}

/**
 * Confirmation dialog preventing silent loss of populated category-specific
 * product specifications when switching or clearing the parent category.
 */
export function CategoryChangeConfirmDialog({
  open,
  affectedFieldLabels,
  onKeepCurrent,
  onConfirmChange,
}: CategoryChangeConfirmDialogProps) {
  const keepBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    keepBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onKeepCurrent();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onKeepCurrent]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onKeepCurrent}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 p-0 sm:items-center sm:p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="category-change-title"
        aria-describedby="category-change-message"
        data-testid="category-change-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-xl sm:pb-5"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            size={20}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-warning-solid"
          />
          <h2
            id="category-change-title"
            className="text-[17px] font-semibold leading-6 text-fg-primary"
          >
            Change category?
          </h2>
        </div>

        <p
          id="category-change-message"
          className="mt-2 text-[14px] leading-5 text-fg-secondary"
        >
          Changing the category may remove some product specifications.
        </p>

        {affectedFieldLabels.length > 0 && (
          <ul
            data-testid="category-change-affected-list"
            className="mt-2.5 flex flex-wrap gap-1.5"
          >
            {affectedFieldLabels.map((label) => (
              <li
                key={label}
                className="rounded-full border border-warning-border bg-warning-soft px-2.5 py-0.5 text-[12px] font-medium text-warning-text"
              >
                {label}
              </li>
            ))}
          </ul>
        )}

        <p className="mt-2.5 text-[12px] leading-4 text-fg-muted">
          Product name, photos, SKU, pricing, brand, model number, and
          compatible models will be kept.
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={keepBtnRef}
            type="button"
            data-testid="category-change-keep"
            onClick={onKeepCurrent}
            className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-primary transition-colors duration-150 hover:bg-surface-subtle active:bg-bg-subtle sm:w-auto"
          >
            Keep Current Category
          </button>

          <Button
            type="button"
            variant="primary"
            data-testid="category-change-confirm"
            onClick={onConfirmChange}
            className="min-h-touch w-full sm:w-auto"
          >
            Change Category
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
