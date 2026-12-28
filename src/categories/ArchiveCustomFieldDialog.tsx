import { AlertCircle, Archive } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { CustomFieldRecord } from "../data/apartsDb";

export interface ArchiveCustomFieldDialogProps {
  field: CustomFieldRecord | null;
  productCount: number;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (field: CustomFieldRecord) => void;
}

/**
 * Confirmation dialog before archiving a custom field.
 * Displays affected product counts and reassures saved values are preserved.
 */
export function ArchiveCustomFieldDialog({
  field,
  productCount,
  busy,
  error,
  onCancel,
  onConfirm,
}: ArchiveCustomFieldDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!field) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [busy, field, onCancel]);

  if (!field || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={() => {
        if (!busy) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142338]/45 p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="archive-field-title"
        data-testid="archive-custom-field-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-edge-subtle bg-surface p-5 shadow-lg"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning-text">
            <Archive size={20} strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="archive-field-title"
              className="text-[17px] font-bold leading-6 text-fg-primary"
            >
              Archive &ldquo;{field.name}&rdquo;?
            </h2>
            <p className="mt-1.5 text-[14px] leading-5 text-fg-secondary">
              {productCount > 0 ? (
                <>
                  <strong className="font-semibold text-fg-primary">
                    {productCount}{" "}
                    {productCount === 1 ? "product has" : "products have"}
                  </strong>{" "}
                  saved values for this field. All existing values will be
                  preserved and you can restore the field anytime.
                </>
              ) : (
                "This field will be hidden from new products. You can restore it anytime without losing data."
              )}
            </p>
            <p className="mt-1.5 text-[13px] leading-[18px] text-fg-muted">
              Archived fields are never permanently deleted and are hidden from
              new product creation.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium text-error-text"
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

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            disabled={busy}
            data-testid="archive-custom-field-cancel"
            onClick={onCancel}
            className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-primary transition-colors hover:bg-surface-subtle disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            data-testid="archive-custom-field-confirm"
            onClick={() => onConfirm(field)}
            className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md bg-warning-solid px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {busy ? "Archiving..." : "Archive Field"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
