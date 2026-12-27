import { Loader2 } from "lucide-react";
import { Button } from "../design-system/components";

export interface ProductFormActionsProps {
  onCancel: () => void;
  saveDisabled?: boolean;
  saving?: boolean;
  /** Explanatory or validation note shown above action buttons. */
  disabledReason?: string;
  submitLabel?: string;
  onSubmit?: () => void;
  onSaveAndAddAnother?: () => void;
  showSaveAndAddAnother?: boolean;
}

/**
 * Sticky bottom form action bar respecting mobile safe areas and desktop max width.
 *
 * Uses `sticky bottom-0` rather than `position: fixed` so it naturally stays
 * clear of the desktop sidebar, avoids covering focused inputs when the mobile
 * virtual keyboard opens, and keeps the last form field reachable.
 */
export function ProductFormActions({
  onCancel,
  saveDisabled = false,
  saving = false,
  disabledReason,
  submitLabel = "Save Product",
  onSubmit,
  onSaveAndAddAnother,
  showSaveAndAddAnother = false,
}: ProductFormActionsProps) {
  const effectiveSaveDisabled = saveDisabled || saving;
  const effectiveLabel = saving ? "Saving Product..." : submitLabel;

  return (
    <div
      data-testid="product-form-actions"
      className="sticky bottom-0 z-10 mt-auto border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-6 lg:px-8"
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
        {disabledReason && (
          <p
            data-testid="product-save-disabled-note"
            className="text-center text-[12px] leading-4 text-fg-muted sm:text-left"
          >
            {disabledReason}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          {showSaveAndAddAnother && onSaveAndAddAnother && (
            <button
              type="button"
              disabled={effectiveSaveDisabled}
              data-testid="product-form-save-add-another"
              onClick={onSaveAndAddAnother}
              className={[
                "ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-brand-primary-border bg-brand-primary-soft/60 px-4 text-[14px] font-semibold text-fg-brand transition-colors duration-150 hover:bg-brand-primary-soft sm:w-auto sm:min-w-[168px]",
                effectiveSaveDisabled ? "cursor-not-allowed opacity-55" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              Save &amp; Add Another
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              data-testid="product-form-cancel"
              onClick={onCancel}
              className="min-h-touch w-full sm:w-auto sm:min-w-[104px]"
            >
              Cancel
            </Button>

            <Button
              type={onSubmit ? "button" : "submit"}
              variant="primary"
              disabled={effectiveSaveDisabled}
              data-testid="product-form-save"
              aria-disabled={effectiveSaveDisabled}
              onClick={onSubmit}
              className={[
                "inline-flex min-h-touch w-full items-center justify-center gap-1.5 sm:w-auto sm:min-w-[148px]",
                effectiveSaveDisabled
                  ? "!border-brand-primary !bg-brand-primary !text-fg-inverse opacity-55"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {saving && (
                <Loader2
                  size={16}
                  strokeWidth={2.2}
                  aria-hidden="true"
                  className="animate-spin"
                />
              )}
              <span>{effectiveLabel}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
